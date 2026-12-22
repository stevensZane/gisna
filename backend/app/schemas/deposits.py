# backend/app/schemas/deposits.py
from datetime import datetime
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import EnvelopeStatus, FoundReportStatus, RewardChoice


class DepositCreateIn(BaseModel):
    relay_id: uuid.UUID
    document_type_id: uuid.UUID
    zone_found_id: uuid.UUID | None = None
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    birth_date: str = Field(..., min_length=4, max_length=30)
    nin_last4: str | None = Field(default=None, min_length=4, max_length=4, pattern=r"^\d{4}$")
    document_suffix: str | None = Field(default=None, min_length=4, max_length=8)
    attributes: dict = Field(default_factory=dict)
    photo_key: str | None = Field(default=None, max_length=500)
    reward_choice: RewardChoice = RewardChoice.PRIME


class DepositOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    finder_id: uuid.UUID
    relay_id: uuid.UUID
    document_type_id: uuid.UUID
    zone_found_id: uuid.UUID | None = None
    first_name_norm: str
    last_name_norm: str
    photo_key: str | None = None
    deposit_code: str
    reward_choice: str | None = None
    status: FoundReportStatus
    deposited_at: datetime | None = None
    secured_at: datetime | None = None
    created_at: datetime


class EnvelopeSecureIn(BaseModel):
    deposit_code: str = Field(..., min_length=3, max_length=64)
    envelope_number: str = Field(..., min_length=2, max_length=64)
    seal_photo_key: str | None = Field(default=None, max_length=500)


class EnvelopeSecureOut(BaseModel):
    envelope_id: uuid.UUID
    envelope_number: str
    envelope_status: EnvelopeStatus
    found_report_id: uuid.UUID
    found_report_status: FoundReportStatus
    secured_at: datetime

class DepositLookupIn(BaseModel):
    deposit_code: str | None = None
    envelope_number: str | None = None

class DepositReceiveIn(BaseModel):
    envelope_number: str
    seal_photo_key: str | None = None

class MyPiecesOut(BaseModel):
    found_reports: list[DepositOut]
    claims: list[dict]