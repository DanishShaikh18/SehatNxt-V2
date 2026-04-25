"""Clinic schemas for request validation and response."""

from datetime import date
from uuid import UUID

from pydantic import BaseModel, Field


class ClinicCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    address: str = Field(..., min_length=5, max_length=500)
    phone: str = Field(..., min_length=10, max_length=20)
    city: str = Field(..., min_length=2, max_length=100)
    state: str = Field(..., min_length=2, max_length=100)
    pincode: str = Field(..., min_length=5, max_length=10)
    latitude: float | None = Field(default=None, description="From map picker (optional)")
    longitude: float | None = Field(default=None, description="From map picker (optional)")


class ClinicJoinRequest(BaseModel):
    clinic_id: UUID
    working_days: list[str] = Field(default_factory=list)


class ClinicJoinByCodeRequest(BaseModel):
    code: str = Field(..., min_length=3, max_length=64)


class MemberActiveRequest(BaseModel):
    active: bool = True


class ScheduledBreakSlotIn(BaseModel):
    start_time: str = Field(..., description="Start time HH:MM (24h)")
    end_time: str = Field(..., description="End time HH:MM (24h)")
    reason: str | None = Field(default=None, max_length=500)


class CreateScheduledBreaksRequest(BaseModel):
    doctor_id: UUID
    break_date: date
    slots: list[ScheduledBreakSlotIn] = Field(..., min_length=1)
