from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from geoalchemy2 import Geometry
from geoalchemy2.elements import WKTElement
from sqlalchemy import cast, desc, func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.enums import (
    ClaimStatus,
    EnvelopeStatus,
    FaceCheckStatus,
    FoundReportStatus,
    LedgerOwnerType,
    LedgerTransactionKind,
    RelayStatus,
    RewardChoice,
    RoleCode,
    ScopeType,
)
from app.models.models import (
    Claim,
    DocumentType,
    Envelope,
    EnvelopeEvent,
    FeeConfig,
    FoundReport,
    Handover,
    LedgerAccount,
    LedgerEntry,
    LedgerTransaction,
    PointsLedger,
    RelayPoint,
    Role,
    StatusEvent,
    UserRole,
    Zone,
    User,
)
from app.schemas.relays import HandoverCompleteIn, HandoverOut, RelayCreateIn, RelayOut
from deps import get_current_user, get_user_role_codes, require_roles

router = APIRouter()

DEFAULT_TERANGA_POINTS_ON_DON = 100


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _get_or_create_ledger_account(
    db: Session,
    owner_type: LedgerOwnerType,
    owner_id: uuid.UUID | None,
    kind: str,
    currency: str = "XOF",
) -> LedgerAccount:
    stmt = select(LedgerAccount).where(
        LedgerAccount.owner_type == owner_type.value,
        LedgerAccount.kind == kind,
    )
    if owner_id is None:
        stmt = stmt.where(LedgerAccount.owner_id.is_(None))
    else:
        stmt = stmt.where(LedgerAccount.owner_id == owner_id)

    account = db.scalar(stmt)
    if account is None:
        account = LedgerAccount(
            owner_type=owner_type.value,
            owner_id=owner_id,
            currency=currency,
            kind=kind,
        )
        db.add(account)
        db.flush()
    return account


def _compute_split_xof(amount_xof: int, fee_cfg: FeeConfig | None) -> dict[str, int]:
    """Ventile amount_xof en pourcentages avec arrondi entier et reste rattache a platform."""
    relay_pct = fee_cfg.relay_share_pct if fee_cfg else 20
    finder_pct = fee_cfg.finder_share_pct if fee_cfg else 40
    platform_pct = fee_cfg.platform_share_pct if fee_cfg else 40

    if relay_pct + finder_pct + platform_pct != 100:
        relay_pct, finder_pct, platform_pct = 20, 40, 40

    relay_xof = (amount_xof * relay_pct) // 100
    finder_xof = (amount_xof * finder_pct) // 100
    platform_xof = amount_xof - relay_xof - finder_xof
    return {
        "relay": relay_xof,
        "finder": finder_xof,
        "platform": platform_xof,
    }


@router.get("", response_model=list[RelayOut])
def list_relays(
    zone_id: uuid.UUID | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[RelayOut]:
    """Liste les points relais disponibles."""
    longitude = func.ST_X(cast(RelayPoint.geom, Geometry(srid=4326))).label("longitude")
    latitude = func.ST_Y(cast(RelayPoint.geom, Geometry(srid=4326))).label("latitude")
    stmt = select(RelayPoint, longitude, latitude)
    if zone_id is not None:
        stmt = stmt.where(RelayPoint.zone_id == zone_id)
    stmt = stmt.where(RelayPoint.status == RelayStatus.ACTIF.value)
    rows = db.execute(stmt).all()
    return [
        RelayOut.model_validate(relay).model_copy(
            update={"longitude": float(lon), "latitude": float(lat)}
        )
        for relay, lon, lat in rows
    ]


@router.get("/mine", response_model=list[RelayOut])
def list_my_relays(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RelayOut]:
    longitude = func.ST_X(cast(RelayPoint.geom, Geometry(srid=4326))).label("longitude")
    latitude = func.ST_Y(cast(RelayPoint.geom, Geometry(srid=4326))).label("latitude")
    rows = db.execute(
        select(RelayPoint, longitude, latitude)
        .where(RelayPoint.manager_user_id == current_user.id)
        .order_by(RelayPoint.created_at.desc())
    ).all()
    return [
        RelayOut.model_validate(relay).model_copy(
            update={"longitude": float(lon), "latitude": float(lat)}
        )
        for relay, lon, lat in rows
    ]


@router.get("/catalog/document-types", response_model=list[dict[str, str]])
def list_document_types(db: Session = Depends(get_db)) -> list[dict[str, str]]:
    rows = db.scalars(
        select(DocumentType).where(DocumentType.active.is_(True)).order_by(DocumentType.label_fr)
    ).all()
    return [
        {"id": str(row.id), "code": row.code, "label_fr": row.label_fr}
        for row in rows
    ]


@router.get("/catalog/zones", response_model=list[dict[str, str]])
def list_zones(db: Session = Depends(get_db)) -> list[dict[str, str]]:
    rows = db.scalars(select(Zone).order_by(Zone.level, Zone.name)).all()
    return [
        {"id": str(row.id), "name": row.name, "level": row.level}
        for row in rows
    ]


@router.post("", response_model=RelayOut, status_code=status.HTTP_201_CREATED)
def create_relay_request(
    payload: RelayCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    """Soumet une demande d'ouverture de point relais (statut initial en_validation)."""
    point_wkt = WKTElement(f"POINT({payload.longitude} {payload.latitude})", srid=4326)
    relay = RelayPoint(
        name=payload.name.strip(),
        zone_id=payload.zone_id,
        address=payload.address.strip(),
        landmark=payload.landmark.strip() if payload.landmark else None,
        geom=point_wkt,
        hours=payload.hours,
        status=RelayStatus.EN_VALIDATION.value,
        manager_user_id=current_user.id,
    )
    db.add(relay)
    role = db.scalar(select(Role).where(Role.code == RoleCode.RELAY_MANAGER.value))
    if role is None:
        role = Role(code=RoleCode.RELAY_MANAGER.value, label="Responsable Point Relais")
        db.add(role)
        db.flush()
    db.add(
        UserRole(
            user_id=current_user.id,
            role_id=role.id,
            scope_type=ScopeType.RELAY.value,
            scope_id=relay.id,
            granted_at=_utc_now(),
        )
    )
    db.commit()
    db.refresh(relay)
    return RelayOut.model_validate(relay).model_copy(
        update={"longitude": payload.longitude, "latitude": payload.latitude}
    )


@router.post("/handovers/complete", response_model=HandoverOut)
def complete_handover(
    payload: HandoverCompleteIn,
    current_user: User = Depends(
        require_roles(RoleCode.RELAY_MANAGER.value, RoleCode.ADMIN_SUPPORT.value)
    ),
    db: Session = Depends(get_db),
) -> HandoverOut:
    """Valide la remise physique au guichet, ventile le sequestre et attribue la recompense."""
    claim = db.scalar(select(Claim).where(Claim.id == payload.claim_id))
    if claim is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reclamation introuvable",
        )

    if claim.status not in (
        ClaimStatus.PAIEMENT_VERIFIE.value,
        ClaimStatus.PASS_EMIS.value,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La reclamation n'est pas prete pour la remise physique",
        )

    pass_payload = decode_access_token(payload.pass_code)
    if pass_payload.get("typ") != "claim_pass" or pass_payload.get("sub") != str(claim.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Pass invalide pour cette reclamation",
        )

    now = _utc_now()
    if claim.pass_expires_at is not None and claim.pass_expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le Pass de retrait a expire",
        )

    report = db.scalar(
        select(FoundReport).where(FoundReport.id == claim.found_report_id)
    )
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Piece associee introuvable",
        )

    relay = db.scalar(select(RelayPoint).where(RelayPoint.id == report.relay_id))
    if relay is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Point relais introuvable",
        )

    if relay.status != RelayStatus.ACTIF.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Le point relais n'est pas actif",
        )

    roles = get_user_role_codes(current_user)
    if RoleCode.RELAY_MANAGER.value in roles and relay.manager_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vous n'etes pas le responsable de ce point relais",
        )

    existing_handover = db.scalar(
        select(Handover).where(Handover.claim_id == claim.id)
    )
    if existing_handover is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Une remise a deja ete enregistree pour cette reclamation",
        )

    face_value = (
        payload.face_check.value
        if isinstance(payload.face_check, FaceCheckStatus)
        else payload.face_check
    )
    if face_value != FaceCheckStatus.OK.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Controle visuel non concluant : remise refusee",
        )

    # Recherche du montant total en sequestre sur la transaction d'entree liee a la reclamation
    escrow_account = _get_or_create_ledger_account(
        db, LedgerOwnerType.ESCROW, None, "escrow_main"
    )
    total_escrow_xof = 2500

    fee_cfg = db.scalar(
        select(FeeConfig)
        .where(FeeConfig.effective_from <= now)
        .order_by(desc(FeeConfig.effective_from))
    )
    if fee_cfg is not None and fee_cfg.price_total_xof > 0:
        total_escrow_xof = fee_cfg.price_total_xof

    split = _compute_split_xof(total_escrow_xof, fee_cfg)
    relay_account = _get_or_create_ledger_account(
        db, LedgerOwnerType.RELAY, relay.id, "relay_commission"
    )
    platform_account = _get_or_create_ledger_account(
        db, LedgerOwnerType.PLATFORM, None, "platform_revenue"
    )

    is_donation = report.reward_choice == RewardChoice.DON.value
    points_awarded = 0

    if is_donation:
        # Choix 'don' : la part prevue pour le trouveur reste sur le compte platform
        platform_credit_xof = split["platform"] + split["finder"]
        finder_credit_xof = 0
        points_awarded = DEFAULT_TERANGA_POINTS_ON_DON
        db.add(
            PointsLedger(
                user_id=report.finder_id,
                delta=points_awarded,
                reason="Don citoyen valide au retrait",
                ref_type="claim",
                ref_id=claim.id,
                created_at=now,
            )
        )
    else:
        platform_credit_xof = split["platform"]
        finder_credit_xof = split["finder"]

    tx = LedgerTransaction(
        kind=LedgerTransactionKind.ESCROW_SPLIT.value,
        ref_type="claim",
        ref_id=claim.id,
        idempotency_key=f"escrow_split:{claim.id}",
        occurred_at=now,
    )
    db.add(tx)
    db.flush()

    entries = [
        LedgerEntry(
            transaction_id=tx.id,
            account_id=escrow_account.id,
            amount_xof=-total_escrow_xof,
            occurred_at=now,
        ),
        LedgerEntry(
            transaction_id=tx.id,
            account_id=relay_account.id,
            amount_xof=split["relay"],
            occurred_at=now,
        ),
        LedgerEntry(
            transaction_id=tx.id,
            account_id=platform_account.id,
            amount_xof=platform_credit_xof,
            occurred_at=now,
        ),
    ]
    if finder_credit_xof > 0:
        finder_account = _get_or_create_ledger_account(
            db, LedgerOwnerType.USER, report.finder_id, "finder_reward"
        )
        entries.append(
            LedgerEntry(
                transaction_id=tx.id,
                account_id=finder_account.id,
                amount_xof=finder_credit_xof,
                occurred_at=now,
            )
        )

    db.add_all(entries)

    handover = Handover(
        claim_id=claim.id,
        relay_id=relay.id,
        handed_by_user_id=current_user.id,
        face_check=face_value,
        proof_photo_key=payload.proof_photo_key,
        notes=payload.notes,
        handed_at=now,
    )
    db.add(handover)
    db.flush()

    prev_claim_status = claim.status
    prev_report_status = report.status

    claim.status = ClaimStatus.RETIREE.value
    claim.collected_at = now

    report.status = FoundReportStatus.RESTITUE.value
    report.closed_at = now
    report.closed_reason = "Remise physique effectuee au point relais"

    envelope = db.scalar(
        select(Envelope).where(Envelope.found_report_id == report.id)
    )
    if envelope is not None:
        envelope.status = EnvelopeStatus.REMISE.value
        db.add(
            EnvelopeEvent(
                envelope_id=envelope.id,
                event_type="handed_over",
                actor_user_id=current_user.id,
                relay_id=relay.id,
                payload={"claim_id": str(claim.id)},
                occurred_at=now,
            )
        )

    db.add(
        StatusEvent(
            entity_type="claim",
            entity_id=claim.id,
            from_status=prev_claim_status,
            to_status=ClaimStatus.RETIREE.value,
            actor_user_id=current_user.id,
            reason="Piece remise et verifiee au relais",
            occurred_at=now,
        )
    )
    db.add(
        StatusEvent(
            entity_type="found_report",
            entity_id=report.id,
            from_status=prev_report_status,
            to_status=FoundReportStatus.RESTITUE.value,
            actor_user_id=current_user.id,
            reason="Piece restituee au proprietaire",
            occurred_at=now,
        )
    )

    db.commit()
    db.refresh(handover)

    return HandoverOut(
        handover_id=handover.id,
        claim_id=claim.id,
        found_report_id=report.id,
        face_check=FaceCheckStatus(handover.face_check),
        handed_at=now,
        split_xof={
            "relay": split["relay"],
            "finder_cash": finder_credit_xof,
            "platform": platform_credit_xof,
        },
        reward_type="don" if is_donation else "prime",
        points_awarded=points_awarded,
    )