"""Slot schemas for request validation and response."""

from datetime import date, time

from pydantic import BaseModel, Field


class SlotGenerateRequest(BaseModel):
    date: date
    start_time: time
    end_time: time
    slot_duration: int = Field(..., ge=1, le=120, description="Duration in minutes")
    max_patients: int = Field(1, ge=1, le=50, description="Max patients per slot")
