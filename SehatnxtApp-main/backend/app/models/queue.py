"""QueueToken model — single-sequence tokens for both online and walk-in patients."""

import enum
import uuid
from datetime import date, datetime, timezone

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Integer, String, Text, Uuid, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.config import get_settings
from app.core.database import Base

_slot_table = get_settings().SLOT_TABLE_NAME


class BookingType(str, enum.Enum):
    online = "online"
    walkin = "walkin"


class TokenStatus(str, enum.Enum):
    waiting = "waiting"
    arrived = "arrived"
    in_consultation = "in_consultation"
    completed = "completed"
    no_show = "no_show"
    cancelled = "cancelled"


class QueueToken(Base):
    __tablename__ = "queue_tokens"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    token_number: Mapped[int] = mapped_column(Integer, nullable=False)
    doctor_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    clinic_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("clinics.id", ondelete="CASCADE"), nullable=False
    )
    slot_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey(f"{_slot_table}.id", ondelete="SET NULL"), nullable=True
    )
    patient_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    patient_name: Mapped[str] = mapped_column(String(255), nullable=False)
    patient_phone: Mapped[str] = mapped_column(String(20), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    booking_type: Mapped[BookingType] = mapped_column(
        Enum(BookingType, name="booking_type", create_constraint=True), nullable=False
    )
    status: Mapped[TokenStatus] = mapped_column(
        Enum(TokenStatus, name="token_status", create_constraint=True),
        nullable=False,
        default=TokenStatus.waiting,
    )
    check_in_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    consultation_start_time: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    consultation_end_time: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    is_follow_up: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    follow_up_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    follow_up_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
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
    patient: Mapped["User | None"] = relationship("User", foreign_keys=[patient_id])
    clinic: Mapped["Clinic"] = relationship("Clinic")
    slot: Mapped["Slot | None"] = relationship("Slot", back_populates="tokens")
