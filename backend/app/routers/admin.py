from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from geoalchemy2 import Geometry
from sqlalchemy import and_, cast, func, select
from sqlalchemy.orm import Session

import uuid

from app.core.config import settings
from app.core.database import get_db
from app.models.enums import IncidentStatus, RoleCode, ScopeType
from app.models.models import (
    ClaimProof,
    FoundReport,
    Incident,
    PaymentProof,
    RelayPoint,
    Role,
    User,
    UserRole,
)
from app.schemas.relays import RelayOut
from app.schemas.admin import (
    AssignRoleIn,
    IncidentCreateIn,
    IncidentResolveIn,
    PurgeRunOut,
    RelayStatusUpdateIn,
)
from deps import get_current_user, require_roles

router = APIRouter()


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


@router.get("/relays", response_model=list[RelayOut])
def list_relays_for_admin(
    _: User = Depends(require_roles(RoleCode.ADMIN_SUPPORT.value, RoleCode.ADMIN_FINANCE.value)),
    db: Session = Depends(get_db),
) -> list[RelayOut]:
    longitude = func.ST_X(cast(RelayPoint.geom, Geometry(srid=4326))).label("longitude")
    latitude = func.ST_Y(cast(RelayPoint.geom, Geometry(srid=4326))).label("latitude")
    rows = db.execute(select(RelayPoint, longitude, latitude).order_by(RelayPoint.created_at.desc())).all()
    return [
        RelayOut.model_validate(relay).model_copy(
            update={"longitude": float(lon), "latitude": float(lat)}
        )
        for relay, lon, lat in rows
    ]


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