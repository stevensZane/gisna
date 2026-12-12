import uuid

from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.core.security import get_current_user_payload
from app.models.enums import UserStatus
from app.models.models import User, UserRole


def get_current_user(
    payload: dict = Depends(get_current_user_payload),
    db: Session = Depends(get_db),
) -> User:
    """Charge l'utilisateur courant depuis la base et verifie son statut."""
    raw_sub = payload.get("sub")
    if not raw_sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Jeton sans identifiant utilisateur",
        )

    try:
        user_id = uuid.UUID(str(raw_sub))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiant utilisateur invalide",
        ) from exc

    stmt = (
        select(User)
        .options(selectinload(User.user_roles).selectinload(UserRole.role))
        .where(User.id == user_id)
    )
    user = db.scalar(stmt)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Utilisateur introuvable",
        )

    if user.status != UserStatus.ACTIVE.value or user.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Compte inactif ou suspendu",
        )

    return user


def get_user_role_codes(user: User) -> set[str]:
    """Retourne l'ensemble des codes de roles associes a l'utilisateur."""
    return {
        ur.role.code
        for ur in user.user_roles
        if ur.role is not None and ur.role.code
    }


def require_roles(*allowed_roles: str):
    """Exige que l'utilisateur courant possede au moins l'un des roles autorises."""

    def checker(current_user: User = Depends(get_current_user)) -> User:
        user_roles = get_user_role_codes(current_user)
        if not user_roles.intersection(allowed_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Droits insuffisants pour cette action",
            )
        return current_user

    return checker