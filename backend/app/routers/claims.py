from datetime import datetime, timedelta, timezone
import hashlib
import secrets
import unicodedata
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_secret
from app.models.enums import (
    ClaimStatus,
    FoundReportStatus,
    PaymentStatus,
    ProofReviewStatus,
    SearchResultType,
)
from app.models.models import (
    Claim,
    ClaimProof,
    FoundReport,
    LostSearch,
    Payment,
    SearchMatch,
    StatusEvent,
    User,
)
from app.schemas.claims import (
    ClaimCreateIn,
    ClaimOut,
    ClaimPassOut,
    ClaimProofCreateIn,
    ClaimProofOut,
    ClaimStatusOut,
    LostSearchIn,
    LostSearchOut,
    MatchedDocumentSummary,
    NinVerifyIn,
)
from deps import get_current_user

router = APIRouter()

MAX_NIN_ATTEMPTS = 3
ACTIVE_OR_AVAILABLE_REPORT_STATUSES = (
    FoundReportStatus.SECURISE.value,
    FoundReportStatus.A_RISQUE.value,
)
SECURED_FOR_HANDOVER_STATUSES = (
    FoundReportStatus.SECURISE.value,
    FoundReportStatus.A_RISQUE.value,
    FoundReportStatus.RESERVE.value,
)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_text(value: str) -> str:
    lowered = value.strip().lower()
    without_accents = "".join(
        ch for ch in unicodedata.normalize("NFD", lowered) if unicodedata.category(ch) != "Mn"
    )
    tokens = sorted(part for part in without_accents.split() if part)
    return " ".join(tokens)


def _hash_tiebreak_value(raw_value: str) -> str:
    cleaned = raw_value.strip().lower()
    return hashlib.sha256(cleaned.encode("utf-8")).hexdigest()


def _get_user_claim_or_404(db: Session, claim_id: uuid.UUID, user_id: uuid.UUID) -> Claim:
    claim = db.scalar(
        select(Claim).where(
            Claim.id == claim_id,
            Claim.claimant_id == user_id,
        )
    )
    if claim is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reclamation introuvable",
        )
    return claim


@router.post("/search", response_model=LostSearchOut, status_code=status.HTTP_201_CREATED)
def search_lost_document(
    payload: LostSearchIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LostSearchOut:
    """Recherche une piece perdue avec date de naissance obligatoire et filtrage homonymes."""
    now = _utc_now()
    first_norm = _normalize_text(payload.first_name)
    last_norm = _normalize_text(payload.last_name)
    birth_hash = _hash_tiebreak_value(payload.birth_date)

    filters = [
        FoundReport.document_type_id == payload.document_type_id,
        FoundReport.first_name_norm == first_norm,
        FoundReport.last_name_norm == last_norm,
        FoundReport.status.in_(ACTIVE_OR_AVAILABLE_REPORT_STATUSES),
    ]
    if payload.zone_id is not None:
        filters.append(FoundReport.zone_found_id == payload.zone_id)

    candidates = db.scalars(select(FoundReport).where(and_(*filters))).all()
    exact_matches = [
        item
        for item in candidates
        if (item.tiebreak_hashes or {}).get("birth_date") == birth_hash
    ]

    if len(exact_matches) == 0:
        result_type = SearchResultType.NONE
        message = "Aucune correspondance trouvee pour ces criteres."
    elif len(exact_matches) == 1:
        result_type = SearchResultType.ONE
        message = "Une correspondance trouvee."
    else:
        result_type = SearchResultType.SEVERAL
        message = "Plusieurs pieces correspondent, precisez."

    lost_search = LostSearch(
        seeker_id=current_user.id,
        document_type_id=payload.document_type_id,
        first_name_norm=first_norm,
        last_name_norm=last_norm,
        attributes=payload.attributes,
        zone_id=payload.zone_id,
        lost_on=payload.lost_on,
        result=result_type.value,
        tiebreak_attempts=1,
        created_at=now,
    )
    db.add(lost_search)
    db.flush()

    for report in exact_matches:
        db.add(
            SearchMatch(
                lost_search_id=lost_search.id,
                found_report_id=report.id,
                score=1.0,
                created_at=now,
            )
        )

    db.commit()
    db.refresh(lost_search)

    summary: MatchedDocumentSummary | None = None
    if result_type == SearchResultType.ONE:
        only_match = exact_matches[0]
        summary = MatchedDocumentSummary(
            found_report_id=only_match.id,
            relay_id=only_match.relay_id,
            document_type_id=only_match.document_type_id,
            status=only_match.status,
        )

    return LostSearchOut(
        search_id=lost_search.id,
        result=result_type,
        message=message,
        match=summary,
    )


@router.get("/me", response_model=list[ClaimOut])
def list_my_claims(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ClaimOut]:
    """Liste les demandes de recuperation du proprietaire connecte."""
    claims = db.scalars(
        select(Claim)
        .where(Claim.claimant_id == current_user.id)
        .order_by(Claim.created_at.desc())
    ).all()
    return [ClaimOut.model_validate(c) for c in claims]


@router.post("", response_model=ClaimOut, status_code=status.HTTP_201_CREATED)
def create_claim(
    payload: ClaimCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClaimOut:
    """Cree une reclamation sur une piece correspondante (avec barriere anti auto-reclamation)."""
    lost_search = db.scalar(
        select(LostSearch).where(
            LostSearch.id == payload.lost_search_id,
            LostSearch.seeker_id == current_user.id,
        )
    )
    if lost_search is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Recherche introuvable pour cet utilisateur",
        )

    report = db.scalar(
        select(FoundReport).where(FoundReport.id == payload.found_report_id)
    )
    if report is None or report.status not in ACTIVE_OR_AVAILABLE_REPORT_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Piece introuvable ou non disponible a la reclamation",
        )

    if report.finder_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vous ne pouvez pas reclamer une piece que vous avez vous-meme declaree",
        )

    existing_claim = db.scalar(
        select(Claim).where(
            Claim.found_report_id == report.id,
            Claim.status.not_in(
                [
                    ClaimStatus.EXPIREE.value,
                    ClaimStatus.ANNULEE.value,
                    ClaimStatus.REFUSEE.value,
                ]
            ),
        )
    )
    if existing_claim is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Une reclamation est deja active pour cette piece",
        )

    now = _utc_now()
    claim = Claim(
        claimant_id=current_user.id,
        lost_search_id=lost_search.id,
        found_report_id=report.id,
        status=ClaimStatus.CREE.value,
        nin_attempts=0,
        risk_score=0,
        risk_flags=[],
    )
    db.add(claim)
    db.flush()

    db.add(
        StatusEvent(
            entity_type="claim",
            entity_id=claim.id,
            from_status=None,
            to_status=ClaimStatus.CREE.value,
            actor_user_id=current_user.id,
            reason="Creation de la reclamation",
            occurred_at=now,
        )
    )

    db.commit()
    db.refresh(claim)
    return ClaimOut.model_validate(claim)


@router.get("/{claim_id}", response_model=ClaimOut)
def get_claim(
    claim_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClaimOut:
    """Retourne le detail d'une reclamation appartenant a l'utilisateur connecte."""
    claim = _get_user_claim_or_404(db, claim_id, current_user.id)
    return ClaimOut.model_validate(claim)


@router.get("/{claim_id}/status", response_model=ClaimStatusOut)
def get_claim_status(
    claim_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClaimStatusOut:
    """Retourne les statuts consolidés du paiement, des justificatifs et du Pass."""
    claim = _get_user_claim_or_404(db, claim_id, current_user.id)
    report = db.scalar(select(FoundReport).where(FoundReport.id == claim.found_report_id))
    payments = db.scalars(
        select(Payment)
        .where(Payment.claim_id == claim.id)
        .order_by(Payment.submitted_at.desc())
    ).all()
    proofs = db.scalars(
        select(ClaimProof).where(ClaimProof.claim_id == claim.id)
    ).all()

    latest_payment = payments[0] if payments else None
    payment_verified = any(p.status == PaymentStatus.VALIDE.value for p in payments)
    deposit_secured = bool(report and report.status in SECURED_FOR_HANDOVER_STATUSES)
    proofs_ok = len(proofs) > 0 and all(
        pr.status == ProofReviewStatus.OK.value for pr in proofs
    )

    now = _utc_now()
    pass_available = (
        payment_verified
        and deposit_secured
        and proofs_ok
        and claim.pass_expires_at is not None
        and claim.pass_expires_at > now
    )

    return ClaimStatusOut(
        claim_id=claim.id,
        claim_status=claim.status,
        payment_status=latest_payment.status if latest_payment else None,
        proofs_status=(
            ProofReviewStatus.OK.value
            if proofs_ok
            else (ProofReviewStatus.PENDING.value if proofs else "none")
        ),
        deposit_secured=deposit_secured,
        pass_available=pass_available,
        pass_expires_at=claim.pass_expires_at,
    )


@router.post("/{claim_id}/proofs", response_model=ClaimProofOut, status_code=status.HTTP_201_CREATED)
def submit_claim_proof(
    claim_id: uuid.UUID,
    payload: ClaimProofCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClaimProofOut:
    """Enregistre un justificatif associe a une reclamation."""
    claim = _get_user_claim_or_404(db, claim_id, current_user.id)
    if claim.status in {
        ClaimStatus.RETIREE.value,
        ClaimStatus.EXPIREE.value,
        ClaimStatus.ANNULEE.value,
        ClaimStatus.REFUSEE.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Impossible d'ajouter un justificatif sur une reclamation close",
        )

    proof = ClaimProof(
        claim_id=claim.id,
        type=payload.type.strip(),
        file_key=payload.file_key.strip(),
        status=ProofReviewStatus.PENDING.value,
    )
    db.add(proof)
    db.commit()
    db.refresh(proof)
    return ClaimProofOut.model_validate(proof)


@router.get("/{claim_id}/pass", response_model=ClaimPassOut)
def get_claim_pass(
    claim_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClaimPassOut:
    """Delivre le Pass de retrait lorsque paiement, justificatif et depot sont valides."""
    claim = _get_user_claim_or_404(db, claim_id, current_user.id)
    report = db.scalar(select(FoundReport).where(FoundReport.id == claim.found_report_id))
    if report is None or report.status not in SECURED_FOR_HANDOVER_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Le depot n'est pas encore securise au point relais",
        )

    valid_payment = db.scalar(
        select(Payment).where(
            Payment.claim_id == claim.id,
            Payment.status == PaymentStatus.VALIDE.value,
        )
    )
    if valid_payment is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Le paiement n'est pas encore valide",
        )

    proofs = db.scalars(
        select(ClaimProof).where(ClaimProof.claim_id == claim.id)
    ).all()
    if not proofs or not all(pr.status == ProofReviewStatus.OK.value for pr in proofs):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Les justificatifs requis ne sont pas encore approuves",
        )

    now = _utc_now()
    validity_days = getattr(settings, "PASS_VALIDITY_DAYS", 7)
    plain_pass_code = f"PASS-{secrets.token_hex(4).upper()}"
    claim.pass_code_hash = hash_secret(plain_pass_code)
    claim.pass_expires_at = now + timedelta(days=validity_days)

    if claim.status != ClaimStatus.PASS_EMIS.value:
        prev_status = claim.status
        claim.status = ClaimStatus.PASS_EMIS.value
        db.add(
            StatusEvent(
                entity_type="claim",
                entity_id=claim.id,
                from_status=prev_status,
                to_status=ClaimStatus.PASS_EMIS.value,
                actor_user_id=current_user.id,
                reason="Emission du Pass de retrait",
                occurred_at=now,
            )
        )

    db.commit()
    db.refresh(claim)

    return ClaimPassOut(
        claim_id=claim.id,
        relay_id=report.relay_id,
        pass_code=plain_pass_code,
        qr_payload=f"GISNA:PASS:{claim.id}:{plain_pass_code}",
        expires_at=claim.pass_expires_at,
        status=claim.status,
    )


@router.post("/{claim_id}/verify-nin", response_model=ClaimOut)
def verify_nin_last4(
    claim_id: uuid.UUID,
    payload: NinVerifyIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClaimOut:
    """Verifie les 4 derniers chiffres du NIN ; 3 echecs bloquent pour revue manuelle."""
    claim = _get_user_claim_or_404(db, claim_id, current_user.id)

    if claim.nin_locked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail="Reclamation bloquee apres 3 tentatives ; en attente de verification manuelle",
        )

    report = db.scalar(select(FoundReport).where(FoundReport.id == claim.found_report_id))
    if report is None or report.verrou_enc is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verrou NIN indisponible sur cette piece",
        )

    now = _utc_now()
    expected_last4 = report.verrou_enc.decode("utf-8", errors="ignore").strip()

    if payload.nin_last4 == expected_last4:
        prev_status = claim.status
        claim.status = ClaimStatus.VERROUS_VALIDES.value
        db.add(
            StatusEvent(
                entity_type="claim",
                entity_id=claim.id,
                from_status=prev_status,
                to_status=ClaimStatus.VERROUS_VALIDES.value,
                actor_user_id=current_user.id,
                reason="4 derniers chiffres du NIN valides",
                occurred_at=now,
            )
        )
        db.commit()
        db.refresh(claim)
        return ClaimOut.model_validate(claim)

    claim.nin_attempts += 1
    if claim.nin_attempts >= MAX_NIN_ATTEMPTS:
        prev_status = claim.status
        claim.nin_locked_at = now
        claim.status = ClaimStatus.REFUSEE.value
        flags = list(claim.risk_flags or [])
        if "nin_locked_manual_review" not in flags:
            flags.append("nin_locked_manual_review")
        claim.risk_flags = flags
        db.add(
            StatusEvent(
                entity_type="claim",
                entity_id=claim.id,
                from_status=prev_status,
                to_status=ClaimStatus.REFUSEE.value,
                actor_user_id=current_user.id,
                reason="3 erreurs NIN : bloque pour verification manuelle",
                occurred_at=now,
            )
        )
        db.commit()
        db.refresh(claim)
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail="3 tentatives incorrectes : dossier bloque pour verification manuelle",
        )

    db.commit()
    remaining = MAX_NIN_ATTEMPTS - claim.nin_attempts
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"4 derniers chiffres incorrects ({remaining} tentative(s) restante(s))",
    )