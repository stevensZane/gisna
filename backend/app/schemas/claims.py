from datetime import date, datetime
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import ClaimStatus, SearchResultType


class LostSearchIn(BaseModel):
    document_type_id: uuid.UUID
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    birth_date: str = Field(..., min_length=4, max_length=30)
    expiration_date: str | None = Field(default=None, min_length=4, max_length=30)
    document_suffix: str | None = Field(default=None, min_length=4, max_length=8)
    nin_last4: str | None = Field(default=None, min_length=4, max_length=4, pattern=r"^\d{4}$")
    zone_id: uuid.UUID | None = None
    lost_on: date | None = None
    attributes: dict = Field(default_factory=dict)


class MatchedDocumentSummary(BaseModel):
    found_report_id: uuid.UUID
    relay_id: uuid.UUID
    document_type_id: uuid.UUID
    status: str
    requires_nin: bool = False
    requires_suffix: bool = False


class LostSearchOut(BaseModel):
    search_id: uuid.UUID
    result: SearchResultType
    message: str
    match: MatchedDocumentSummary | None = None
    match_level: str = "none"


class ClaimCreateIn(BaseModel):
    lost_search_id: uuid.UUID
    found_report_id: uuid.UUID


class ClaimOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    claimant_id: uuid.UUID
    lost_search_id: uuid.UUID
    found_report_id: uuid.UUID
    status: ClaimStatus
    nin_attempts: int
    nin_locked_at: datetime | None = None
    risk_score: int
    pass_expires_at: datetime | None = None
    collected_at: datetime | None = None
    created_at: datetime


class NinVerifyIn(BaseModel):
    nin_last4: str | None = Field(default=None, min_length=4, max_length=8)
    document_suffix: str | None = Field(default=None, min_length=4, max_length=8)


class ClaimStatusOut(BaseModel):
    claim_id: uuid.UUID
    claim_status: str
    payment_status: str | None = None
    proofs_status: str
    deposit_secured: bool
    pass_available: bool
    pass_expires_at: datetime | None = None


class ClaimProofCreateIn(BaseModel):
    type: str
    file_key: str


class ClaimProofOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    claim_id: uuid.UUID
    type: str
    file_key: str | None = None
    status: str


class ClaimPassOut(BaseModel):
    claim_id: uuid.UUID
    relay_id: uuid.UUID
    pass_code: str
    qr_payload: str
    expires_at: datetime
    status: str