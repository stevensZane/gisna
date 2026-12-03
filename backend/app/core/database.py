from collections.abc import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings

engine = create_engine(
    settings.get_database_url(),
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    pool_recycle=1800,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
    bind=engine,
)


class Base(DeclarativeBase):
    """Classe de base commune pour les modeles SQLAlchemy."""


def get_db() -> Generator[Session, None, None]:
    """Fournit une session base de donnees par requete."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()