from datetime import datetime
from enum import Enum
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import LocaleCode, OtpChannel


class OtpPurpose(str, Enum):
    REGISTRATION = "registration"
    PASSWORD_RESET = "password_reset"


class OtpRequestIn(BaseModel):
    phone_e164: str = Field(..., min_length=8, max_length=20, examples=["+221770000000"])
    purpose: OtpPurpose = OtpPurpose.REGISTRATION
    channel: OtpChannel = OtpChannel.WHATSAPP
    locale: LocaleCode = LocaleCode.FR
    device_fingerprint: str | None = Field(default=None, max_length=255)
    platform: str | None = Field(default=None, max_length=50)


class OtpRequestOut(BaseModel):
    challenge_id: uuid.UUID
    phone_e164: str
    purpose: OtpPurpose
    channel: OtpChannel
    expires_at: datetime
    message: str


class OtpVerifyIn(BaseModel):
    challenge_id: uuid.UUID
    phone_e164: str = Field(..., min_length=8, max_length=20)
    code: str = Field(..., min_length=4, max_length=8)
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    password: str | None = Field(default=None, min_length=8, max_length=128)
    locale: LocaleCode = LocaleCode.FR
    device_fingerprint: str | None = Field(default=None, max_length=255)
    platform: str | None = Field(default=None, max_length=50)


class PasswordLoginIn(BaseModel):
    phone_e164: str = Field(..., min_length=8, max_length=20, examples=["+221770000000"])
    password: str = Field(..., min_length=1, max_length=128)
    platform: str | None = Field(default=None, max_length=50)
    device_fingerprint: str | None = Field(default=None, max_length=255)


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
    has_password: bool = False
    roles: list[str]


class LogoutIn(BaseModel):
    refresh_token: str


class UserMeUpdateIn(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    locale: LocaleCode | None = None

class RegisterIn(BaseModel):
    phone_e164: str = Field(..., min_length=8, max_length=20, examples=["+221770000000"])
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    password: str | None = Field(default=None, min_length=8, max_length=128)
    locale: LocaleCode = LocaleCode.FR
    channel: OtpChannel = OtpChannel.WHATSAPP
    device_fingerprint: str | None = Field(default=None, max_length=255)
    platform: str | None = Field(default=None, max_length=50)


class RegisterOut(BaseModel):
    user_id: uuid.UUID
    challenge_id: uuid.UUID
    phone_e164: str
    purpose: OtpPurpose
    channel: OtpChannel
    expires_at: datetime
    message: str