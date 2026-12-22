from datetime import datetime, timezone
import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.enums import (
    EnvelopeStatus,
    FoundReportStatus,
    RewardChoice,
    RoleCode,
)
from app.models.models import (
    Claim,
    DocumentType,
    Envelope,
    EnvelopeEvent,
    FoundReport,
    RelayPoint,
    StatusEvent,
    User,
)
from app.schemas.deposits import (
    DepositCreateIn,
    DepositLookupIn,
    DepositOut,
    DepositReceiveIn,
    EnvelopeSecureIn,
    EnvelopeSecureOut,
    MyPiecesOut,
)
from app.services.document_locks import identifier_for_document_type, validate_document_suffix
from app.services.document_matching import hash_tiebreak_value, normalize_expiration, normalize_name
from deps import get_current_user, get_user_role_codes

router = APIRouter()


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _generate_deposit_code(db: Session) -> str:
    for _ in range(10):
        code = f"DEP-{secrets.token_hex(3).upper()}"
        exists = db.scalar(select(FoundReport.id).where(FoundReport.deposit_code == code))
        if exists is None:
            return code
    return f"DEP-{secrets.token_hex(5).upper()}"


def _assert_relay_operator(db: Session, relay_id: uuid.UUID, user: User) -> RelayPoint:
    roles = get_user_role_codes(user)
    if RoleCode.RELAY_MANAGER.value not in roles and RoleCode.ADMIN_SUPPORT.value not in roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acces reserve aux responsables de point relais ou support",
        )

    relay = db.scalar(select(RelayPoint).where(RelayPoint.id == relay_id))
    if relay is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Point relais associe introuvable",
        )

    if RoleCode.RELAY_MANAGER.value in roles and relay.manager_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vous n'etes pas le responsable de ce point relais",
        )

    return relay


@router.get("/me/pieces", response_model=MyPiecesOut)
def list_my_pieces(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MyPiecesOut:
    """Retourne les declarations de pieces trouvees et les demandes du citoyen."""
    found_reports = db.scalars(
        select(FoundReport)
        .where(FoundReport.finder_id == current_user.id)
        .order_by(FoundReport.created_at.desc())
    ).all()
    claims = db.scalars(
        select(Claim)
        .where(Claim.claimant_id == current_user.id)
        .order_by(Claim.created_at.desc())
    ).all()

    return MyPiecesOut(
        found_reports=[DepositOut.model_validate(r) for r in found_reports],
        claims=[{"id": str(c.id), "found_report_id": str(c.found_report_id), "status": c.status} for c in claims],
    )


@router.get("/{report_id}", response_model=DepositOut)
def get_found_report(
    report_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DepositOut:
    """Consulte le statut d'une declaration de piece trouvee."""
    report = db.scalar(select(FoundReport).where(FoundReport.id == report_id))
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Declaration introuvable",
        )

    roles = get_user_role_codes(current_user)
    is_staff_or_admin = any(
        r in roles
        for r in (
            RoleCode.RELAY_MANAGER.value,
            RoleCode.RELAY_STAFF.value,
            RoleCode.ADMIN_SUPPORT.value,
            RoleCode.ADMIN_VIEWER.value,
        )
    )
    if report.finder_id != current_user.id and not is_staff_or_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acces refuse a cette declaration",
        )

    return DepositOut.model_validate(report)


@router.post("", response_model=DepositOut, status_code=status.HTTP_201_CREATED)
def create_deposit(
    payload: DepositCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DepositOut:
    """Declaration d'une piece retrouvee par un citoyen avant depot au point relais."""
    doc_type = db.scalar(
        select(DocumentType).where(
            DocumentType.id == payload.document_type_id,
            DocumentType.active.is_(True),
        )
    )
    if doc_type is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Type de document introuvable ou inactif",
        )
    raw_suffix = payload.document_suffix or payload.nin_last4
    identifier = identifier_for_document_type(db, doc_type)
    try:
        suffix = validate_document_suffix(identifier, raw_suffix) if identifier else None
    except ValueError as suffix_error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(suffix_error),
        ) from suffix_error

    relay = db.scalar(select(RelayPoint).where(RelayPoint.id == payload.relay_id))
    if relay is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Point relais introuvable",
        )

    now = _utc_now()
    first_norm = normalize_name(payload.first_name)
    last_norm = normalize_name(payload.last_name)
    attributes = dict(payload.attributes or {})
    expiration = normalize_expiration(attributes.get("expiration_date"))
    if expiration:
        attributes["expiration_date"] = expiration
    tiebreak_hashes = {"birth_date": hash_tiebreak_value(payload.birth_date)}
    if expiration:
        tiebreak_hashes["expiration_date"] = hash_tiebreak_value(expiration)
    if suffix:
        tiebreak_hashes["document_suffix"] = hash_tiebreak_value(suffix)

    report = FoundReport(
        finder_id=current_user.id,
        relay_id=payload.relay_id,
        document_type_id=payload.document_type_id,
        zone_found_id=payload.zone_found_id,
        first_name_norm=first_norm,
        last_name_norm=last_norm,
        attributes=attributes,
        tiebreak_hashes=tiebreak_hashes,
        verrou_enc=suffix.encode("utf-8") if suffix else None,
        photo_key=payload.photo_key,
        deposit_code=_generate_deposit_code(db),
        reward_choice=(
            payload.reward_choice.value
            if isinstance(payload.reward_choice, RewardChoice)
            else payload.reward_choice
        ),
        status=FoundReportStatus.EN_ATTENTE_DEPOT.value,
        deposited_at=now,
    )
    db.add(report)
    db.flush()

    db.add(
        StatusEvent(
            entity_type="found_report",
            entity_id=report.id,
            from_status=None,
            to_status=FoundReportStatus.EN_ATTENTE_DEPOT.value,
            actor_user_id=current_user.id,
            reason="Declaration initiale par le trouveur",
            occurred_at=now,
        )
    )

    db.commit()
    db.refresh(report)
    return DepositOut.model_validate(report)


@router.post("/relay/deposits/lookup", response_model=DepositOut)
def lookup_relay_deposit(
    payload: DepositLookupIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DepositOut:
    """Recherche un depot a partir du code de depot ou du numero d'enveloppe."""
    report: FoundReport | None = None
    if payload.deposit_code:
        report = db.scalar(
            select(FoundReport).where(
                FoundReport.deposit_code == payload.deposit_code.strip().upper()
            )
        )
    elif payload.envelope_number:
        env = db.scalar(
            select(Envelope).where(Envelope.number == payload.envelope_number.strip())
        )
        if env and env.found_report_id:
            report = db.scalar(
                select(FoundReport).where(FoundReport.id == env.found_report_id)
            )

    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Depot introuvable",
        )

    _assert_relay_operator(db, report.relay_id, current_user)
    return DepositOut.model_validate(report)


@router.post("/relay/deposits/{deposit_id}/receive", response_model=EnvelopeSecureOut)
def receive_relay_deposit(
    deposit_id: uuid.UUID,
    payload: DepositReceiveIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EnvelopeSecureOut:
    """Confirme la reception physique d'un depot en attente et le stocke sous enveloppe."""
    report = db.scalar(select(FoundReport).where(FoundReport.id == deposit_id))
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Depot introuvable",
        )

    if report.status != FoundReportStatus.EN_ATTENTE_DEPOT.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ce depot n'est plus en attente de reception",
        )

    _assert_relay_operator(db, report.relay_id, current_user)

    envelope_num = payload.envelope_number.strip()
    envelope = db.scalar(select(Envelope).where(Envelope.number == envelope_num))
    if envelope is not None and envelope.found_report_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ce numero d'enveloppe est deja utilise",
        )

    now = _utc_now()
    prev_status = report.status

    if envelope is None:
        envelope = Envelope(
            number=envelope_num,
            relay_id=report.relay_id,
            found_report_id=report.id,
            status=EnvelopeStatus.EN_STOCK.value,
            seal_photo_key=payload.seal_photo_key,
        )
        db.add(envelope)
        db.flush()
    else:
        envelope.relay_id = report.relay_id
        envelope.found_report_id = report.id
        envelope.status = EnvelopeStatus.EN_STOCK.value
        if payload.seal_photo_key:
            envelope.seal_photo_key = payload.seal_photo_key

    report.status = FoundReportStatus.SECURISE.value
    report.secured_at = now

    db.add(
        EnvelopeEvent(
            envelope_id=envelope.id,
            event_type="received_and_sealed",
            actor_user_id=current_user.id,
            relay_id=report.relay_id,
            payload={"found_report_id": str(report.id), "deposit_code": report.deposit_code},
            occurred_at=now,
        )
    )
    db.add(
        StatusEvent(
            entity_type="found_report",
            entity_id=report.id,
            from_status=prev_status,
            to_status=FoundReportStatus.SECURISE.value,
            actor_user_id=current_user.id,
            reason=f"Reception physique confirmee sous enveloppe {envelope_num}",
            occurred_at=now,
        )
    )

    db.commit()
    db.refresh(envelope)
    db.refresh(report)

    return EnvelopeSecureOut(
        envelope_id=envelope.id,
        envelope_number=envelope.number,
        envelope_status=EnvelopeStatus(envelope.status),
        found_report_id=report.id,
        found_report_status=FoundReportStatus(report.status),
        secured_at=now,
    )


@router.post("/secure-envelope", response_model=EnvelopeSecureOut)
def secure_envelope(
    payload: EnvelopeSecureIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EnvelopeSecureOut:
    """Prise en charge du pli scelle par le responsable de relais (sans saisie d'identite)."""
    report = db.scalar(
        select(FoundReport).where(FoundReport.deposit_code == payload.deposit_code.strip())
    )
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Code de depot introuvable",
        )

    if report.status != FoundReportStatus.EN_ATTENTE_DEPOT.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ce depot ne peut plus etre securise dans son etat actuel",
        )

    _assert_relay_operator(db, report.relay_id, current_user)

    envelope_num = payload.envelope_number.strip()
    envelope = db.scalar(select(Envelope).where(Envelope.number == envelope_num))
    if envelope is not None and envelope.found_report_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ce numero d'enveloppe est deja rattache a un depot",
        )

    now = _utc_now()
    prev_status = report.status

    if envelope is None:
        envelope = Envelope(
            number=envelope_num,
            relay_id=report.relay_id,
            found_report_id=report.id,
            status=EnvelopeStatus.EN_STOCK.value,
            seal_photo_key=payload.seal_photo_key,
        )
        db.add(envelope)
        db.flush()
    else:
        envelope.relay_id = report.relay_id
        envelope.found_report_id = report.id
        envelope.status = EnvelopeStatus.EN_STOCK.value
        if payload.seal_photo_key:
            envelope.seal_photo_key = payload.seal_photo_key

    report.status = FoundReportStatus.SECURISE.value
    report.secured_at = now

    db.add(
        EnvelopeEvent(
            envelope_id=envelope.id,
            event_type="secured_in_relay",
            actor_user_id=current_user.id,
            relay_id=report.relay_id,
            payload={"found_report_id": str(report.id), "deposit_code": report.deposit_code},
            occurred_at=now,
        )
    )
    db.add(
        StatusEvent(
            entity_type="found_report",
            entity_id=report.id,
            from_status=prev_status,
            to_status=FoundReportStatus.SECURISE.value,
            actor_user_id=current_user.id,
            reason=f"Enveloppe {envelope_num} securisee",
            occurred_at=now,
        )
    )

    db.commit()
    db.refresh(envelope)
    db.refresh(report)

    return EnvelopeSecureOut(
        envelope_id=envelope.id,
        envelope_number=envelope.number,
        envelope_status=EnvelopeStatus(envelope.status),
        found_report_id=report.id,
        found_report_status=FoundReportStatus(report.status),
        secured_at=now,
    )