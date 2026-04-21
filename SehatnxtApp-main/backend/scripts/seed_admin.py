"""Seed script — creates the platform admin user (idempotent)."""

import asyncio
import sys
import os

# Ensure the project root is on sys.path so `app` can be imported
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from sqlalchemy import select
from app.core.database import async_session_factory, engine, Base
from app.core.security import hash_password
from app.models.user import User, UserRole, UserStatus

# Import all models so Base.metadata is complete
import app.models  # noqa: F401

ADMIN_EMAIL = "admin@sehatnxt.com"
ADMIN_PASSWORD = "admin123"
ADMIN_NAME = "Platform Admin"
ADMIN_PHONE = "0000000000"


async def seed() -> None:
    # Create tables if they don't exist (for first run convenience)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_factory() as session:
        result = await session.execute(select(User).where(User.email == ADMIN_EMAIL))
        existing = result.scalar_one_or_none()

        if existing:
            print(f"Admin user already exists: {ADMIN_EMAIL}")
            return

        admin = User(
            full_name=ADMIN_NAME,
            email=ADMIN_EMAIL,
            phone=ADMIN_PHONE,
            hashed_password=hash_password(ADMIN_PASSWORD),
            role=UserRole.platform_admin,
            status=UserStatus.active,
        )
        session.add(admin)
        await session.commit()
        print(f"Admin user created: {ADMIN_EMAIL}")


if __name__ == "__main__":
    asyncio.run(seed())
