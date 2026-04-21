"""Consultation history (completed queue tokens) for doctors and clinic staff."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_role
from app.core.responses import success_response
from app.models.user import User
from app.services import queue_service

router = APIRouter(prefix="/api/v1/consultations", tags=["Consultations"])


@router.get("/me/history")
async def get_my_consultation_history(
    limit: int = Query(200, ge=1, le=500),
    doctor: User = Depends(require_role("doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Completed visits for the logged-in doctor (queue tokens with status ``completed``)."""
    data = await queue_service.list_my_consultation_history(db, doctor, limit)
    return success_response(message="Consultation history.", data=data)
