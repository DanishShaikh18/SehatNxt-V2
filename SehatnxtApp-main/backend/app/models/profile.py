"""Unified profile row for doctors, receptionists, and optional patient rows."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, ForeignKey, Integer, JSON, String, func, text
from sqlalchemy.dialects.postgresql import ARRAY, UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Profile(Base):
    """Maps to public.profiles — one row per user (id = users.id)."""

    __tablename__ = "profiles"

    # Must equal users.id — always pass id=user.id when creating a row; no Python/DB default.
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        # ORM: reference table "users" (Postgres `public.users`). SQLAlchemy links User.profile ↔ Profile.user.
        # If Supabase still has FK → auth.users, run `scripts/fix_profiles_fk_public_users.sql`.
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    # Mirrors users.role for DB checks / RLS; keep in sync on write
    profile_role: Mapped[str | None] = mapped_column("role", String(32), nullable=True, index=True)

    registration_number: Mapped[str | None] = mapped_column(String(100), nullable=True)
    registration_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    qualification: Mapped[str | None] = mapped_column(String(255), nullable=True)
    specialization: Mapped[str | None] = mapped_column(String(255), nullable=True)
    experience_years: Mapped[int | None] = mapped_column(Integer, nullable=True)
    avg_consultation_time: Mapped[int] = mapped_column(Integer, nullable=False, default=15)
    # PostgreSQL `text[]` — use ARRAY(String). (If your DB has JSON here instead, migrate the column
    # or change this to JSON; asyncpg will error if types disagree.)
    working_days: Mapped[list[str]] = mapped_column(
        ARRAY(String), nullable=False, default=list, server_default=text("'{}'")
    )
    daily_schedule: Mapped[list] = mapped_column(JSON, nullable=False, default=list)

    clinic_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("clinics.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    is_clinic_owner: Mapped[bool] = mapped_column(Boolean, default=False)
    is_staff_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        server_default=func.now(),
        onupdate=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
    )

    user: Mapped["User"] = relationship("User", back_populates="profile", foreign_keys=[id])
    clinic: Mapped["Clinic | None"] = relationship(
        "Clinic",
        back_populates="profiles_at_clinic",
        foreign_keys=[clinic_id],
    )
