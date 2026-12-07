# backend/app/schemas/auth.py
from datetime import datetime
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import LocaleCode, OtpChannel


class OtpRequestIn(BaseModel):
    phone_e164: str = Field(..., min_length=8, max_length=20, examples=["+221770000000"])
    channel: OtpChannel = OtpChannel.WHATSAPP
    locale: LocaleCode = LocaleCode.FR
    device_fingerprint: str | None = Field(default=None, max_length=255)
    platform: str | None = Field(default=None, max_length=50)


class OtpRequestOut(BaseModel):
    challenge_id: uuid.UUID
    phone_e164: str
    channel: OtpChannel
    expires_at: datetime
    message: str


class OtpVerifyIn(BaseModel):
    challenge_id: uuid.UUID
    phone_e164: str = Field(..., min_length=8, max_length=20)
    code: str = Field(..., min_length=4, max_length=8)
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    locale: LocaleCode = LocaleCode.FR
    device_fingerprint: str | None = Field(default=None, max_length=255)
    platform: str | None = Field(default=None, max_length=50)


class TokenPairOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in_minutes: int


class RefreshTokenIn(BaseModel):
    refresh_token: str = Field(..., min_length=10)


class UserRoleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    role_code: str
    scope_type: str
    scope_id: uuid.UUID | None = None


class UserMeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    phone_e164: str
    first_name: str
    last_name: str
    locale: str
    status: str
    country_code: str
    phone_verified_at: datetime | None = None
    roles: list[str]

class LogoutIn(BaseModel):
    refresh_token: str

class UserMeUpdateIn(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    locale: LocaleCode | None = None