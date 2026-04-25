"""Application settings loaded from environment variables."""

from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Database (read from env DATABASE_URL; .env loaded from backend cwd)
    DATABASE_URL: str = "postgresql+asyncpg://sehatnxt:sehatnxt123@localhost:5432/sehatnxt"

    # When True: use SQLAlchemy connection pool (recommended for direct PostgreSQL, e.g. DigitalOcean).
    # Set False only when using transaction-pooled PgBouncer endpoints that require NullPool behavior.
    DATABASE_POOL_ENABLED: bool = True

    # Redis
    REDIS_URL: str = "redis://localhost:6379"

    # JWT
    SECRET_KEY: str = "your-secret-key-min-32-chars-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # App
    APP_VERSION: str = "1.0.0"

    # SSE — clinic queue stream tick interval (ms); env SSE_POLL_INTERVAL
    SSE_POLL_INTERVAL: int = Field(default=2000, ge=400, le=120_000)

    # Supabase — used by POST /auth/exchange-supabase (mobile app: Supabase session → FastAPI JWT)
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""

    # Queue slot table shape (must match your Postgres table).
    # Original Alembic `44deb8ca3e86` created table `slots` with column `date`.
    # Many Supabase/manual schemas use `queue_slots` + `slot_date`.
    SLOT_TABLE_NAME: str = "queue_slots"
    SLOT_DATE_COLUMN: str = "slot_date"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def strip_database_url(cls, v: object) -> object:
        if isinstance(v, str):
            return v.strip()
        return v


@lru_cache()
def get_settings() -> Settings:
    return Settings()
