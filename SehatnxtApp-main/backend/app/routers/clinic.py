"""Clinic router — create, search, join, members."""

import asyncio
import json
import logging
import time as pytime
from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import StreamingResponse
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import async_session_factory, get_db
from app.core.dependencies import get_current_user, get_user_from_access_token_string, require_role
from app.core.security import decode_token
from app.core.responses import success_response
from app.models.user import User
from app.schemas.clinic import (
    ClinicCreateRequest,
    ClinicJoinByCodeRequest,
    ClinicJoinRequest,
    CreateScheduledBreaksRequest,
    MemberActiveRequest,
)
from app.core.ist_timezone import now_ist
from app.services.auth_service import build_me_response, enrich_me_response_with_owned_clinic
from app.services import appointment_service, clinic_service, queue_service, scheduled_break_service

router = APIRouter(prefix="/api/v1/clinics", tags=["Clinics"])
logger = logging.getLogger(__name__)


def _sse_access_token_ok(raw: str | None) -> bool:
    if not raw or not str(raw).strip():
        return False
    try:
        payload = decode_token(str(raw).strip())
    except JWTError:
        return False
    return payload.get("type") == "access" and bool(payload.get("sub"))


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_clinic(
    data: ClinicCreateRequest,
    doctor: User = Depends(require_role("doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Doctor creates a new clinic (becomes owner)."""
    result = await clinic_service.create_clinic(db, doctor, data)
    return success_response(message="Clinic created successfully.", data=result)


@router.get("/my")
async def get_my_clinic(
    doctor: User = Depends(require_role("doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Get the clinic owned/associated with the current doctor (or null if none)."""
    result = await clinic_service.get_my_clinic(db, doctor)
    if result is None:
        return success_response(message="No clinic linked.", data=None)
    return success_response(message="Clinic fetched.", data=result)


@router.get("/{clinic_id}/stats")
async def clinic_queue_stats(
    clinic_id: UUID,
    queue_date: date | None = Query(None, description="Queue day (YYYY-MM-DD); defaults to today (IST)"),
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Queue token totals plus ``appointments_today`` from ``appointments`` (indexed by clinic + date)."""
    qd = queue_date or now_ist().date()
    data = await queue_service.get_clinic_queue_stats(db, actor, clinic_id, qd)
    appointments_today = await appointment_service.count_non_cancelled_for_clinic_on_date(
        db, clinic_id, qd
    )
    data = {
        **data,
        "appointments_today": appointments_today,
    }
    return success_response(message="Clinic queue stats.", data=data)


@router.get("/{clinic_id}/queue/live")
async def clinic_queue_live(
    clinic_id: UUID,
    queue_date: date | None = Query(None, description="Queue day (YYYY-MM-DD); defaults to today"),
    doctor_id: UUID | None = Query(None, description="Optional filter to one doctor"),
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Live token rows for a clinic (and optional doctor). Unknown clinic → empty list."""
    qd = queue_date or now_ist().date()
    data = await queue_service.get_clinic_queue_live(db, actor, clinic_id, qd, doctor_id)
    return success_response(message="Live queue.", data=data)


@router.get("/{clinic_id}/queue/completed")
async def clinic_queue_completed(
    clinic_id: UUID,
    queue_date: date | None = Query(None, description="Queue day (YYYY-MM-DD); defaults to today (IST)"),
    doctor_id: UUID | None = Query(None, description="Optional filter to one doctor"),
    follow_up_only: bool = Query(False, description="Only visits flagged for follow-up"),
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Completed tokens for receptionist/hospital dashboard (joins patient profile name when available)."""
    qd = queue_date or now_ist().date()
    data = await queue_service.get_clinic_queue_completed(
        db, actor, clinic_id, qd, doctor_id, follow_up_only
    )
    return success_response(message="Completed queue.", data=data)


@router.get("/{clinic_id}/queue/snapshot")
async def clinic_queue_snapshot(
    clinic_id: UUID,
    queue_date: date | None = Query(None, description="Queue day (YYYY-MM-DD); defaults to today (IST)"),
    follow_up_only: bool = Query(False, description="Only completed visits flagged for follow-up"),
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Aggregate stats + live + completed in one response (one DB session — faster than three HTTP calls)."""
    qd = queue_date or now_ist().date()
    bundle = await queue_service.get_clinic_queue_page_bundle(
        db, actor, clinic_id, qd, follow_up_only
    )
    appointments_today = await appointment_service.count_non_cancelled_for_clinic_on_date(
        db, clinic_id, qd
    )
    stats_out = {**bundle["stats"], "appointments_today": appointments_today}
    return success_response(
        message="Queue snapshot.",
        data={
            "stats": stats_out,
            "live": bundle["live"],
            "completed": bundle["completed"],
        },
    )


@router.get("/{clinic_id}/queue/stream")
async def clinic_queue_stream(
    request: Request,
    clinic_id: UUID,
    queue_date: date | None = Query(None, description="Queue day (YYYY-MM-DD); defaults to today (IST)"),
    follow_up_only: bool = Query(False, description="Only completed visits flagged for follow-up"),
    access_token: str = Query(
        ...,
        description="JWT access token (browser EventSource cannot send Authorization header)",
    ),
):
    """Server-Sent Events: same payload as ``/queue/snapshot`` on each tick (see ``SSE_POLL_INTERVAL``)."""
    if not _sse_access_token_ok(access_token):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid access token")

    settings = get_settings()
    interval_sec = max(0.4, settings.SSE_POLL_INTERVAL / 1000.0)
    qd = queue_date or now_ist().date()
    appointments_refresh_sec = max(8.0, interval_sec * 4)

    async def event_generator():
        # Resolve once; do not run auth query on every stream tick.
        async with async_session_factory() as auth_db:
            actor = await get_user_from_access_token_string(auth_db, access_token)
        if actor is None:
            yield f"event: stream_error\ndata: {json.dumps({'message': 'Unauthorized'})}\n\n"
            return

        cached_appointments_today: int | None = None
        last_appointments_fetch_at = 0.0

        try:
            while True:
                if await request.is_disconnected():
                    break
                try:
                    # New session per tick; connection returns to pool before sleep.
                    async with async_session_factory() as db:
                        bundle = await queue_service.get_clinic_queue_page_bundle(
                            db, actor, clinic_id, qd, follow_up_only
                        )
                        now_ts = pytime.monotonic()
                        if (
                            cached_appointments_today is None
                            or (now_ts - last_appointments_fetch_at) >= appointments_refresh_sec
                        ):
                            cached_appointments_today = (
                                await appointment_service.count_non_cancelled_for_clinic_on_date(
                                    db, clinic_id, qd
                                )
                            )
                            last_appointments_fetch_at = now_ts
                        appointments_today = int(cached_appointments_today or 0)
                        stats_out = {**bundle["stats"], "appointments_today": appointments_today}
                        payload = {
                            "stats": stats_out,
                            "live": bundle["live"],
                            "completed": bundle["completed"],
                        }
                    yield f"data: {json.dumps(payload, default=str)}\n\n"
                except Exception:
                    logger.exception("queue/stream tick failed")
                    yield f"event: stream_error\ndata: {json.dumps({'message': 'stream_tick_failed'})}\n\n"
                except asyncio.CancelledError:
                    raise
                await asyncio.sleep(interval_sec)
        except asyncio.CancelledError:
            raise

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/search")
async def search_clinics(
    q: str = Query("", description="Filter by name or city"),
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    """Search clinics (authenticated)."""
    result = await clinic_service.search_clinics(db, q)
    return success_response(message="Clinics found.", data=result)


@router.get("/{clinic_id}/bookable-doctors")
async def bookable_doctors(
    clinic_id: UUID,
    _user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List doctors at a clinic for patient booking (authenticated)."""
    result = await clinic_service.list_bookable_doctors(db, clinic_id)
    return success_response(message="Doctors available for booking.", data=result)


@router.post("/{clinic_id}/scheduled-breaks", status_code=status.HTTP_201_CREATED)
async def create_scheduled_breaks_route(
    clinic_id: UUID,
    body: CreateScheduledBreaksRequest,
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Plan one or more break windows for a doctor (staff at clinic)."""
    slots_payload = [s.model_dump() for s in body.slots]
    result = await scheduled_break_service.create_scheduled_breaks(
        db,
        actor,
        clinic_id,
        body.doctor_id,
        body.break_date,
        slots_payload,
    )
    await db.commit()
    return success_response(message="Breaks saved.", data=result)


@router.get("/{clinic_id}/scheduled-breaks")
async def list_scheduled_breaks_route(
    clinic_id: UUID,
    break_date: date = Query(..., description="Day to list breaks for (YYYY-MM-DD)"),
    doctor_id: UUID | None = Query(None, description="Optional filter to one doctor"),
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List planned breaks for a clinic/day."""
    result = await scheduled_break_service.list_scheduled_breaks(
        db, actor, clinic_id, break_date, doctor_id
    )
    return success_response(message="Scheduled breaks.", data=result)


@router.delete("/{clinic_id}/scheduled-breaks/{break_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_scheduled_break_route(
    clinic_id: UUID,
    break_id: UUID,
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Remove a planned break window."""
    await scheduled_break_service.delete_scheduled_break(db, actor, clinic_id, break_id)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/join", status_code=status.HTTP_200_OK)
async def join_clinic_route(
    data: ClinicJoinRequest,
    staff: User = Depends(require_role("doctor", "receptionist")),
    db: AsyncSession = Depends(get_db),
):
    """Doctor or receptionist joins an existing clinic (non-owner)."""
    result = await clinic_service.join_clinic(db, staff, data)
    return success_response(message="Joined clinic.", data=result)


@router.post("/join-by-code", status_code=status.HTTP_200_OK)
async def join_clinic_by_code_route(
    data: ClinicJoinByCodeRequest,
    user: User = Depends(require_role("receptionist")),
    db: AsyncSession = Depends(get_db),
):
    """Receptionist links account to a clinic using the clinic invite code."""
    await clinic_service.join_clinic_by_code(db, user, data.code)
    await db.refresh(user, ["profile"])
    me = build_me_response(user)
    me = await enrich_me_response_with_owned_clinic(db, user, me)
    return success_response(message="Joined clinic.", data=me)


@router.get("/{clinic_id}/members")
async def clinic_members(
    clinic_id: UUID,
    response: Response,
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List doctors and receptionists (clinic owner only)."""
    result = await clinic_service.list_clinic_members(db, actor, clinic_id)
    response.headers["Cache-Control"] = "private, max-age=300"
    return success_response(message="Members fetched.", data=result)


@router.get("/{clinic_id}/pending-members")
async def clinic_pending_members(
    clinic_id: UUID,
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Staff awaiting activation (clinic owner only)."""
    result = await clinic_service.list_pending_clinic_members(db, actor, clinic_id)
    return success_response(message="Pending members fetched.", data=result)


@router.get("/{clinic_id}/consultations/history")
async def clinic_consultations_history(
    clinic_id: UUID,
    limit: int = Query(200, ge=1, le=500),
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Completed visits at this clinic (all doctors). Staff at clinic or owning main doctor."""
    data = await queue_service.list_clinic_consultation_history(db, actor, clinic_id, limit)
    return success_response(message="Consultation history.", data=data)


@router.patch("/{clinic_id}/members/{user_id}/active")
async def set_member_active(
    clinic_id: UUID,
    user_id: UUID,
    body: MemberActiveRequest,
    actor: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Toggle staff active flag (clinic owner only)."""
    result = await clinic_service.set_clinic_member_active(db, actor, clinic_id, user_id, body)
    return success_response(message="Member updated.", data=result)


@router.get("/{clinic_id}")
async def get_clinic(
    clinic_id: UUID,
    response: Response,
    _user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get clinic details by ID."""
    result = await clinic_service.get_clinic(db, clinic_id)
    response.headers["Cache-Control"] = "private, max-age=600"
    return success_response(message="Clinic fetched.", data=result)
