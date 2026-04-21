"""Admin router — doctor approval management (platform_admin only)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_role
from app.core.responses import success_response
from app.models.user import User
from app.schemas.auth import RejectDoctorRequest
from app.services import auth_service

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])


@router.get("/doctors/pending")
async def list_pending_doctors(
    _admin: User = Depends(require_role("platform_admin")),
    db: AsyncSession = Depends(get_db),
):
    doctors = await auth_service.list_pending_doctors(db)
    return success_response(message="Pending doctors fetched.", data=doctors)


@router.get("/doctors/")
async def list_doctors(
    status: str | None = Query(None, description="Filter by status: pending, approved, rejected"),
    _admin: User = Depends(require_role("platform_admin")),
    db: AsyncSession = Depends(get_db),
):
    doctors = await auth_service.list_doctors(db, status_filter=status)
    return success_response(message="Doctors fetched.", data=doctors)


@router.post("/doctors/{user_id}/approve")
async def approve_doctor(
    user_id: UUID,
    _admin: User = Depends(require_role("platform_admin")),
    db: AsyncSession = Depends(get_db),
):
    result = await auth_service.approve_doctor(db, user_id)
    return success_response(message="Doctor approved.", data=result)


@router.post("/doctors/{user_id}/reject")
async def reject_doctor(
    user_id: UUID,
    body: RejectDoctorRequest | None = None,
    _admin: User = Depends(require_role("platform_admin")),
    db: AsyncSession = Depends(get_db),
):
    reason = body.reason if body else None
    result = await auth_service.reject_doctor(db, user_id, reason=reason)
    return success_response(message="Doctor rejected.", data=result)
