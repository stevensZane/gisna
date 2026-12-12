from functools import lru_cache
from urllib.parse import quote_plus

from pydantic import computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "GISNA API"
    ENV: str = "dev"
    DEBUG: bool = False

    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str = "gisna_db"
    POSTGRES_USER: str = "gisna_user"
    POSTGRES_PASSWORD: str = "gisna_password"

    SECRET_KEY: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    PURGE_AFTER_DAYS: int = 14
    PASS_VALIDITY_DAYS: int = 7

    def get_database_url(self) -> str:
        """Construit l'URL de connexion SQLAlchemy vers PostgreSQL."""
        user = quote_plus(self.POSTGRES_USER)
        password = quote_plus(self.POSTGRES_PASSWORD)
        return (
            f"postgresql+psycopg://{user}:{password}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    @computed_field
    @property
    def DATABASE_URL(self) -> str:
        return self.get_database_url()


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()