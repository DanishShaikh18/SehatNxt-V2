"""Clinic model — links doctors and receptionists to a physical clinic."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, Float, ForeignKey, String, Uuid, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Clinic(Base):
    __tablename__ = "clinics"

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    address: Mapped[str] = mapped_column(String(500), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    pincode: Mapped[str] = mapped_column(String(10), nullable=False)
    # Short unique handle for joins / QR (DB may enforce NOT NULL — always set in create_clinic).
    clinic_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    owner_doctor_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # open | break — surfaced to patient apps / live tracker
    operational_status: Mapped[str] = mapped_column(String(32), default="open")
    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        server_default=func.now(),
        onupdate=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
    )

    # Relationships
    owner: Mapped["User"] = relationship("User", foreign_keys=[owner_doctor_id])
    profiles_at_clinic: Mapped[list["Profile"]] = relationship(
        "Profile",
        back_populates="clinic",
        foreign_keys="Profile.clinic_id",
        lazy="selectin",
    )

    @property
    def doctors(self) -> list["Profile"]:
        return [p for p in self.profiles_at_clinic if p.profile_role == "doctor"]

    @property
    def receptionists(self) -> list["Profile"]:
        return [p for p in self.profiles_at_clinic if p.profile_role == "receptionist"]
