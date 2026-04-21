"""Queue/token schemas for request validation and response."""

from __future__ import annotations

import uuid
from datetime import date

from pydantic import BaseModel, Field

from app.models.queue import TokenStatus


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


class UpdateTokenStatusRequest(BaseModel):
    status: TokenStatus


class ReorderQueueTokenRequest(BaseModel):
    token_id: uuid.UUID


class QueueBreakRequest(BaseModel):
    """Instant break toggles live tracker / clinic operational status."""

    doctor_id: uuid.UUID
    queue_date: date | None = None
    active: bool = True
