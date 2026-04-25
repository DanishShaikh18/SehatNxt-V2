"""Slot model — time-block templates for doctor availability."""

import uuid
from datetime import date, datetime, time, timezone

from sqlalchemy import Boolean, Date, ForeignKey, Integer, Time, Uuid, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.config import get_settings
from app.core.database import Base

_cfg = get_settings()


class Slot(Base):
    """Doctor schedule blocks; table/column names come from Settings (see SLOT_TABLE_NAME, SLOT_DATE_COLUMN)."""

    __tablename__ = _cfg.SLOT_TABLE_NAME

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    doctor_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    clinic_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("clinics.id", ondelete="CASCADE"), nullable=False
    )
    # DB column is configurable: `slot_date` (common) or `date` (legacy Alembic `slots` table).
    date: Mapped[date] = mapped_column(_cfg.SLOT_DATE_COLUMN, Date, nullable=False, index=True)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    slot_duration: Mapped[int] = mapped_column(Integer, nullable=False, comment="minutes")
    max_patients: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    booked_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        server_default=func.now(),
        onupdate=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
    )

    # Relationships
    doctor: Mapped["User"] = relationship("User", foreign_keys=[doctor_id])
    clinic: Mapped["Clinic"] = relationship("Clinic")
    tokens: Mapped[list["QueueToken"]] = relationship("QueueToken", back_populates="slot")
