"""Queue router — book tokens, walk-ins, status management, queue view."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
import redis.asyncio as aioredis

from app.core.database import get_db, get_redis
from app.core.dependencies import get_current_user, require_role, resolve_doctor_id_path
from app.core.responses import success_response
from app.models.user import User
from app.schemas.queue import (
    BookTokenRequest,
    QueueBreakRequest,
    ReorderQueueTokenRequest,
    UpdateTokenStatusRequest,
    WalkInTokenRequest,
)
from app.services import queue_service

router = APIRouter(prefix="/api/v1/queue", tags=["Queue"])


# ──────────────────── Break (instant / live tracker) ────────────────────

@router.post("/break")
async def queue_break(
    data: QueueBreakRequest,
    actor: User = Depends(require_role("doctor", "receptionist")),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    qd = data.queue_date or date.today()
    result = await queue_service.set_queue_break(db, redis, actor, data.doctor_id, qd, data.active)
    return success_response(message="Break state updated.", data=result)


# ──────────────────── Patient: book token ────────────────────

@router.post("/book")
async def book_token(
    data: BookTokenRequest,
    patient: User = Depends(require_role("patient")),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """Patient books a token for a specific slot."""
    result = await queue_service.book_token(db, redis, patient, data.slot_id)
    return success_response(message="Token booked successfully.", data=result)


# ──────────────────── Receptionist: walk-in ────────────────────

@router.post("/walkin")
async def add_walkin(
    data: WalkInTokenRequest,
    actor: User = Depends(require_role("receptionist", "doctor")),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """Clinic staff (receptionist or doctor) adds a walk-in patient to the queue."""
    result = await queue_service.add_walkin_token(
        db,
        redis,
        actor,
        doctor_id=data.doctor_id,
        token_date=data.date,
        patient_name=data.patient_name,
        patient_phone=data.patient_phone,
        slot_id=data.slot_id,
    )
    return success_response(message="Walk-in token created.", data=result)


# ──────────────────── Status update (doctor or receptionist) ────────────────────

@router.patch("/token/{token_id}/status")
async def update_token_status(
    token_id: UUID,
    data: UpdateTokenStatusRequest,
    actor: User = Depends(require_role("doctor", "receptionist")),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """Doctor or receptionist updates the status of a queue token."""
    result = await queue_service.update_token_status(
        db,
        redis,
        token_id,
        data.status,
        actor,
        is_follow_up=data.is_follow_up,
        follow_up_date=data.follow_up_date,
        follow_up_instructions=data.follow_up_instructions,
    )
    return success_response(message="Token status updated.", data=result)


@router.patch("/reorder")
async def reorder_token(
    body: ReorderQueueTokenRequest,
    actor: User = Depends(require_role("doctor", "receptionist")),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """Shift token to the next available slot for the same doctor/day."""
    result = await queue_service.shift_token_to_next_available_slot(db, redis, body.token_id, actor)
    return success_response(message="Token shifted to next available slot.", data=result)


@router.delete("/token/{token_id}")
async def cancel_token(
    token_id: UUID,
    actor: User = Depends(require_role("doctor", "receptionist")),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """Cancel a waiting/arrived token."""
    result = await queue_service.cancel_token(db, redis, token_id, actor)
    return success_response(message="Token cancelled.", data=result)


# ──────────────────── Queue view ────────────────────

@router.get("/me/today")
async def get_my_queue_today(
    actor: User = Depends(require_role("doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Doctor workstation snapshot — must be registered before `/{doctor_id}/{queue_date}` so `me` is not parsed as UUID."""
    result = await queue_service.get_my_queue_today_snapshot(db, actor)
    return success_response(message="Workstation snapshot.", data=result)


@router.get("/stats")
async def queue_stats(
    queue_date: date | None = Query(None, description="YYYY-MM-DD; defaults to today"),
    doctor_id: UUID | None = Query(None),
    clinic_id: UUID | None = Query(None),
    actor: User = Depends(require_role("doctor", "receptionist")),
    db: AsyncSession = Depends(get_db),
):
    """Aggregate counts for a clinic or a single doctor. Missing/invalid scope → zeros (200)."""
    qd = queue_date or date.today()
    data = await queue_service.get_queue_stats(db, actor, qd, doctor_id, clinic_id)
    return success_response(message="Queue stats.", data=data)


@router.get("/{doctor_id}/{queue_date}")
async def get_queue(
    queue_date: date,
    doctor_id: UUID = Depends(resolve_doctor_id_path),
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get the full queue for a doctor on a specific date (auth required).

    **Patients** may only access if they have an active booking (queue token) for that doctor+date.
    **Staff** may access queues for doctors in their clinic.
    """
    await queue_service.assert_may_view_live_queue(db, actor, doctor_id, queue_date)
    result = await queue_service.get_queue(db, doctor_id, queue_date)
    return success_response(message="Queue fetched.", data=result)


# ──────────────────── Patient: my tokens ────────────────────

@router.get("/my-token")
async def get_my_token(
    doctor_id: UUID | None = Query(None),
    token_date: date | None = Query(None),
    patient: User = Depends(require_role("patient")),
    db: AsyncSession = Depends(get_db),
):
    """Patient checks their own token(s)."""
    result = await queue_service.get_my_token(db, patient, doctor_id, token_date)
    return success_response(message="Your tokens.", data=result)
