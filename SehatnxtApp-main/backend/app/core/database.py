"""Async SQLAlchemy engine, session factory, and Redis client."""

import asyncio
from uuid import uuid4

import redis.asyncio as aioredis
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool

from app.core.config import get_settings

settings = get_settings()
database_url = settings.DATABASE_URL
if database_url.startswith("postgresql://"):
    database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)

if settings.DATABASE_POOL_ENABLED:
    # Direct PostgreSQL (or session-mode pooler): reuse connections for lower latency.
    engine = create_async_engine(
        database_url,
        echo=False,
        future=True,
        pool_size=5,
        max_overflow=10,
        pool_pre_ping=True,
        pool_recycle=120,
        pool_timeout=30,
        connect_args={
            # PgBouncer transaction/statement mode is incompatible with prepared statement caches.
            "statement_cache_size": 0,
            "prepared_statement_cache_size": 0,
        },
    )
else:
    # Supabase transaction pooler (PgBouncer :6543) + asyncpg:
    # 1) asyncpg's statement_cache_size=0 — disables driver's LRU cache
    # 2) prepared_statement_cache_size=0 — SQLAlchemy dialect ALSO caches prepare(); default 100; must be 0 for PgBouncer
    # 3) prepared_statement_name_func — unique names so nothing collides across pooler round-trips
    # 4) NullPool — no long-lived pooled connections behind transaction-mode PgBouncer
    # See: sqlalchemy/dialects/postgresql/asyncpg.py (Prepared Statement Cache + PGBouncer sections)
    engine = create_async_engine(
        database_url,
        echo=False,
        future=True,
        connect_args={
            "statement_cache_size": 0,
            "prepared_statement_cache_size": 0,
            "prepared_statement_name_func": lambda: f"__sa_{uuid4().hex}__",
        },
        poolclass=NullPool,
        pool_pre_ping=True,
        pool_recycle=300,
    )

async_session_factory = async_sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)


class Base(DeclarativeBase):
    pass


async def _get_db_once() -> AsyncSession:  # type: ignore[misc]
    """FastAPI dependency that yields an async DB session."""
    async with async_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def get_db_with_retry() -> AsyncSession:  # type: ignore[misc]
    """FastAPI DB dependency that retries once for dropped asyncpg connections."""
    for attempt in range(2):
        async with async_session_factory() as session:
            try:
                yield session
                await session.commit()
                return
            except DBAPIError as exc:
                await session.rollback()
                msg = str(getattr(exc, "orig", exc))
                if "ConnectionDoesNotExistError" in msg and attempt == 0:
                    await asyncio.sleep(0.1)
                    continue
                raise
            except Exception:
                await session.rollback()
                raise
            finally:
                await session.close()


async def get_db() -> AsyncSession:  # type: ignore[misc]
    """Default DB dependency (retry-enabled for dropped pgBouncer connections)."""
    async for session in get_db_with_retry():
        yield session


# --------------- Redis ---------------

_redis_client: aioredis.Redis | None = None


async def get_redis() -> aioredis.Redis:
    """Return a shared Redis connection (lazy-initialized)."""
    global _redis_client
    if _redis_client is None:
        _redis_client = aioredis.from_url(
            settings.REDIS_URL, decode_responses=True
        )
    return _redis_client


async def close_redis() -> None:
    global _redis_client
    if _redis_client is not None:
        await _redis_client.aclose()
        _redis_client = None
