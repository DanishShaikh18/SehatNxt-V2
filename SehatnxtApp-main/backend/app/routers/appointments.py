"""Patient-facing appointments list (backed by queue tokens)."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_role
from app.core.responses import success_response
from app.models.user import User
from app.services import queue_service

router = APIRouter(prefix="/api/v1/appointments", tags=["Appointments"])


@router.get("/me")
async def get_my_appointments(
    patient: User = Depends(require_role("patient")),
    db: AsyncSession = Depends(get_db),
):
    """Upcoming visits: ``date >= today (Asia/Kolkata)``; same-day *waiting* slots past start time (IST) omitted."""
    data = await queue_service.list_patient_upcoming_tokens(db, patient)
    return success_response(message="Upcoming appointments.", data=data)
