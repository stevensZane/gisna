# backend/app/schemas/admin.py
from datetime import datetime
import uuid

from pydantic import BaseModel, Field

from app.models.enums import IncidentKind, IncidentStatus, RelayStatus, RoleCode


class AssignRoleIn(BaseModel):
    user_id: uuid.UUID
    role_code: RoleCode
    scope_type: str = Field(default="global", pattern=r"^(global|relay)$")
    scope_id: uuid.UUID | None = None


class RelayStatusUpdateIn(BaseModel):
    status: RelayStatus


class IncidentCreateIn(BaseModel):
    kind: IncidentKind
    claim_id: uuid.UUID | None = None
    found_report_id: uuid.UUID | None = None
    notes: str | None = Field(default=None, max_length=500)


class IncidentResolveIn(BaseModel):
    status: IncidentStatus = IncidentStatus.CLOS
    resolution: str = Field(..., min_length=2, max_length=500)


class PurgeRunOut(BaseModel):
    default_purge_days: int
    purged_claim_proofs: int
    purged_payment_proofs: int
    anonymized_found_reports: int
    skipped_open_incidents: int
    executed_at: datetime