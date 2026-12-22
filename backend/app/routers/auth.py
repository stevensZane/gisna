from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import logging
import os
import secrets
import unicodedata

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.database import get_db
from app.core.security import create_access_token, hash_secret, verify_secret
from app.models.enums import LocaleCode, OtpChannel, RoleCode, ScopeType, UserStatus
from app.models.models import (
    Device,
    LoginAttempt,
    OtpChallenge,
    Role,
    Session as UserSession,
    User,
    UserRole,
)
from app.schemas.auth import (
    LogoutIn,
    OtpPurpose,
    OtpRequestIn,
    OtpRequestOut,
    OtpVerifyIn,
    PasswordLoginIn,
    RefreshTokenIn,
    RegisterIn,
    RegisterOut,
    TokenPairOut,
    UserMeOut,
    UserMeUpdateIn,
)
from deps import get_current_user, get_user_role_codes

router = APIRouter()
logger = logging.getLogger(__name__)

OTP_TTL_MINUTES = 5
REFRESH_TTL_DAYS = 14
MAX_OTP_ATTEMPTS = 5
MAX_FAILED_LOGIN_ATTEMPTS = 5
LOGIN_LOCK_MINUTES = 15


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _should_log_otp_to_terminal() -> bool:
    """Affiche l'OTP dans le terminal uniquement hors production explicite."""
    env = os.getenv("ENVIRONMENT", os.getenv("APP_ENV", "dev")).strip().lower()
    if env in {"prod", "production"}:
        return False
    return bool(getattr(settings, "DEBUG", True))


def _normalize_name(first_name: str, last_name: str) -> str:
    raw = f"{first_name} {last_name}".strip().lower()
    no_accents = "".join(
        ch for ch in unicodedata.normalize("NFD", raw) if unicodedata.category(ch) != "Mn"
    )
    tokens = sorted(part for part in no_accents.split() if part)
    return " ".join(tokens)


def _phone_hmac(phone_e164: str) -> str:
    pepper = getattr(settings, "SECRET_KEY", os.getenv("SECRET_KEY", "gisna-dev-pepper"))
    key = pepper.encode("utf-8") if isinstance(pepper, str) else bytes(pepper)
    return hmac.new(key, phone_e164.strip().encode("utf-8"), hashlib.sha256).hexdigest()


def _record_login_attempt(
    db: Session,
    phone_e164: str,
    client_ip: str | None,
    succeeded: bool,
    reason: str | None,
    now: datetime,
) -> None:
    db.add(
        LoginAttempt(
            phone_hmac=_phone_hmac(phone_e164),
            ip=client_ip,
            succeeded=succeeded,
            reason=reason,
            created_at=now,
        )
    )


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


def _build_user_me_out(user: User) -> UserMeOut:
    return UserMeOut(
        id=user.id,
        phone_e164=user.phone_e164,
        first_name=user.first_name,
        last_name=user.last_name,
        locale=user.locale,
        status=user.status,
        country_code=user.country_code,
        phone_verified_at=user.phone_verified_at,
        has_password=bool(user.password_hash),
        roles=sorted(get_user_role_codes(user)),
    )


def _create_otp_challenge(
    db: Session,
    phone_e164: str,
    purpose: OtpPurpose,
    channel: OtpChannel | str,
    client_ip: str | None,
    now: datetime,
) -> OtpChallenge:
    otp_code = f"{secrets.randbelow(900000) + 100000:06d}"
    expires_at = now + timedelta(minutes=OTP_TTL_MINUTES)
    channel_value = channel.value if isinstance(channel, OtpChannel) else channel
    purpose_value = purpose.value if isinstance(purpose, OtpPurpose) else purpose

    challenge = OtpChallenge(
        phone_e164=phone_e164,
        purpose=purpose_value,
        code_hash=hash_secret(otp_code),
        channel=channel_value,
        expires_at=expires_at,
        attempts=0,
        ip=client_ip,
        created_at=now,
    )
    db.add(challenge)
    db.flush()

    if _should_log_otp_to_terminal():
        print(
            f"[GISNA OTP DEV] phone={challenge.phone_e164} purpose={purpose_value} "
            f"channel={channel_value} challenge_id={challenge.id} code={otp_code}",
            flush=True,
        )
        logger.info(
            "OTP generated in dev mode: phone=%s purpose=%s channel=%s challenge_id=%s code=%s",
            challenge.phone_e164,
            purpose_value,
            channel_value,
            challenge.id,
            otp_code,
        )

    return challenge


@router.post("/register", response_model=RegisterOut, status_code=status.HTTP_201_CREATED)
def register_user(
    payload: RegisterIn,
    request: Request,
    db: Session = Depends(get_db),
) -> RegisterOut:
    """Inscrit un nouvel utilisateur (prenom, nom, telephone) et emet un defi OTP."""
    now = _utc_now()
    phone = payload.phone_e164.strip()
    first_name = payload.first_name.strip()
    last_name = payload.last_name.strip()

    if not first_name or not last_name:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Le prenom et le nom sont obligatoires",
        )

    existing = db.scalar(select(User).where(User.phone_e164 == phone))
    if existing is not None:
        if existing.status != UserStatus.ACTIVE.value or existing.deleted_at is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Compte inactif ou suspendu",
            )
        if existing.phone_verified_at is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Un compte existe deja avec ce numero",
            )

        # Reprise propre d'un compte non verifie (abandon OTP precedent)
        existing.first_name = first_name
        existing.last_name = last_name
        existing.name_norm = _normalize_name(first_name, last_name)
        existing.locale = payload.locale.value
        if payload.password:
            existing.password_hash = hash_secret(payload.password)
            existing.password_updated_at = now
            existing.failed_login_attempts = 0
            existing.locked_until = None
        user = existing
    else:
        password_hash = hash_secret(payload.password) if payload.password else None
        user = User(
            phone_e164=phone,
            password_hash=password_hash,
            password_updated_at=now if password_hash else None,
            first_name=first_name,
            last_name=last_name,
            name_norm=_normalize_name(first_name, last_name),
            locale=payload.locale.value,
            status=UserStatus.ACTIVE.value,
            phone_verified_at=None,
        )
        db.add(user)
        db.flush()

    _ensure_citizen_role(db, user)
    _upsert_device(
        db=db,
        user=user,
        fingerprint=payload.device_fingerprint,
        platform=payload.platform,
        now=now,
    )

    client_ip = request.client.host if request.client else None
    challenge = _create_otp_challenge(
        db=db,
        phone_e164=phone,
        purpose=OtpPurpose.REGISTRATION,
        channel=payload.channel,
        client_ip=client_ip,
        now=now,
    )
    db.commit()
    db.refresh(challenge)

    return RegisterOut(
        user_id=user.id,
        challenge_id=challenge.id,
        phone_e164=phone,
        purpose=OtpPurpose.REGISTRATION,
        channel=OtpChannel(challenge.channel),
        expires_at=challenge.expires_at,
        message="Compte cree, code OTP genere",
    )


@router.post("/password/login", response_model=TokenPairOut)
def login_with_password(
    payload: PasswordLoginIn,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenPairOut:
    """Authentifie un utilisateur par telephone et mot de passe."""
    now = _utc_now()
    client_ip = request.client.host if request.client else None
    phone = payload.phone_e164.strip()

    user = db.scalar(
        select(User)
        .options(selectinload(User.user_roles).selectinload(UserRole.role))
        .where(User.phone_e164 == phone)
    )

    if user is None:
        _record_login_attempt(db, phone, client_ip, False, "user_not_found", now)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiants invalides",
        )

    if user.status != UserStatus.ACTIVE.value or user.deleted_at is not None:
        _record_login_attempt(db, phone, client_ip, False, "account_inactive", now)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Compte inactif ou suspendu",
        )

    if user.phone_verified_at is None:
        _record_login_attempt(db, phone, client_ip, False, "phone_not_verified", now)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Numero de telephone non verifie par OTP",
        )

    if user.locked_until is not None and user.locked_until > now:
        _record_login_attempt(db, phone, client_ip, False, "account_locked", now)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail="Compte temporairement verrouille apres plusieurs echecs",
        )

    if not user.password_hash or not verify_secret(payload.password, user.password_hash):
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= MAX_FAILED_LOGIN_ATTEMPTS:
            user.locked_until = now + timedelta(minutes=LOGIN_LOCK_MINUTES)
            reason = "password_mismatch_locked"
        else:
            reason = "password_mismatch"
        _record_login_attempt(db, phone, client_ip, False, reason, now)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiants invalides",
        )

    user.failed_login_attempts = 0
    user.locked_until = None
    _record_login_attempt(db, phone, client_ip, True, "password_ok", now)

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


@router.post("/otp/request", response_model=OtpRequestOut, status_code=status.HTTP_201_CREATED)
def request_otp(
    payload: OtpRequestIn,
    request: Request,
    db: Session = Depends(get_db),
) -> OtpRequestOut:
    """Cree un defi OTP et prepare l'envoi par SMS ou WhatsApp."""
    now = _utc_now()
    phone = payload.phone_e164.strip()
    client_ip = request.client.host if request.client else None

    challenge = _create_otp_challenge(
        db=db,
        phone_e164=phone,
        purpose=payload.purpose,
        channel=payload.channel,
        client_ip=client_ip,
        now=now,
    )
    db.commit()
    db.refresh(challenge)

    return OtpRequestOut(
        challenge_id=challenge.id,
        phone_e164=challenge.phone_e164,
        purpose=OtpPurpose(challenge.purpose),
        channel=OtpChannel(challenge.channel),
        expires_at=challenge.expires_at,
        message="Code OTP genere",
    )


@router.post("/otp/verify", response_model=TokenPairOut)
def verify_otp(
    payload: OtpVerifyIn,
    db: Session = Depends(get_db),
) -> TokenPairOut:
    """Verifie le code OTP, active/met a jour le compte et emet les jetons."""
    now = _utc_now()
    phone = payload.phone_e164.strip()

    challenge = db.scalar(
        select(OtpChallenge).where(
            OtpChallenge.id == payload.challenge_id,
            OtpChallenge.phone_e164 == phone,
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
        .where(User.phone_e164 == phone)
    )

    if user is None:
        first_name = (payload.first_name or "Citoyen").strip()
        last_name = (payload.last_name or "").strip()
        password_hash = hash_secret(payload.password) if payload.password else None
        user = User(
            phone_e164=phone,
            password_hash=password_hash,
            password_updated_at=now if password_hash else None,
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
        if payload.password:
            user.password_hash = hash_secret(payload.password)
            user.password_updated_at = now
            user.failed_login_attempts = 0
            user.locked_until = None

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


@router.post("/logout", status_code=status.HTTP_200_OK)
def logout_session(
    payload: LogoutIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Revoque la session associee au jeton de rafraichissement de l'utilisateur."""
    now = _utc_now()
    sessions = db.scalars(
        select(UserSession).where(
            UserSession.user_id == current_user.id,
            UserSession.revoked_at.is_(None),
        )
    ).all()

    revoked_count = 0
    for sess in sessions:
        if verify_secret(payload.refresh_token, sess.refresh_hash):
            sess.revoked_at = now
            revoked_count += 1

    if revoked_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session introuvable ou deja fermee",
        )

    db.commit()
    return {"status": "logged_out", "revoked_at": now.isoformat()}


@router.get("/me", response_model=UserMeOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserMeOut:
    """Retourne le profil et les roles de l'utilisateur connecte."""
    return _build_user_me_out(current_user)


@router.patch("/me", response_model=UserMeOut)
def update_me(
    payload: UserMeUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserMeOut:
    """Met a jour les informations de profil autorisees de l'utilisateur connecte."""
    name_changed = False
    if payload.first_name is not None:
        cleaned_first = payload.first_name.strip()
        if not cleaned_first:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Le prenom ne peut pas etre vide",
            )
        current_user.first_name = cleaned_first
        name_changed = True

    if payload.last_name is not None:
        current_user.last_name = payload.last_name.strip()
        name_changed = True

    if name_changed:
        current_user.name_norm = _normalize_name(
            current_user.first_name, current_user.last_name
        )

    if payload.locale is not None:
        current_user.locale = (
            payload.locale.value if isinstance(payload.locale, LocaleCode) else payload.locale
        )

    db.commit()
    db.refresh(current_user)
    return _build_user_me_out(current_user)