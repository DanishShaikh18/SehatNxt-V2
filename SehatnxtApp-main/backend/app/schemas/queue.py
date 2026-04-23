"""Queue/token schemas for request validation and response."""

from __future__ import annotations

import uuid
from datetime import date

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.queue import TokenStatus


class UpdateTokenStatusRequest(BaseModel):
    """PATCH body: status transition; follow-up fields apply only when ``status`` is ``completed``."""

    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    status: TokenStatus
    is_follow_up: bool | None = None
    follow_up_date: date | None = None
    follow_up_instructions: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="before")
    @classmethod
    def _camel_follow_up_flag(cls, data):
        if isinstance(data, dict) and "is_follow_up" not in data and "isFollowUp" in data:
            return {**data, "is_follow_up": data["isFollowUp"]}
        return data

    @field_validator("is_follow_up", mode="before")
    @classmethod
    def _coerce_is_follow_up(cls, v):
        if v is None:
            return None
        if isinstance(v, bool):
            return v
        if isinstance(v, str):
            s = v.strip().lower()
            if s in ("true", "1", "yes", "t"):
                return True
            if s in ("false", "0", "no", "f", ""):
                return False
        if isinstance(v, (int, float)):
            return bool(int(v))
        return bool(v)


class BookTokenRequest(BaseModel):
    slot_id: uuid.UUID


class WalkInTokenRequest(BaseModel):
    patient_name: str = Field(..., min_length=2, max_length=255)
    patient_phone: str = Field(..., min_length=10, max_length=20)
    doctor_id: uuid.UUID
    date: date
    slot_id: uuid.UUID | None = Field(
        default=None,
        description="Links walk-in to slot; increments booked_count when set.",
    )


class ReorderQueueTokenRequest(BaseModel):
    token_id: uuid.UUID


class QueueBreakRequest(BaseModel):
    """Instant break toggles live tracker / clinic operational status."""

    doctor_id: uuid.UUID
    queue_date: date | None = None
    active: bool = True
