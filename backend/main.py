from contextlib import asynccontextmanager
import os
import unicodedata

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.enums import RoleCode, ScopeType, UserStatus
from app.models.models import Role, User, UserRole
from app.services.document_locks import ensure_default_nin_locks
from app.routers import auth, deposits, claims, relays, payments, admin, uploads, frontend_compat

from pathlib import Path

from fastapi.responses import HTMLResponse


def _normalize_name(first_name: str, last_name: str) -> str:
    """Normalise un nom complet (minuscules, sans accents, mots tries)."""
    raw = f"{first_name} {last_name}".strip().lower()
    without_accents = "".join(
        ch for ch in unicodedata.normalize("NFD", raw) if unicodedata.category(ch) != "Mn"
    )
    tokens = sorted(part for part in without_accents.split() if part)
    return " ".join(tokens)


def _ensure_document_identifiers() -> None:
    """Complete les identifiants par defaut des types connus s'ils manquent encore."""
    db = SessionLocal()
    try:
        ensure_default_nin_locks(db)
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def _seed_initial_admin() -> None:
    """Cree un compte administrateur initial si la table users est vide."""
    admin_phone = os.getenv("FIRST_ADMIN_PHONE", "").strip()
    if not admin_phone:
        return

    first_name = os.getenv("FIRST_ADMIN_FIRST_NAME", "Admin").strip()
    last_name = os.getenv("FIRST_ADMIN_LAST_NAME", "GISNA").strip()
    role_code = os.getenv("FIRST_ADMIN_ROLE", RoleCode.ADMIN_SUPPORT.value).strip()

    db = SessionLocal()
    try:
        user_count = db.scalar(select(func.count()).select_from(User)) or 0
        if user_count > 0:
            return

        role = db.scalar(select(Role).where(Role.code == role_code))
        if role is None:
            role = Role(code=role_code, label=role_code)
            db.add(role)
            db.flush()

        admin_user = User(
            phone_e164=admin_phone,
            first_name=first_name,
            last_name=last_name,
            name_norm=_normalize_name(first_name, last_name),
            status=UserStatus.ACTIVE.value,
        )
        db.add(admin_user)
        db.flush()

        db.add(
            UserRole(
                user_id=admin_user.id,
                role_id=role.id,
                scope_type=ScopeType.GLOBAL.value,
                scope_id=None,
            )
        )
        db.commit()
        print(f"[INIT] Compte administrateur initial cree ({admin_phone}, role={role_code}).")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Execute les taches de demarrage de l'application."""
    _seed_initial_admin()
    _ensure_document_identifiers()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="API Backend de GISNA (Fattaleeku ak Sutura)",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

production_frontend = os.getenv("FRONTEND_URL")
if production_frontend:
    origins.append(production_frontend)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routeurs actifs au demarrage
app.include_router(auth.router, prefix="/api/auth", tags=["Authentification"])
app.include_router(relays.router, prefix="/api/relays", tags=["Points Relais"])
app.include_router(deposits.router, prefix="/api/deposits", tags=["Depots & Enveloppes"])
app.include_router(claims.router, prefix="/api/claims", tags=["Recherche & Reclamations"])
app.include_router(payments.router, prefix="/api/payments", tags=["Paiements & Sequestre"])
app.include_router(admin.router, prefix="/api/admin", tags=["Administration"])
app.include_router(uploads.router, prefix="/api/uploads", tags=["Televersements"])
app.include_router(frontend_compat.router, prefix="/api", tags=["Parcours Frontend"])

DOCS_HTML_PATH = Path(__file__).resolve().parent / "docs_frontend.html"


@app.get("/documentation", response_class=HTMLResponse, include_in_schema=False)
def get_frontend_documentation() -> HTMLResponse:
    """Sert la page HTML de documentation pour l'integration frontend."""
    if not DOCS_HTML_PATH.exists():
        return HTMLResponse(
            content="<h1>Documentation introuvable</h1><p>Placez docs_frontend.html a la racine de backend/.</p>",
            status_code=404,
        )
    return HTMLResponse(content=DOCS_HTML_PATH.read_text(encoding="utf-8"))

print(DOCS_HTML_PATH)

@app.get("/api")
@app.get("/api/")
def api_root():
    """Point d'entree de verification de l'API."""
    return {
        "status": "online",
        "app_name": settings.APP_NAME,
        "docs": "/docs",
    }