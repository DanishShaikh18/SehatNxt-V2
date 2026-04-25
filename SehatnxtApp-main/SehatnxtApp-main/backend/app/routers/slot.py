"""Slot router — generate, list, and delete slots."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_role, resolve_doctor_id_path
from app.core.responses import success_response
from app.models.user import User
from app.schemas.slot import SlotGenerateRequest
from app.services import slot_service

router = APIRouter(prefix="/api/v1/slots", tags=["Slots"])


@router.post("/generate", status_code=status.HTTP_201_CREATED)
async def generate_slots(
    data: SlotGenerateRequest,
    doctor: User = Depends(require_role("doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Doctor generates time-block slots for a specific date (3-day window)."""
    result = await slot_service.generate_slots(db, doctor, data)
    n = sum(len(v) for v in result.values()) if isinstance(result, dict) else 0
    return success_response(
        message=f"{n} slots created.",
        data=result,
    )


@router.get("/{doctor_id}/{slot_date}")
async def get_available_slots(
    slot_date: date,
    doctor_id: UUID = Depends(resolve_doctor_id_path),
    db: AsyncSession = Depends(get_db),
):
    """List available slots for a doctor on a date. ``doctor_id`` may be a UUID or ``me`` (Bearer token)."""
    result = await slot_service.get_available_slots(db, doctor_id, slot_date)
    return success_response(message="Slots fetched.", data=result)


@router.delete("/{slot_id}")
async def delete_slot(
    slot_id: UUID,
    doctor: User = Depends(require_role("doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Doctor deactivates a slot."""
    result = await slot_service.delete_slot(db, doctor, slot_id)
    return success_response(message="Slot deactivated.", data=result)
