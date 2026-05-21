"""Online consultation models — video-call slots and appointments (Daily.co)."""

import enum
import uuid
from datetime import date, datetime, time, timezone

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Time,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class OnlineAppointmentStatus(str, enum.Enum):
    booked = "booked"
    active = "active"
    completed = "completed"
    cancelled = "cancelled"


class OnlineSlot(Base):
    """Doctor-created time-block for an online video consultation."""

    __tablename__ = "online_slots"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    doctor_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    clinic_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("clinics.id", ondelete="CASCADE"), nullable=False
    )
    date: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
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
    appointment: Mapped["OnlineAppointment | None"] = relationship(
        "OnlineAppointment", back_populates="slot", uselist=False
    )

    __table_args__ = (
        Index("ix_online_slots_doctor_date", "doctor_id", "date"),
    )


class OnlineAppointment(Base):
    """Patient booking for an online video consultation slot (one-to-one with OnlineSlot)."""

    __tablename__ = "online_appointments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    slot_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("online_slots.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    doctor_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    patient_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[OnlineAppointmentStatus] = mapped_column(
        Enum(OnlineAppointmentStatus, name="online_appointment_status", create_constraint=True),
        nullable=False,
        default=OnlineAppointmentStatus.booked,
    )
    daily_room_url: Mapped[str] = mapped_column(String(500), nullable=False)
    daily_room_name: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        server_default=func.now(),
        onupdate=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
    )

    # Relationships
    slot: Mapped["OnlineSlot"] = relationship("OnlineSlot", back_populates="appointment")
    doctor: Mapped["User"] = relationship("User", foreign_keys=[doctor_id])
    patient: Mapped["User"] = relationship("User", foreign_keys=[patient_id])
