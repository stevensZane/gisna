from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")

ALGORITHM = "HS256"


def hash_secret(plain_secret: str) -> str:
    """Hache un code OTP, mot de passe ou valeur sensible."""
    return pwd_context.hash(plain_secret)


def verify_secret(plain_secret: str, hashed_secret: str) -> bool:
    """Verifie un secret en clair contre son hash."""
    return pwd_context.verify(plain_secret, hashed_secret)


def create_access_token(
    subject: str,
    roles: list[str] | None = None,
    expires_delta: timedelta | None = None,
) -> str:
    """Genere un jeton JWT signe pour une session authentifiee."""
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload: dict[str, Any] = {
        "sub": subject,
        "roles": roles or [],
        "exp": expire,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode et valide un jeton JWT."""
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Jeton invalide ou expire",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def get_current_user_payload(token: str = Depends(oauth2_scheme)) -> dict[str, Any]:
    """Recupere le payload du jeton courant."""
    return decode_access_token(token)


def require_roles(*allowed_roles: str) -> Callable[..., dict[str, Any]]:
    """Verifie que l'utilisateur possede au moins l'un des roles autorises."""

    def role_checker(
        payload: dict[str, Any] = Depends(get_current_user_payload),
    ) -> dict[str, Any]:
        user_roles = set(payload.get("roles") or [])
        if not user_roles.intersection(allowed_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acces refuse pour ce role",
            )
        return payload

    return role_checker