from datetime import datetime
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import FaceCheckStatus, RelayStatus


class RelayCreateIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    zone_id: uuid.UUID
    address: str = Field(..., min_length=3, max_length=255)
    landmark: str | None = Field(default=None, max_length=255)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    hours: dict | None = None


class RelayAgreementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    version: str
    file_key: str
    signed_at: datetime
    expires_at: datetime | None = None


class RelayOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    zone_id: uuid.UUID
    address: str
    landmark: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    hours: dict | None = None
    status: RelayStatus
    manager_user_id: uuid.UUID
    approved_at: datetime | None = None
    created_at: datetime
    agreements: list[RelayAgreementOut] = Field(default_factory=list)


class HandoverCompleteIn(BaseModel):
    claim_id: uuid.UUID
    pass_code: str = Field(..., min_length=4, max_length=64)
    face_check: FaceCheckStatus
    proof_photo_key: str | None = Field(default=None, max_length=500)
    notes: str | None = Field(default=None, max_length=500)


class HandoverOut(BaseModel):
    handover_id: uuid.UUID
    claim_id: uuid.UUID
    found_report_id: uuid.UUID
    face_check: FaceCheckStatus
    handed_at: datetime
    split_xof: dict[str, int]
    reward_type: str
    points_awarded: int