from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from geoalchemy2.elements import WKTElement
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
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
    RelayAgreement,
    RelayPoint,
    StatusEvent,
    User,
    Zone,
)
from app.schemas.relays import HandoverCompleteIn, HandoverOut, RelayCreateIn, RelayOut
from app.services.document_locks import identifier_for_document_type, identifier_payload_from, nin_document_type_ids
from deps import get_current_user, get_user_role_codes, require_roles

router = APIRouter()

DEFAULT_TERANGA_POINTS_ON_DON = 100


class RelayApplicationCreateIn(BaseModel):
    name: str
    zone_id: uuid.UUID
    address: str
    landmark: str | None = None
    longitude: float
    latitude: float
    hours: dict | None = None
    file_keys: list[str] = Field(default_factory=list)


class RelayApplicationUpdateIn(BaseModel):
    name: str | None = None
    zone_id: uuid.UUID | None = None
    address: str | None = None
    landmark: str | None = None
    longitude: float | None = None
    latitude: float | None = None
    hours: dict | None = None
    file_keys: list[str] | None = None


class RelayHandoverByDepositIn(BaseModel):
    claim_id: uuid.UUID
    pass_code: str | None = None
    face_check: FaceCheckStatus = FaceCheckStatus.OK
    proof_photo_key: str | None = None
    notes: str | None = None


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


def _get_manager_relay(db: Session, user_id: uuid.UUID, only_active: bool = False) -> RelayPoint:
    stmt = select(RelayPoint).where(RelayPoint.manager_user_id == user_id)
    if only_active:
        stmt = stmt.where(RelayPoint.status == RelayStatus.ACTIF.value)
    relay = db.scalar(stmt.order_by(desc(RelayPoint.created_at)))
    if relay is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aucun point relais associe a ce compte",
        )
    return relay

from geoalchemy2.shape import to_shape
from app.schemas.relays import RelayAgreementOut

def _serialize_relay(db: Session, relay: RelayPoint) -> RelayOut:
    lat: float | None = None
    lon: float | None = None
    if relay.geom is not None:
        try:
            shape = to_shape(relay.geom)
            lon = float(shape.x)
            lat = float(shape.y)
        except Exception:
            lat = None
            lon = None

    agreements = db.scalars(
        select(RelayAgreement)
        .where(RelayAgreement.relay_id == relay.id)
        .order_by(desc(RelayAgreement.signed_at))
    ).all()

    return RelayOut(
        id=relay.id,
        name=relay.name,
        zone_id=relay.zone_id,
        address=relay.address,
        landmark=relay.landmark,
        latitude=lat,
        longitude=lon,
        hours=relay.hours,
        status=RelayStatus(relay.status),
        manager_user_id=relay.manager_user_id,
        approved_at=relay.approved_at,
        created_at=relay.created_at,
        agreements=[RelayAgreementOut.model_validate(a) for a in agreements],
    )


@router.get("", response_model=list[RelayOut])
def list_relays(
    zone_id: uuid.UUID | None = Query(default=None),
    only_active: bool = Query(default=True),
    db: Session = Depends(get_db),
) -> list[RelayOut]:
    """Liste les points relais disponibles."""
    stmt = select(RelayPoint)
    if zone_id is not None:
        stmt = stmt.where(RelayPoint.zone_id == zone_id)
    if only_active:
        stmt = stmt.where(RelayPoint.status == RelayStatus.ACTIF.value)
    relays = db.scalars(stmt).all()
    return [RelayOut.model_validate(r) for r in relays]


@router.get("/catalog/document-types", response_model=list[dict])
def list_catalog_document_types(
    db: Session = Depends(get_db),
) -> list[dict]:
    """Liste les types de documents proposes aux citoyens."""
    items = db.scalars(
        select(DocumentType)
        .where(DocumentType.active.is_(True))
        .order_by(DocumentType.label_fr)
    ).all()
    locked_ids = nin_document_type_ids(db)
    payload = []
    for item in items:
        identifier = identifier_payload_from(identifier_for_document_type(db, item))
        payload.append(
            {
                "id": str(item.id),
                "code": item.code,
                "label_fr": item.label_fr,
                "label_wo": item.label_wo,
                "requires_nin": item.id in locked_ids,
                "identifier": identifier,
                "requires_suffix": identifier is not None,
            }
        )
    return payload


@router.get("/catalog/zones", response_model=list[dict])
def list_catalog_zones(
    db: Session = Depends(get_db),
) -> list[dict]:
    """Liste les zones utilisees par les declarations, recherches et candidatures."""
    items = db.scalars(select(Zone).order_by(Zone.level, Zone.name)).all()
    return [
        {
            "id": str(item.id),
            "name": item.name,
            "level": item.level,
            "parent_id": str(item.parent_id) if item.parent_id else None,
        }
        for item in items
    ]


@router.get("/me", response_model=RelayOut)
def get_my_relay(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    """Retourne le point relais associe au responsable connecte."""
    relay = _get_manager_relay(db, current_user.id)
    return RelayOut.model_validate(relay)


@router.get("/me/inventory", response_model=dict)
def get_my_relay_inventory(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Retourne l'inventaire des enveloppes et pieces stockees dans le relais."""
    relay = _get_manager_relay(db, current_user.id)
    envelopes = db.scalars(
        select(Envelope)
        .where(Envelope.relay_id == relay.id)
        .order_by(desc(Envelope.created_at))
    ).all()
    reports = db.scalars(
        select(FoundReport)
        .where(
            FoundReport.relay_id == relay.id,
            FoundReport.status.in_(
                [
                    FoundReportStatus.EN_ATTENTE_DEPOT.value,
                    FoundReportStatus.SECURISE.value,
                    FoundReportStatus.A_RISQUE.value,
                    FoundReportStatus.RESERVE.value,
                ]
            ),
        )
        .order_by(desc(FoundReport.created_at))
    ).all()

    return {
        "relay_id": str(relay.id),
        "relay_name": relay.name,
        "envelopes": [
            {
                "id": str(env.id),
                "number": env.number,
                "found_report_id": str(env.found_report_id) if env.found_report_id else None,
                "status": env.status,
            }
            for env in envelopes
        ],
        "reports": [
            {
                "id": str(rep.id),
                "deposit_code": rep.deposit_code,
                "document_type_id": str(rep.document_type_id),
                "status": rep.status,
                "secured_at": rep.secured_at.isoformat() if rep.secured_at else None,
            }
            for rep in reports
        ],
    }


@router.get("/me/wallet", response_model=dict)
def get_my_relay_wallet(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Charge le solde du Wallet du point relais."""
    relay = _get_manager_relay(db, current_user.id)
    account = db.scalar(
        select(LedgerAccount).where(
            LedgerAccount.owner_type == LedgerOwnerType.RELAY.value,
            LedgerAccount.owner_id == relay.id,
            LedgerAccount.kind == "relay_commission",
        )
    )
    balance_xof = 0
    if account is not None:
        balance_xof = int(
            db.scalar(
                select(func.coalesce(func.sum(LedgerEntry.amount_xof), 0)).where(
                    LedgerEntry.account_id == account.id
                )
            )
            or 0
        )

    return {
        "relay_id": str(relay.id),
        "balance_xof": balance_xof,
        "currency": "XOF",
    }


@router.get("/me/transactions", response_model=list[dict])
def get_my_relay_transactions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    """Retourne l'historique des transactions du Wallet du point relais."""
    relay = _get_manager_relay(db, current_user.id)
    account = db.scalar(
        select(LedgerAccount).where(
            LedgerAccount.owner_type == LedgerOwnerType.RELAY.value,
            LedgerAccount.owner_id == relay.id,
            LedgerAccount.kind == "relay_commission",
        )
    )
    if account is None:
        return []

    rows = db.execute(
        select(LedgerEntry, LedgerTransaction)
        .join(LedgerTransaction, LedgerEntry.transaction_id == LedgerTransaction.id)
        .where(LedgerEntry.account_id == account.id)
        .order_by(desc(LedgerEntry.occurred_at))
    ).all()

    return [
        {
            "entry_id": str(entry.id),
            "transaction_id": str(tx.id),
            "kind": tx.kind,
            "amount_xof": entry.amount_xof,
            "ref_type": tx.ref_type,
            "ref_id": str(tx.ref_id) if tx.ref_id else None,
            "occurred_at": entry.occurred_at.isoformat(),
        }
        for entry, tx in rows
    ]


@router.post("/applications", response_model=RelayOut, status_code=status.HTTP_201_CREATED)
def create_relay_application(
    payload: RelayApplicationCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    """Cree et soumet une candidature d'ouverture de point relais."""
    now = _utc_now()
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
    db.flush()

    for idx, fkey in enumerate(payload.file_keys):
        db.add(
            RelayAgreement(
                relay_id=relay.id,
                version=f"application_doc_{idx + 1}",
                signed_at=now,
                file_key=fkey,
            )
        )

    db.commit()
    db.refresh(relay)
    return RelayOut.model_validate(relay)


@router.get("/applications/me", response_model=RelayOut)
def get_my_relay_application(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    """Retourne la candidature de point relais du responsable connecte."""
    relay = _get_manager_relay(db, current_user.id)
    return RelayOut.model_validate(relay)


@router.patch("/applications/me", response_model=RelayOut)
def update_my_relay_application(
    payload: RelayApplicationUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    """Modifie une candidature en attente ou refusee avant nouvel envoi."""
    relay = _get_manager_relay(db, current_user.id)
    if relay.status == RelayStatus.ACTIF.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Un relais deja actif ne peut pas etre modifie via candidature",
        )

    if payload.name is not None:
        relay.name = payload.name.strip()
    if payload.zone_id is not None:
        relay.zone_id = payload.zone_id
    if payload.address is not None:
        relay.address = payload.address.strip()
    if payload.landmark is not None:
        relay.landmark = payload.landmark.strip()
    if payload.longitude is not None and payload.latitude is not None:
        relay.geom = WKTElement(f"POINT({payload.longitude} {payload.latitude})", srid=4326)
    if payload.hours is not None:
        relay.hours = payload.hours
    if payload.file_keys:
        now = _utc_now()
        for idx, fkey in enumerate(payload.file_keys):
            db.add(
                RelayAgreement(
                    relay_id=relay.id,
                    version=f"application_doc_rev_{idx + 1}",
                    signed_at=now,
                    file_key=fkey,
                )
            )

    db.commit()
    db.refresh(relay)
    return RelayOut.model_validate(relay)


@router.post("/applications/me/submit", response_model=RelayOut)
def resubmit_my_relay_application(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    """Renvoie une candidature modifiee pour examen administrateur."""
    relay = _get_manager_relay(db, current_user.id)
    if relay.status == RelayStatus.ACTIF.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ce relais est deja actif",
        )

    prev_status = relay.status
    relay.status = RelayStatus.EN_VALIDATION.value
    db.add(
        StatusEvent(
            entity_type="relay_point",
            entity_id=relay.id,
            from_status=prev_status,
            to_status=RelayStatus.EN_VALIDATION.value,
            actor_user_id=current_user.id,
            reason="Candidature renvoyee pour examen",
            occurred_at=_utc_now(),
        )
    )
    db.commit()
    db.refresh(relay)
    return RelayOut.model_validate(relay)


@router.get("/{relay_id}", response_model=RelayOut)
def get_relay_detail(
    relay_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> RelayOut:
    """Retourne la fiche publique d'un point relais."""
    relay = db.scalar(select(RelayPoint).where(RelayPoint.id == relay_id))
    if relay is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Point relais introuvable",
        )
    return RelayOut.model_validate(relay)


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
    db.commit()
    db.refresh(relay)
    return RelayOut.model_validate(relay)


def _execute_handover(
    db: Session,
    claim: Claim,
    current_user: User,
    face_check: FaceCheckStatus | str,
    proof_photo_key: str | None,
    notes: str | None,
) -> HandoverOut:
    if claim.status not in (
        ClaimStatus.PAIEMENT_VERIFIE.value,
        ClaimStatus.PASS_EMIS.value,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La reclamation n'est pas prete pour la remise physique",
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
        face_check.value if isinstance(face_check, FaceCheckStatus) else face_check
    )
    if face_value != FaceCheckStatus.OK.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Controle visuel non concluant : remise refusee",
        )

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
        proof_photo_key=proof_photo_key,
        notes=notes,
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
    return _execute_handover(
        db=db,
        claim=claim,
        current_user=current_user,
        face_check=payload.face_check,
        proof_photo_key=payload.proof_photo_key,
        notes=payload.notes,
    )


@router.post("/deposits/{deposit_id}/handover", response_model=HandoverOut)
def complete_handover_by_deposit(
    deposit_id: uuid.UUID,
    payload: RelayHandoverByDepositIn,
    current_user: User = Depends(
        require_roles(RoleCode.RELAY_MANAGER.value, RoleCode.ADMIN_SUPPORT.value)
    ),
    db: Session = Depends(get_db),
) -> HandoverOut:
    """Enregistre la remise physique a partir de l'identifiant du depot."""
    claim = db.scalar(
        select(Claim).where(
            Claim.id == payload.claim_id,
            Claim.found_report_id == deposit_id,
        )
    )
    if claim is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reclamation introuvable pour ce depot",
        )
    return _execute_handover(
        db=db,
        claim=claim,
        current_user=current_user,
        face_check=payload.face_check,
        proof_photo_key=payload.proof_photo_key,
        notes=payload.notes,
    )