from datetime import datetime, timedelta, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import and_, desc, func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.enums import (
    ClaimStatus,
    FoundReportStatus,
    IncidentStatus,
    PaymentStatus,
    PayoutItemStatus,
    ProofReviewStatus,
    RelayStatus,
    RoleCode,
    ScopeType,
)
from app.models.models import (
    AuditLog,
    Claim,
    ClaimProof,
    DocumentType,
    FoundReport,
    Incident,
    Payment,
    PaymentProof,
    PayoutItem,
    RelayAgreement,
    RelayPoint,
    Role,
    StatusEvent,
    User,
    UserRole,
)
from app.schemas.admin import (
    AssignRoleIn,
    IncidentCreateIn,
    IncidentResolveIn,
    PurgeRunOut,
    RelayStatusUpdateIn,
)
from app.services.document_locks import (
    identifier_for_document_type,
    identifier_payload_from,
    nin_document_type_ids,
    set_document_identifier,
    set_document_nin_lock,
)
from deps import get_current_user, require_roles

router = APIRouter()


class AdminDecisionIn(BaseModel):
    approved: bool
    reason: str | None = None


class PayoutMarkPaidIn(BaseModel):
    provider_ref: str | None = None

class DocumentTypeCreateIn(BaseModel):
    code: str
    label_fr: str
    label_wo: str | None = None
    active: bool = True
    country_code: str = "SN"
    requires_nin: bool = False
    has_identifier: bool | None = None
    identifier_label: str | None = None
    identifier_charset: str | None = None


class DocumentTypeUpdateIn(BaseModel):
    code: str | None = None
    label_fr: str | None = None
    label_wo: str | None = None
    active: bool | None = None
    country_code: str | None = None
    requires_nin: bool | None = None
    has_identifier: bool | None = None
    identifier_label: str | None = None
    identifier_charset: str | None = None


def _document_type_out(dt: DocumentType, locked_ids: set, db: Session) -> dict:
    identifier = identifier_payload_from(identifier_for_document_type(db, dt))
    return {
        "id": str(dt.id),
        "code": dt.code,
        "label_fr": dt.label_fr,
        "label_wo": dt.label_wo,
        "active": dt.active,
        "country_code": dt.country_code,
        "requires_nin": dt.id in locked_ids,
        "has_identifier": identifier is not None,
        "identifier": identifier,
    }


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


@router.get("/dashboard/summary", response_model=dict)
def get_admin_dashboard_summary(
    _: User = Depends(
        require_roles(
            RoleCode.ADMIN_SUPPORT.value,
            RoleCode.ADMIN_FINANCE.value,
            RoleCode.ADMIN_VIEWER.value,
        )
    ),
    db: Session = Depends(get_db),
) -> dict:
    """Calcule les indicateurs en temps reel du tableau de bord administrateur."""
    return {
        "users_total": int(db.scalar(select(func.count()).select_from(User)) or 0),
        "relays_active": int(
            db.scalar(
                select(func.count())
                .select_from(RelayPoint)
                .where(RelayPoint.status == RelayStatus.ACTIF.value)
            )
            or 0
        ),
        "relays_pending": int(
            db.scalar(
                select(func.count())
                .select_from(RelayPoint)
                .where(RelayPoint.status == RelayStatus.EN_VALIDATION.value)
            )
            or 0
        ),
        "found_reports_total": int(db.scalar(select(func.count()).select_from(FoundReport)) or 0),
        "found_reports_secured": int(
            db.scalar(
                select(func.count())
                .select_from(FoundReport)
                .where(FoundReport.status == FoundReportStatus.SECURISE.value)
            )
            or 0
        ),
        "claims_total": int(db.scalar(select(func.count()).select_from(Claim)) or 0),
        "claims_completed": int(
            db.scalar(
                select(func.count())
                .select_from(Claim)
                .where(Claim.status == ClaimStatus.RETIREE.value)
            )
            or 0
        ),
        "payments_pending": int(
            db.scalar(
                select(func.count())
                .select_from(Payment)
                .where(Payment.status == PaymentStatus.EN_VERIFICATION.value)
            )
            or 0
        ),
        "proofs_pending": int(
            db.scalar(
                select(func.count())
                .select_from(ClaimProof)
                .where(ClaimProof.status == ProofReviewStatus.PENDING.value)
            )
            or 0
        ),
        "payouts_pending": int(
            db.scalar(
                select(func.count())
                .select_from(PayoutItem)
                .where(PayoutItem.status == PayoutItemStatus.A_PAYER.value)
            )
            or 0
        ),
        "incidents_open": int(
            db.scalar(
                select(func.count())
                .select_from(Incident)
                .where(Incident.status != IncidentStatus.CLOS.value)
            )
            or 0
        ),
    }


@router.get("/relays", response_model=list[dict])
def list_admin_relays(
    status_filter: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(
        require_roles(
            RoleCode.ADMIN_SUPPORT.value,
            RoleCode.ADMIN_FINANCE.value,
            RoleCode.ADMIN_VIEWER.value,
        )
    ),
    db: Session = Depends(get_db),
) -> list[dict]:
    """Charge la liste complete des points relais et leurs statuts."""
    stmt = select(RelayPoint)
    if status_filter:
        stmt = stmt.where(RelayPoint.status == status_filter)
    relays = db.scalars(stmt.order_by(desc(RelayPoint.created_at)).offset(offset).limit(limit)).all()
    return [
        {
            "id": str(r.id),
            "name": r.name,
            "zone_id": str(r.zone_id),
            "address": r.address,
            "landmark": r.landmark,
            "status": r.status,
            "manager_user_id": str(r.manager_user_id),
            "approved_at": r.approved_at.isoformat() if r.approved_at else None,
        }
        for r in relays
    ]


@router.get("/relay-applications", response_model=list[dict])
def list_relay_applications(
    status_filter: str | None = Query(default="pending", alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(require_roles(RoleCode.ADMIN_SUPPORT.value, RoleCode.ADMIN_VIEWER.value)),
    db: Session = Depends(get_db),
) -> list[dict]:
    """Charge les candidatures de points relais (pending = en_validation)."""
    mapped_status = (
        RelayStatus.EN_VALIDATION.value if status_filter == "pending" else status_filter
    )
    stmt = select(RelayPoint)
    if mapped_status:
        stmt = stmt.where(RelayPoint.status == mapped_status)
    items = db.scalars(stmt.order_by(desc(RelayPoint.created_at)).offset(offset).limit(limit)).all()
    return [
        {
            "application_id": str(r.id),
            "name": r.name,
            "zone_id": str(r.zone_id),
            "address": r.address,
            "status": r.status,
            "manager_user_id": str(r.manager_user_id),
            "created_at": r.created_at.isoformat(),
        }
        for r in items
    ]


@router.get("/relay-applications/{application_id}", response_model=dict)
def get_relay_application_detail(
    application_id: uuid.UUID,
    _: User = Depends(require_roles(RoleCode.ADMIN_SUPPORT.value, RoleCode.ADMIN_VIEWER.value)),
    db: Session = Depends(get_db),
) -> dict:
    """Retourne le detail et les pieces jointes d'une candidature de point relais."""
    relay = db.scalar(select(RelayPoint).where(RelayPoint.id == application_id))
    if relay is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Candidature introuvable",
        )
    agreements = db.scalars(
        select(RelayAgreement).where(RelayAgreement.relay_id == relay.id)
    ).all()
    return {
        "application_id": str(relay.id),
        "name": relay.name,
        "zone_id": str(relay.zone_id),
        "address": relay.address,
        "landmark": relay.landmark,
        "hours": relay.hours,
        "status": relay.status,
        "manager_user_id": str(relay.manager_user_id),
        "documents": [
            {
                "id": str(ag.id),
                "version": ag.version,
                "file_key": ag.file_key,
                "signed_at": ag.signed_at.isoformat(),
            }
            for ag in agreements
        ],
    }


@router.post("/relay-applications/{application_id}/decision", response_model=dict)
def decide_relay_application(
    application_id: uuid.UUID,
    payload: AdminDecisionIn,
    current_user: User = Depends(require_roles(RoleCode.ADMIN_SUPPORT.value)),
    db: Session = Depends(get_db),
) -> dict:
    """Approuve ou refuse une candidature de point relais (motif requis en cas de refus)."""
    relay = db.scalar(select(RelayPoint).where(RelayPoint.id == application_id))
    if relay is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Candidature introuvable",
        )

    if not payload.approved and not (payload.reason and payload.reason.strip()):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Un motif est obligatoire en cas de refus",
        )

    now = _utc_now()
    prev_status = relay.status
    if payload.approved:
        relay.status = RelayStatus.ACTIF.value
        relay.approved_by = current_user.id
        relay.approved_at = now

        manager_role = db.scalar(select(Role).where(Role.code == RoleCode.RELAY_MANAGER.value))
        if manager_role is None:
            manager_role = Role(code=RoleCode.RELAY_MANAGER.value, label="Responsable Point Relais")
            db.add(manager_role)
            db.flush()

        existing_role = db.scalar(
            select(UserRole).where(
                UserRole.user_id == relay.manager_user_id,
                UserRole.role_id == manager_role.id,
                UserRole.scope_type == ScopeType.RELAY.value,
                UserRole.scope_id == relay.id,
            )
        )
        if existing_role is None:
            db.add(
                UserRole(
                    user_id=relay.manager_user_id,
                    role_id=manager_role.id,
                    scope_type=ScopeType.RELAY.value,
                    scope_id=relay.id,
                    granted_by=current_user.id,
                    granted_at=now,
                )
            )
    else:
        relay.status = RelayStatus.FERME.value

    db.add(
        StatusEvent(
            entity_type="relay_point",
            entity_id=relay.id,
            from_status=prev_status,
            to_status=relay.status,
            actor_user_id=current_user.id,
            reason=payload.reason.strip() if payload.reason else "Candidature approuvee",
            occurred_at=now,
        )
    )
    db.add(
        AuditLog(
            actor_user_id=current_user.id,
            action="relay_application_decision",
            entity_type="relay_point",
            entity_id=relay.id,
            diff={"from": prev_status, "to": relay.status, "reason": payload.reason},
            occurred_at=now,
        )
    )
    db.commit()
    return {"application_id": str(relay.id), "status": relay.status}


@router.get("/payments", response_model=list[dict])
def list_admin_payments(
    status_filter: str | None = Query(default="pending", alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(require_roles(RoleCode.ADMIN_FINANCE.value, RoleCode.ADMIN_VIEWER.value)),
    db: Session = Depends(get_db),
) -> list[dict]:
    """Charge les paiements en attente de verification."""
    mapped_status = (
        PaymentStatus.EN_VERIFICATION.value if status_filter == "pending" else status_filter
    )
    stmt = select(Payment)
    if mapped_status:
        stmt = stmt.where(Payment.status == mapped_status)
    payments = db.scalars(
        stmt.order_by(desc(Payment.submitted_at)).offset(offset).limit(limit)
    ).all()
    return [
        {
            "id": str(p.id),
            "claim_id": str(p.claim_id) if p.claim_id else None,
            "payer_id": str(p.payer_id),
            "amount_xof": p.amount_xof,
            "provider": p.provider,
            "reference": p.reference,
            "status": p.status,
            "submitted_at": p.submitted_at.isoformat(),
        }
        for p in payments
    ]


@router.get("/proofs", response_model=list[dict])
def list_admin_proofs(
    status_filter: str | None = Query(default="pending", alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(
        require_roles(
            RoleCode.ADMIN_SUPPORT.value,
            RoleCode.ADMIN_FINANCE.value,
            RoleCode.ADMIN_VIEWER.value,
        )
    ),
    db: Session = Depends(get_db),
) -> list[dict]:
    """Charge les justificatifs de reclamation en attente de verification."""
    stmt = select(ClaimProof)
    if status_filter:
        stmt = stmt.where(ClaimProof.status == status_filter)
    proofs = db.scalars(stmt.offset(offset).limit(limit)).all()
    return [
        {
            "id": str(pr.id),
            "claim_id": str(pr.claim_id),
            "type": pr.type,
            "file_key": pr.file_key,
            "status": pr.status,
        }
        for pr in proofs
    ]


@router.post("/proofs/{proof_id}/decision", response_model=dict)
def decide_claim_proof(
    proof_id: uuid.UUID,
    payload: AdminDecisionIn,
    current_user: User = Depends(
        require_roles(RoleCode.ADMIN_SUPPORT.value, RoleCode.ADMIN_FINANCE.value)
    ),
    db: Session = Depends(get_db),
) -> dict:
    """Approuve (ok) ou refuse (ko) un justificatif de reclamation."""
    proof = db.scalar(select(ClaimProof).where(ClaimProof.id == proof_id))
    if proof is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Justificatif introuvable",
        )
    if proof.status != ProofReviewStatus.PENDING.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ce justificatif a deja ete traite",
        )

    now = _utc_now()
    proof.status = ProofReviewStatus.OK.value if payload.approved else ProofReviewStatus.KO.value
    proof.reviewed_by = current_user.id
    proof.reviewed_at = now
    proof.purge_at = now + timedelta(days=settings.PURGE_AFTER_DAYS)

    db.add(
        AuditLog(
            actor_user_id=current_user.id,
            action="claim_proof_decision",
            entity_type="claim_proof",
            entity_id=proof.id,
            diff={"status": proof.status, "reason": payload.reason},
            occurred_at=now,
        )
    )
    db.commit()
    return {"proof_id": str(proof.id), "status": proof.status}


@router.get("/payouts", response_model=list[dict])
def list_admin_payouts(
    status_filter: str | None = Query(default="pending", alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(require_roles(RoleCode.ADMIN_FINANCE.value, RoleCode.ADMIN_VIEWER.value)),
    db: Session = Depends(get_db),
) -> list[dict]:
    """Liste les versements / retraits en attente de traitement."""
    mapped_status = (
        PayoutItemStatus.A_PAYER.value if status_filter == "pending" else status_filter
    )
    stmt = select(PayoutItem)
    if mapped_status:
        stmt = stmt.where(PayoutItem.status == mapped_status)
    items = db.scalars(stmt.offset(offset).limit(limit)).all()
    return [
        {
            "payout_id": str(it.id),
            "account_id": str(it.account_id),
            "amount_xof": it.amount_xof,
            "provider": it.provider,
            "status": it.status,
            "paid_at": it.paid_at.isoformat() if it.paid_at else None,
            "provider_ref": it.provider_ref,
        }
        for it in items
    ]


@router.post("/payouts/{payout_id}/mark-paid", response_model=dict)
def mark_payout_paid(
    payout_id: uuid.UUID,
    payload: PayoutMarkPaidIn,
    current_user: User = Depends(require_roles(RoleCode.ADMIN_FINANCE.value)),
    db: Session = Depends(get_db),
) -> dict:
    """Marque un versement comme effectue."""
    item = db.scalar(select(PayoutItem).where(PayoutItem.id == payout_id))
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Versement introuvable",
        )
    if item.status == PayoutItemStatus.PAYE.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ce versement est deja marque comme paye",
        )

    now = _utc_now()
    item.status = PayoutItemStatus.PAYE.value
    item.paid_by = current_user.id
    item.paid_at = now
    item.provider_ref = payload.provider_ref.strip() if payload.provider_ref else None

    db.add(
        AuditLog(
            actor_user_id=current_user.id,
            action="payout_marked_paid",
            entity_type="payout_item",
            entity_id=item.id,
            diff={"status": item.status, "provider_ref": item.provider_ref},
            occurred_at=now,
        )
    )
    db.commit()
    return {
        "payout_id": str(item.id),
        "status": item.status,
        "paid_at": now.isoformat(),
    }


@router.post("/roles/assign", status_code=status.HTTP_201_CREATED)
def assign_role(
    payload: AssignRoleIn,
    current_user: User = Depends(require_roles(RoleCode.ADMIN_SUPPORT.value)),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Attribue un role (global ou lie a un relais) a un utilisateur."""
    target_user = db.scalar(select(User).where(User.id == payload.user_id))
    if target_user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur introuvable",
        )

    role_code = (
        payload.role_code.value
        if isinstance(payload.role_code, RoleCode)
        else payload.role_code
    )
    role = db.scalar(select(Role).where(Role.code == role_code))
    if role is None:
        role = Role(code=role_code, label=role_code)
        db.add(role)
        db.flush()

    existing = db.scalar(
        select(UserRole).where(
            UserRole.user_id == target_user.id,
            UserRole.role_id == role.id,
            UserRole.scope_type == payload.scope_type,
            UserRole.scope_id == payload.scope_id,
        )
    )
    if existing is None:
        db.add(
            UserRole(
                user_id=target_user.id,
                role_id=role.id,
                scope_type=payload.scope_type,
                scope_id=payload.scope_id,
                granted_by=current_user.id,
                granted_at=_utc_now(),
            )
        )
        db.commit()

    return {"status": "ok", "role": role_code}


@router.patch("/relays/{relay_id}/status", response_model=dict)
def update_relay_status(
    relay_id: uuid.UUID,
    payload: RelayStatusUpdateIn,
    current_user: User = Depends(require_roles(RoleCode.ADMIN_SUPPORT.value)),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Valide, suspend ou ferme un point relais."""
    relay = db.scalar(select(RelayPoint).where(RelayPoint.id == relay_id))
    if relay is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Point relais introuvable",
        )

    now = _utc_now()
    new_status = (
        payload.status.value
        if isinstance(payload.status, RelayStatusUpdateIn.model_fields["status"].annotation)
        else str(payload.status)
    )
    relay.status = new_status
    if new_status == "actif":
        relay.approved_by = current_user.id
        relay.approved_at = now

    db.commit()
    return {"relay_id": str(relay.id), "status": relay.status}


@router.post("/incidents", status_code=status.HTTP_201_CREATED)
def open_incident(
    payload: IncidentCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Ouvre un incident (litige, fraude, non-conformite) qui bloque la purge liee."""
    now = _utc_now()
    incident = Incident(
        kind=payload.kind.value,
        claim_id=payload.claim_id,
        found_report_id=payload.found_report_id,
        reporter_id=current_user.id,
        status=IncidentStatus.OUVERT.value,
        resolution=payload.notes,
        opened_at=now,
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)
    return {"incident_id": str(incident.id), "status": incident.status}


@router.post("/incidents/{incident_id}/resolve")
def resolve_incident(
    incident_id: uuid.UUID,
    payload: IncidentResolveIn,
    current_user: User = Depends(
        require_roles(RoleCode.ADMIN_SUPPORT.value, RoleCode.ADMIN_FINANCE.value)
    ),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Cloture un incident ouvert."""
    incident = db.scalar(select(Incident).where(Incident.id == incident_id))
    if incident is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident introuvable",
        )

    now = _utc_now()
    incident.status = payload.status.value
    incident.resolution = payload.resolution.strip()
    incident.assigned_to = current_user.id
    if payload.status == IncidentStatus.CLOS:
        incident.closed_at = now

    db.commit()
    return {"incident_id": str(incident.id), "status": incident.status}


@router.post("/purge/run", response_model=PurgeRunOut)
def run_data_purge(
    _: User = Depends(require_roles(RoleCode.ADMIN_SUPPORT.value)),
    db: Session = Depends(get_db),
) -> PurgeRunOut:
    """Execute la purge des fichiers et l'anonymisation des fiches closes (14j par defaut)."""
    now = _utc_now()
    purge_days = settings.PURGE_AFTER_DAYS
    cutoff = now - timedelta(days=purge_days)

    purged_claim_proofs = 0
    for proof in db.scalars(
        select(ClaimProof).where(
            ClaimProof.file_key.is_not(None),
            ClaimProof.purge_at.is_not(None),
            ClaimProof.purge_at <= now,
        )
    ).all():
        open_inc = db.scalar(
            select(Incident.id).where(
                Incident.claim_id == proof.claim_id,
                Incident.status != IncidentStatus.CLOS.value,
            )
        )
        if open_inc is None:
            proof.file_key = None
            purged_claim_proofs += 1

    purged_payment_proofs = 0
    for p_proof in db.scalars(
        select(PaymentProof).where(
            PaymentProof.file_key.is_not(None),
            PaymentProof.purge_at.is_not(None),
            PaymentProof.purge_at <= now,
        )
    ).all():
        p_proof.file_key = None
        purged_payment_proofs += 1

    anonymized_reports = 0
    skipped_incidents = 0
    closed_reports = db.scalars(
        select(FoundReport).where(
            and_(
                FoundReport.closed_at.is_not(None),
                FoundReport.closed_at <= cutoff,
                FoundReport.first_name_norm != "anonymise",
            )
        )
    ).all()

    for report in closed_reports:
        open_inc = db.scalar(
            select(Incident.id).where(
                Incident.found_report_id == report.id,
                Incident.status != IncidentStatus.CLOS.value,
            )
        )
        if open_inc is not None:
            skipped_incidents += 1
            continue

        report.first_name_norm = "anonymise"
        report.last_name_norm = "anonymise"
        report.attributes = {}
        report.tiebreak_hashes = {}
        report.verrou_enc = None
        report.photo_key = None
        anonymized_reports += 1

    db.commit()

    return PurgeRunOut(
        default_purge_days=purge_days,
        purged_claim_proofs=purged_claim_proofs,
        purged_payment_proofs=purged_payment_proofs,
        anonymized_found_reports=anonymized_reports,
        skipped_open_incidents=skipped_incidents,
        executed_at=now,
    )

@router.get("/document-types", response_model=list[dict])
def list_admin_document_types(
    active: bool | None = Query(default=None),
    country_code: str | None = Query(default=None),
    _: User = Depends(
        require_roles(
            RoleCode.ADMIN_SUPPORT.value,
            RoleCode.ADMIN_FINANCE.value,
            RoleCode.ADMIN_VIEWER.value,
        )
    ),
    db: Session = Depends(get_db),
) -> list[dict]:
    """Liste tous les types de documents."""
    stmt = select(DocumentType)
    if active is not None:
        stmt = stmt.where(DocumentType.active == active)
    if country_code:
        stmt = stmt.where(DocumentType.country_code == country_code.strip().upper())
    items = db.scalars(stmt.order_by(DocumentType.code)).all()
    locked_ids = nin_document_type_ids(db)
    return [_document_type_out(dt, locked_ids, db) for dt in items]


@router.post("/document-types", status_code=status.HTTP_201_CREATED, response_model=dict)
def create_document_type(
    payload: DocumentTypeCreateIn,
    current_user: User = Depends(require_roles(RoleCode.ADMIN_SUPPORT.value)),
    db: Session = Depends(get_db),
) -> dict:
    """Cree un nouveau type de document."""
    code = payload.code.strip().upper()
    existing = db.scalar(select(DocumentType).where(DocumentType.code == code))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Le type de document '{code}' existe deja",
        )

    dt = DocumentType(
        code=code,
        label_fr=payload.label_fr.strip(),
        label_wo=payload.label_wo.strip() if payload.label_wo else None,
        active=payload.active,
        country_code=payload.country_code.strip().upper(),
    )
    db.add(dt)
    db.flush()
    try:
        if payload.has_identifier:
            set_document_identifier(
                db,
                dt.id,
                True,
                payload.identifier_label,
                payload.identifier_charset,
            )
        elif payload.requires_nin:
            set_document_nin_lock(db, dt.id, True)
    except ValueError as identifier_error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(identifier_error),
        ) from identifier_error
    db.add(
        AuditLog(
            actor_user_id=current_user.id,
            action="document_type_created",
            entity_type="document_type",
            entity_id=dt.id,
            diff={"code": dt.code, "label_fr": dt.label_fr, "active": dt.active},
            occurred_at=_utc_now(),
        )
    )
    db.commit()
    db.refresh(dt)
    return _document_type_out(dt, nin_document_type_ids(db), db)


@router.patch("/document-types/{doc_type_id}", response_model=dict)
def update_document_type(
    doc_type_id: uuid.UUID,
    payload: DocumentTypeUpdateIn,
    current_user: User = Depends(require_roles(RoleCode.ADMIN_SUPPORT.value)),
    db: Session = Depends(get_db),
) -> dict:
    """Met a jour un type de document existant."""
    dt = db.scalar(select(DocumentType).where(DocumentType.id == doc_type_id))
    if dt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Type de document introuvable",
        )

    updates = payload.model_dump(exclude_unset=True)
    if "code" in updates and updates["code"] is not None:
        new_code = updates["code"].strip().upper()
        conflict = db.scalar(
            select(DocumentType).where(
                DocumentType.code == new_code,
                DocumentType.id != dt.id,
            )
        )
        if conflict is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Le code '{new_code}' est deja utilise",
            )
        dt.code = new_code

    if "label_fr" in updates and updates["label_fr"] is not None:
        dt.label_fr = updates["label_fr"].strip()
    if "label_wo" in updates:
        dt.label_wo = updates["label_wo"].strip() if updates["label_wo"] else None
    if "active" in updates and updates["active"] is not None:
        dt.active = updates["active"]
    if "country_code" in updates and updates["country_code"] is not None:
        dt.country_code = updates["country_code"].strip().upper()
    try:
        if updates.get("has_identifier") is not None:
            set_document_identifier(
                db,
                dt.id,
                bool(updates["has_identifier"]),
                updates.get("identifier_label"),
                updates.get("identifier_charset"),
            )
        elif updates.get("requires_nin") is not None:
            set_document_nin_lock(db, dt.id, bool(updates["requires_nin"]))
    except ValueError as identifier_error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(identifier_error),
        ) from identifier_error

    db.add(
        AuditLog(
            actor_user_id=current_user.id,
            action="document_type_updated",
            entity_type="document_type",
            entity_id=dt.id,
            diff=updates,
            occurred_at=_utc_now(),
        )
    )
    db.commit()
    db.refresh(dt)
    return _document_type_out(dt, nin_document_type_ids(db), db)


@router.delete("/document-types/{doc_type_id}", response_model=dict)
def delete_document_type(
    doc_type_id: uuid.UUID,
    current_user: User = Depends(require_roles(RoleCode.ADMIN_SUPPORT.value)),
    db: Session = Depends(get_db),
) -> dict:
    """Desactive un type de document (ou le supprime s'il n'est reference nulle part)."""
    dt = db.scalar(select(DocumentType).where(DocumentType.id == doc_type_id))
    if dt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Type de document introuvable",
        )

    dt.active = False
    db.add(
        AuditLog(
            actor_user_id=current_user.id,
            action="document_type_deactivated",
            entity_type="document_type",
            entity_id=dt.id,
            diff={"active": False},
            occurred_at=_utc_now(),
        )
    )
    db.commit()
    return {"id": str(dt.id), "code": dt.code, "active": dt.active}