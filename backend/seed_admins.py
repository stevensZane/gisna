"""Seed dedie a la creation de 5 comptes administrateurs GISNA (idempotent).

Execution :
    python3 seed_admins.py

Variables d'environnement optionnelles :
    ADMIN_DEFAULT_PASSWORD (defaut dev : "AdminGisna2026!")
"""

from datetime import datetime, timezone
import os
import unicodedata

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import hash_secret
from app.models.enums import LocaleCode, RoleCode, ScopeType, UserStatus
from app.models.models import Role, User, UserRole


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_name(first_name: str, last_name: str) -> str:
    raw = f"{first_name} {last_name}".strip().lower()
    no_accents = "".join(
        ch for ch in unicodedata.normalize("NFD", raw) if unicodedata.category(ch) != "Mn"
    )
    tokens = sorted(part for part in no_accents.split() if part)
    return " ".join(tokens)


def _get_or_create_role(db: Session, code: str, label: str) -> Role:
    role = db.scalar(select(Role).where(Role.code == code))
    if role is None:
        role = Role(code=code, label=label)
        db.add(role)
        db.flush()
    return role


def _ensure_user_role(db: Session, user: User, role: Role, now: datetime) -> None:
    link = db.scalar(
        select(UserRole).where(
            UserRole.user_id == user.id,
            UserRole.role_id == role.id,
            UserRole.scope_type == ScopeType.GLOBAL.value,
            UserRole.scope_id.is_(None),
        )
    )
    if link is None:
        db.add(
            UserRole(
                user_id=user.id,
                role_id=role.id,
                scope_type=ScopeType.GLOBAL.value,
                scope_id=None,
                granted_at=now,
            )
        )


def _upsert_admin(
    db: Session,
    *,
    phone_e164: str,
    first_name: str,
    last_name: str,
    password: str,
    role_codes: list[tuple[str, str]],
    now: datetime,
) -> User:
    phone = phone_e164.strip()
    user = db.scalar(select(User).where(User.phone_e164 == phone))

    if user is None:
        user = User(
            phone_e164=phone,
            password_hash=hash_secret(password),
            password_updated_at=now,
            failed_login_attempts=0,
            locked_until=None,
            first_name=first_name,
            last_name=last_name,
            name_norm=_normalize_name(first_name, last_name),
            locale=LocaleCode.FR.value,
            status=UserStatus.ACTIVE.value,
            country_code="SN",
            phone_verified_at=now,
        )
        db.add(user)
        db.flush()
    else:
        user.first_name = first_name
        user.last_name = last_name
        user.name_norm = _normalize_name(first_name, last_name)
        user.status = UserStatus.ACTIVE.value
        user.deleted_at = None
        user.failed_login_attempts = 0
        user.locked_until = None
        if user.phone_verified_at is None:
            user.phone_verified_at = now
        if not user.password_hash:
            user.password_hash = hash_secret(password)
            user.password_updated_at = now

    for code, label in role_codes:
        role = _get_or_create_role(db, code, label)
        _ensure_user_role(db, user, role, now)

    return user


def main() -> None:
    default_password = os.getenv("ADMIN_DEFAULT_PASSWORD", "AdminGisna2026!")
    now = _utc_now()

    admins_spec = [
        {
            "phone_e164": "+221770000101",
            "first_name": "Awa",
            "last_name": "Ndiaye",
            "roles": [
                (RoleCode.ADMIN_SUPPORT.value, "Admin Support"),
            ],
        },
        {
            "phone_e164": "+221770000102",
            "first_name": "Moussa",
            "last_name": "Diallo",
            "roles": [
                (RoleCode.ADMIN_SUPPORT.value, "Admin Support"),
            ],
        },
        {
            "phone_e164": "+221770000103",
            "first_name": "Fatou",
            "last_name": "Sarr",
            "roles": [
                (RoleCode.ADMIN_FINANCE.value, "Admin Finance"),
            ],
        },
        {
            "phone_e164": "+221770000104",
            "first_name": "Ibrahima",
            "last_name": "Fall",
            "roles": [
                (RoleCode.ADMIN_VIEWER.value, "Admin Viewer"),
            ],
        },
        {
            "phone_e164": "+221770000105",
            "first_name": "Aminata",
            "last_name": "Sow",
            "roles": [
                (RoleCode.ADMIN_SUPPORT.value, "Admin Support"),
                (RoleCode.ADMIN_FINANCE.value, "Admin Finance"),
            ],
        },
    ]

    with SessionLocal() as db:
        citizen_role = _get_or_create_role(db, RoleCode.CITIZEN.value, "Citoyen")
        for spec in admins_spec:
            user = _upsert_admin(
                db,
                phone_e164=spec["phone_e164"],
                first_name=spec["first_name"],
                last_name=spec["last_name"],
                password=default_password,
                role_codes=spec["roles"],
                now=now,
            )
            _ensure_user_role(db, user, citizen_role, now)
            roles_str = ", ".join(code for code, _ in spec["roles"])
            print(f"[SEED ADMIN] {user.phone_e164} ({user.first_name} {user.last_name}) -> {roles_str}")

        db.commit()

    print(f"[SEED ADMIN] Termine. Mot de passe par defaut : {default_password}")


if __name__ == "__main__":
    main()