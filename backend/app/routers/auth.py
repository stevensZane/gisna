from datetime import datetime, timedelta, timezone
import secrets
import unicodedata
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.database import get_db
from app.core.security import create_access_token, hash_secret, verify_secret
from app.models.enums import OtpChannel, RoleCode, ScopeType, UserStatus
from app.models.models import Device, OtpChallenge, Role, Session as UserSession, User, UserRole
from app.schemas.auth import (
    OtpRequestIn,
    OtpRequestOut,
    OtpVerifyIn,
    RefreshTokenIn,
    TokenPairOut,
    UserMeOut,
)
from deps import get_current_user, get_user_role_codes

router = APIRouter()

OTP_TTL_MINUTES = 5
REFRESH_TTL_DAYS = 14
MAX_OTP_ATTEMPTS = 5


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_name(first_name: str, last_name: str) -> str:
    raw = f"{first_name} {last_name}".strip().lower()
    no_accents = "".join(
        ch for ch in unicodedata.normalize("NFD", raw) if unicodedata.category(ch) != "Mn"
    )
    tokens = sorted(part for part in no_accents.split() if part)
    return " ".join(tokens)


def _ensure_citizen_role(db: Session, user: User) -> None:
    citizen_role = db.scalar(select(Role).where(Role.code == RoleCode.CITIZEN.value))
    if citizen_role is None:
        citizen_role = Role(code=RoleCode.CITIZEN.value, label="Citoyen")
        db.add(citizen_role)
        db.flush()

    existing_link = db.scalar(
        select(UserRole).where(
            UserRole.user_id == user.id,
            UserRole.role_id == citizen_role.id,
            UserRole.scope_type == ScopeType.GLOBAL.value,
            UserRole.scope_id.is_(None),
        )
    )
    if existing_link is None:
        db.add(
            UserRole(
                user_id=user.id,
                role_id=citizen_role.id,
                scope_type=ScopeType.GLOBAL.value,
                scope_id=None,
            )
        )


def _upsert_device(
    db: Session,
    user: User,
    fingerprint: str | None,
    platform: str | None,
    now: datetime,
) -> Device | None:
    if not fingerprint:
        return None

    device = db.scalar(
        select(Device).where(
            Device.user_id == user.id,
            Device.fingerprint_hash == fingerprint,
        )
    )
    if device is None:
        device = Device(
            user_id=user.id,
            fingerprint_hash=fingerprint,
            platform=platform,
            last_seen_at=now,
        )
        db.add(device)
        db.flush()
    else:
        if device.blocked:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Appareil bloque",
            )
        if platform:
            device.platform = platform
        device.last_seen_at = now

    return device


def _issue_session_tokens(
    db: Session,
    user: User,
    device: Device | None,
    now: datetime,
) -> TokenPairOut:
    role_codes = sorted(get_user_role_codes(user))
    refresh_plain = secrets.token_urlsafe(32)
    session_obj = UserSession(
        user_id=user.id,
        device_id=device.id if device else None,
        refresh_hash=hash_secret(refresh_plain),
        expires_at=now + timedelta(days=REFRESH_TTL_DAYS),
        created_at=now,
    )
    db.add(session_obj)
    db.flush()

    access_token = create_access_token(
        subject=str(user.id),
        roles=role_codes,
    )
    return TokenPairOut(
        access_token=access_token,
        refresh_token=refresh_plain,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
    )


@router.post("/otp/request", response_model=OtpRequestOut, status_code=status.HTTP_201_CREATED)
def request_otp(
    payload: OtpRequestIn,
    request: Request,
    db: Session = Depends(get_db),
) -> OtpRequestOut:
    """Cree un defi OTP et prepare l'envoi par SMS ou WhatsApp."""
    now = _utc_now()
    otp_code = f"{secrets.randbelow(900000) + 100000:06d}"
    expires_at = now + timedelta(minutes=OTP_TTL_MINUTES)

    client_ip = request.client.host if request.client else None
    challenge = OtpChallenge(
        phone_e164=payload.phone_e164,
        code_hash=hash_secret(otp_code),
        channel=payload.channel.value if isinstance(payload.channel, OtpChannel) else payload.channel,
        expires_at=expires_at,
        attempts=0,
        ip=client_ip,
        created_at=now,
    )
    db.add(challenge)
    db.commit()
    db.refresh(challenge)

    # Branche ici l'appel asynchrone/externe vers ton fournisseur SMS ou WhatsApp Business.
    return OtpRequestOut(
        challenge_id=challenge.id,
        phone_e164=challenge.phone_e164,
        channel=OtpChannel(challenge.channel),
        expires_at=challenge.expires_at,
        message="Code OTP genere; aucun fournisseur SMS/WhatsApp n'est configure.",
        dev_code=otp_code if settings.ENV == "dev" else None,
    )


@router.post("/otp/verify", response_model=TokenPairOut)
def verify_otp(
    payload: OtpVerifyIn,
    db: Session = Depends(get_db),
) -> TokenPairOut:
    """Verifie le code OTP, active le compte citoyen et emet les jetons."""
    now = _utc_now()
    challenge = db.scalar(
        select(OtpChallenge).where(
            OtpChallenge.id == payload.challenge_id,
            OtpChallenge.phone_e164 == payload.phone_e164,
        )
    )
    if challenge is None or challenge.consumed_at is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Defi OTP invalide ou deja utilise",
        )

    if challenge.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Code OTP expire",
        )

    if challenge.attempts >= MAX_OTP_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Nombre maximal de tentatives OTP atteint",
        )

    challenge.attempts += 1
    if not verify_secret(payload.code, challenge.code_hash):
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Code OTP incorrect",
        )

    challenge.consumed_at = now

    user = db.scalar(
        select(User)
        .options(selectinload(User.user_roles).selectinload(UserRole.role))
        .where(User.phone_e164 == payload.phone_e164)
    )

    if user is None:
        first_name = (payload.first_name or "Citoyen").strip()
        last_name = (payload.last_name or "").strip()
        user = User(
            phone_e164=payload.phone_e164,
            first_name=first_name,
            last_name=last_name,
            name_norm=_normalize_name(first_name, last_name),
            locale=payload.locale.value,
            status=UserStatus.ACTIVE.value,
            phone_verified_at=now,
        )
        db.add(user)
        db.flush()
    else:
        if user.status != UserStatus.ACTIVE.value or user.deleted_at is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Compte inactif ou suspendu",
            )
        if payload.first_name:
            user.first_name = payload.first_name.strip()
        if payload.last_name:
            user.last_name = payload.last_name.strip()
        if payload.first_name or payload.last_name:
            user.name_norm = _normalize_name(user.first_name, user.last_name)
        user.locale = payload.locale.value
        if user.phone_verified_at is None:
            user.phone_verified_at = now

    _ensure_citizen_role(db, user)
    device = _upsert_device(
        db=db,
        user=user,
        fingerprint=payload.device_fingerprint,
        platform=payload.platform,
        now=now,
    )

    db.refresh(user, attribute_names=["user_roles"])
    for ur in user.user_roles:
        _ = ur.role

    tokens = _issue_session_tokens(db=db, user=user, device=device, now=now)
    db.commit()
    return tokens


@router.post("/refresh", response_model=TokenPairOut)
def refresh_session(
    payload: RefreshTokenIn,
    db: Session = Depends(get_db),
) -> TokenPairOut:
    """Renouvelle le jeton d'acces a partir d'une session active."""
    now = _utc_now()
    active_sessions = db.scalars(
        select(UserSession).where(
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > now,
        )
    ).all()

    matched_session: UserSession | None = None
    for sess in active_sessions:
        if verify_secret(payload.refresh_token, sess.refresh_hash):
            matched_session = sess
            break

    if matched_session is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalide ou expiree",
        )

    user = db.scalar(
        select(User)
        .options(selectinload(User.user_roles).selectinload(UserRole.role))
        .where(User.id == matched_session.user_id)
    )
    if user is None or user.status != UserStatus.ACTIVE.value or user.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Utilisateur invalide",
        )

    matched_session.revoked_at = now
    tokens = _issue_session_tokens(
        db=db,
        user=user,
        device=matched_session.device,
        now=now,
    )
    db.commit()
    return tokens


@router.get("/me", response_model=UserMeOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserMeOut:
    """Retourne le profil et les roles de l'utilisateur connecte."""
    return UserMeOut(
        id=current_user.id,
        phone_e164=current_user.phone_e164,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        locale=current_user.locale,
        status=current_user.status,
        country_code=current_user.country_code,
        phone_verified_at=current_user.phone_verified_at,
        roles=sorted(get_user_role_codes(current_user)),
    )