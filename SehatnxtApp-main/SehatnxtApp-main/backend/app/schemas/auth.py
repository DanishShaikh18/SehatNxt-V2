"""Auth-related Pydantic schemas for request validation and response serialization."""

from __future__ import annotations

from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


# --------------- Registration Inputs ---------------

class ScheduleEntry(BaseModel):
    day: str
    start_time: str
    end_time: str


class DoctorRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=6)
    registration_number: str
    registration_year: int
    qualification: str
    specialization: str
    experience_years: int
    avg_consultation_time: int = Field(15, ge=1, le=120)
    working_days: list[str] = []
    daily_schedule: list[ScheduleEntry] = []


class ReceptionistRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=6)
    clinic_id: UUID | None = Field(
        default=None,
        description="Optional at signup; receptionist links a clinic later via join / invite code.",
    )


class PatientRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=6)


# --------------- Login ---------------

class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ExchangeSupabaseRequest(BaseModel):
    """Verify Supabase access token with GoTrue and issue FastAPI JWTs for the same email in ``users``."""

    access_token: str = Field(..., min_length=20)


# --------------- Token ---------------

class RefreshTokenRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: str


# --------------- Admin ---------------

class RejectDoctorRequest(BaseModel):
    reason: str | None = None


# --------------- Profile update ---------------

class UserUpdateRequest(BaseModel):
    """PATCH /auth/me — all fields optional."""

    full_name: str | None = Field(None, min_length=2, max_length=255)
    phone: str | None = Field(None, min_length=10, max_length=20)
    specialization: str | None = Field(None, max_length=255)
    qualification: str | None = Field(None, max_length=255)
    experience_years: int | None = Field(None, ge=0, le=80)
    avg_consultation_time: int | None = Field(None, ge=1, le=120)
    bio: str | None = Field(None, max_length=2000)
