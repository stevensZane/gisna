# backend/app/schemas/payments.py
from datetime import datetime
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import PaymentProvider, PaymentPurpose, PaymentStatus


class PaymentSubmitIn(BaseModel):
    claim_id: uuid.UUID
    amount_xof: int = Field(..., gt=0)
    provider: PaymentProvider
    reference: str = Field(..., min_length=3, max_length=120)
    proof_key: str | None = Field(default=None, max_length=500)
    idempotency_key: str | None = Field(default=None, max_length=120)


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    claim_id: uuid.UUID | None = None
    payer_id: uuid.UUID
    amount_xof: int
    provider: PaymentProvider
    reference: str
    purpose: PaymentPurpose
    status: PaymentStatus
    submitted_at: datetime
    verified_at: datetime | None = None
    reject_reason: str | None = None


class PaymentDecisionIn(BaseModel):
    approved: bool
    reject_reason: str | None = Field(default=None, max_length=300)


class RefundRequestIn(BaseModel):
    payment_id: uuid.UUID
    reason: str = Field(..., min_length=3, max_length=300)
    fee_borne_xof: int = Field(default=0, ge=0)


class WalletSummaryOut(BaseModel):
    owner_type: str
    owner_id: uuid.UUID | None = None
    currency: str = "XOF"
    balance_xof: int
    points_balance: int = 0