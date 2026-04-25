"""Queue service — token booking, walk-ins, status management, Redis sync, WS broadcast."""

from __future__ import annotations

import asyncio
import json
import logging
from datetime import date, datetime, time, timezone
from typing import Any
from uuid import UUID

import redis.asyncio as aioredis
from sqlalchemy import select, and_, case, func as sa_func
from sqlalchemy.exc import ProgrammingError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased, selectinload

from app.core.database import async_session_factory
from app.core.ist_timezone import IST, now_ist
from app.core.exceptions import (
    DoctorBusyError,
    DoctorNotInClinicError,
    DuplicateBookingError,
    InsufficientPermissionsError,
    InvalidStatusTransitionError,
    LiveQueueAccessDeniedError,
    NextAvailableSlotNotFoundError,
    QueueTokenNotFoundError,
    SlotBlockedByBreakError,
    SlotFullError,
    SlotNotFoundError,
    SlotTimePassedError,
    TokenShiftNotAllowedError,
    UserNotFoundError,
    WalkInSlotRequiredOnBreakDayError,
)
from app.models.clinic import Clinic
from app.models.profile import Profile
from app.models.queue import BookingType, QueueToken, TokenStatus
from app.models.scheduled_break import DoctorScheduledBreak
from app.models.slot import Slot
from app.models.user import User, UserRole

# Valid status transitions
VALID_TRANSITIONS: dict[TokenStatus, set[TokenStatus]] = {
    TokenStatus.waiting: {TokenStatus.arrived, TokenStatus.no_show, TokenStatus.cancelled},
    TokenStatus.arrived: {TokenStatus.in_consultation, TokenStatus.no_show, TokenStatus.cancelled},
    TokenStatus.in_consultation: {TokenStatus.completed},
    TokenStatus.completed: set(),
    TokenStatus.no_show: set(),
    TokenStatus.cancelled: set(),
}

# Statuses that still "occupy" the patient for doctor+day (duplicate check).
# Use ``.in_(...)`` with enum members — ``.notin_(['cancelled', ...])`` binds as text on asyncpg
# and breaks with: operator does not exist: text <> token_status.
_DUPLICATE_BLOCKING_STATUSES: tuple[TokenStatus, ...] = (
    TokenStatus.waiting,
    TokenStatus.arrived,
    TokenStatus.in_consultation,
    TokenStatus.completed,
)

_TOKEN_DAY_START = time(9, 0)
logger = logging.getLogger(__name__)


def _calculate_token_number_for_slot(slot_start: time, slot_duration_minutes: int | None) -> int:
    """Map slot time to token number using slot duration intervals from 09:00."""
    interval = int(slot_duration_minutes or 0)
    if interval <= 0:
        interval = 9
    start_minutes = _TOKEN_DAY_START.hour * 60 + _TOKEN_DAY_START.minute
    slot_minutes = slot_start.hour * 60 + slot_start.minute
    if slot_minutes <= start_minutes:
        return 1
    delta = slot_minutes - start_minutes
    return (delta // interval) + 1


# ──────────────────── Token sequencing via Redis ────────────────────

async def _next_token_number(redis: aioredis.Redis, doctor_id: UUID, token_date: date) -> int:
    """Atomically increment and return the next token number for a doctor+date."""
    key = f"token_counter:{doctor_id}:{token_date.isoformat()}"
    number = await redis.incr(key)
    # Set expiry on first creation (48 hours is enough)
    if number == 1:
        await redis.expire(key, 48 * 3600)
    return number


async def _doctor_has_scheduled_breaks(
    db: AsyncSession,
    doctor_id: UUID,
    day: date,
) -> bool:
    """Any planned break for this doctor+day (doctor-wide — avoids clinic_id mismatch blocking enforcement)."""
    r = await db.execute(
        select(DoctorScheduledBreak.id).where(
            DoctorScheduledBreak.doctor_id == doctor_id,
            DoctorScheduledBreak.break_date == day,
        ).limit(1)
    )
    return r.scalar_one_or_none() is not None


async def _slot_overlaps_scheduled_break(
    db: AsyncSession,
    doctor_id: UUID,
    day: date,
    slot_start: time,
    slot_end: time,
) -> bool:
    """True if slot wall time overlaps any scheduled break for this doctor+day (doctor-wide)."""
    r = await db.execute(
        select(DoctorScheduledBreak).where(
            DoctorScheduledBreak.doctor_id == doctor_id,
            DoctorScheduledBreak.break_date == day,
        )
    )
    for br in r.scalars().all():
        if slot_start < br.end_time and slot_end > br.start_time:
            return True
    return False


# ──────────────────── Online booking (patient) ────────────────────

async def book_token(
    db: AsyncSession,
    redis: aioredis.Redis,
    patient: User,
    slot_id: UUID,
) -> dict[str, Any]:
    """Patient books online: increments ``queue_slots.booked_count``, creates ``queue_tokens`` row.

    Walk-ins use ``add_walkin_token`` — same slot capacity rules (no double-book past ``max_patients``).
    """
    # Fetch slot
    result = await db.execute(select(Slot).where(and_(Slot.id == slot_id, Slot.is_active == True)))
    slot = result.scalar_one_or_none()
    if slot is None:
        raise SlotNotFoundError()

    now = datetime.now(IST)
    slot_start = datetime.combine(slot.date, slot.start_time, IST)
    if slot_start <= now:
        raise SlotTimePassedError()

    # Check capacity
    if slot.booked_count >= slot.max_patients:
        raise SlotFullError()

    if await _slot_overlaps_scheduled_break(
        db,
        slot.doctor_id,
        slot.date,
        slot.start_time,
        slot.end_time,
    ):
        raise SlotBlockedByBreakError()

    # Prevent duplicate booking for same doctor+date
    existing = await db.execute(
        select(QueueToken).where(
            and_(
                QueueToken.patient_id == patient.id,
                QueueToken.doctor_id == slot.doctor_id,
                QueueToken.date == slot.date,
                QueueToken.status.in_(_DUPLICATE_BLOCKING_STATUSES),
            )
        )
    )
    if existing.scalar_one_or_none() is not None:
        raise DuplicateBookingError()

    # Slot-based token mapping: 09:00 -> 1, 09:09 -> 2, ...
    token_number = _calculate_token_number_for_slot(slot.start_time, slot.slot_duration)

    token = QueueToken(
        token_number=token_number,
        doctor_id=slot.doctor_id,
        clinic_id=slot.clinic_id,
        slot_id=slot.id,
        patient_id=patient.id,
        patient_name=patient.full_name,
        patient_phone=patient.phone,
        date=slot.date,
        booking_type=BookingType.online,
        status=TokenStatus.waiting,
    )
    db.add(token)
    slot.booked_count += 1
    await db.flush()

    avg_time = await _get_avg_time(db, slot.doctor_id)
    token_data = _token_to_dict(token, avg_time)

    # Sync to Redis and broadcast in parallel so WS subscribers (patient app) are not blocked on full snapshot rebuild.
    await asyncio.gather(
        _broadcast_update(redis, slot.doctor_id, slot.date, "token_booked", token_data),
        _sync_queue_to_redis(db, redis, slot.doctor_id, slot.date),
    )

    return token_data


# ──────────────────── Walk-in (receptionist / clinic doctor) ────────────────────


async def _actor_clinic_id(db: AsyncSession, actor: User) -> UUID | None:
    if actor.role in (UserRole.receptionist, UserRole.doctor):
        res = await db.execute(select(Profile).where(Profile.id == actor.id))
        p = res.scalar_one_or_none()
        return p.clinic_id if p else None
    return None


async def add_walkin_token(
    db: AsyncSession,
    redis: aioredis.Redis,
    actor: User,
    doctor_id: UUID,
    token_date: date,
    patient_name: str,
    patient_phone: str,
    slot_id: UUID | None = None,
) -> dict[str, Any]:
    """Clinic staff adds a walk-in patient; optional slot links capacity to the schedule."""
    clinic_id_task = _actor_clinic_id(db, actor)
    doctor_profile_task = db.execute(select(Profile).where(Profile.id == doctor_id))
    clinic_id, dres = await asyncio.gather(clinic_id_task, doctor_profile_task)
    if clinic_id is None:
        raise InsufficientPermissionsError()
    target_dp = dres.scalar_one_or_none()
    if target_dp is None or target_dp.clinic_id != clinic_id:
        raise DoctorNotInClinicError()

    if slot_id is None and await _doctor_has_scheduled_breaks(db, doctor_id, token_date):
        raise WalkInSlotRequiredOnBreakDayError()

    slot: Slot | None = None
    if slot_id is not None:
        sres = await db.execute(
            select(Slot).where(
                and_(
                    Slot.id == slot_id,
                    Slot.doctor_id == doctor_id,
                    Slot.date == token_date,
                    Slot.clinic_id == clinic_id,
                    Slot.is_active == True,
                )
            )
        )
        slot = sres.scalar_one_or_none()
        if slot is None:
            raise SlotNotFoundError()
        if slot.booked_count >= slot.max_patients:
            raise SlotFullError()
        if await _slot_overlaps_scheduled_break(
            db,
            slot.doctor_id,
            slot.date,
            slot.start_time,
            slot.end_time,
        ):
            raise SlotBlockedByBreakError()

    token_number = await _next_token_number(redis, doctor_id, token_date)
    if slot is not None:
        token_number = _calculate_token_number_for_slot(slot.start_time, slot.slot_duration)

    token = QueueToken(
        token_number=token_number,
        doctor_id=doctor_id,
        clinic_id=clinic_id,
        slot_id=slot.id if slot else None,
        patient_id=None,
        patient_name=patient_name,
        patient_phone=patient_phone,
        date=token_date,
        booking_type=BookingType.walkin,
        status=TokenStatus.waiting,
    )
    db.add(token)
    if slot is not None:
        slot.booked_count += 1
    await db.flush()

    avg_time = await _get_avg_time(db, doctor_id)
    token_data = _token_to_dict(token, avg_time)

    _schedule_queue_side_effects(
        redis,
        doctor_id,
        token_date,
        "walkin_added",
        token_data,
    )

    return token_data


def _dt_iso_utc(dt: datetime | None) -> str:
    if dt is None:
        return datetime.now(timezone.utc).isoformat()
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc).isoformat()
    return dt.astimezone(timezone.utc).isoformat()


def minimal_token_action_response(token: QueueToken, new_status: TokenStatus) -> dict[str, Any]:
    """Small HTTP payload for PATCH status (full token still broadcast over Redis/WS)."""
    tid = str(token.id)
    if new_status == TokenStatus.arrived:
        return {
            "id": tid,
            "status": "arrived",
            "updated_at": _dt_iso_utc(token.check_in_time or token.updated_at),
        }
    if new_status == TokenStatus.in_consultation:
        return {
            "id": tid,
            "status": "in_consultation",
            "started_at": _dt_iso_utc(token.consultation_start_time or token.updated_at),
        }
    if new_status == TokenStatus.completed:
        return {
            "id": tid,
            "status": "completed",
            "completed_at": _dt_iso_utc(token.consultation_end_time or token.updated_at),
        }
    return {
        "id": tid,
        "status": new_status.value,
        "updated_at": _dt_iso_utc(token.updated_at),
    }


# ──────────────────── Status transitions ────────────────────


async def update_token_status(
    db: AsyncSession,
    redis: aioredis.Redis,
    token_id: UUID,
    new_status: TokenStatus,
    actor: User,
    *,
    is_follow_up: bool | None = None,
    follow_up_date: date | None = None,
    follow_up_instructions: str | None = None,
) -> dict[str, Any]:
    """Update the status of a queue token with transition validation."""
    result = await db.execute(select(QueueToken).where(QueueToken.id == token_id))
    token = result.scalar_one_or_none()
    if token is None:
        raise QueueTokenNotFoundError()

    # Validate transition
    allowed = VALID_TRANSITIONS.get(token.status, set())
    if new_status not in allowed:
        raise InvalidStatusTransitionError(token.status.value, new_status.value)

    if new_status == TokenStatus.in_consultation:
        existing = await db.execute(
            select(QueueToken).where(
                and_(
                    QueueToken.doctor_id == token.doctor_id,
                    QueueToken.date == token.date,
                    QueueToken.status == TokenStatus.in_consultation,
                    QueueToken.id != token.id,
                )
            )
        )
        if existing.scalar_one_or_none() is not None:
            raise DoctorBusyError()

    now = datetime.now(timezone.utc)
    token.status = new_status
    token.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)

    # Track timestamps (check_in_time uses timestamptz; matches public.queue_tokens.check_in_time)
    if new_status == TokenStatus.arrived:
        token.check_in_time = now
    elif new_status == TokenStatus.in_consultation:
        token.consultation_start_time = now
    elif new_status == TokenStatus.completed:
        token.consultation_end_time = now
        # Coerce with bool() so JSON / ORM truthy values (e.g. numpy.bool_) are not lost vs ``is True``.
        if is_follow_up is None:
            token.is_follow_up = False
        else:
            token.is_follow_up = bool(is_follow_up)
        if token.is_follow_up:
            token.follow_up_date = follow_up_date
            ins = (follow_up_instructions or "").strip()
            token.follow_up_instructions = ins if ins else None
        else:
            token.follow_up_date = None
            token.follow_up_instructions = None

    await db.flush()

    avg_time = await _get_avg_time(db, token.doctor_id)
    token_data = _token_to_dict(token, avg_time)

    _schedule_queue_side_effects(
        redis,
        token.doctor_id,
        token.date,
        "status_changed",
        token_data,
    )

    return minimal_token_action_response(token, new_status)


async def cancel_token(
    db: AsyncSession,
    redis: aioredis.Redis,
    token_id: UUID,
    actor: User,
) -> dict[str, Any]:
    """Cancel a token and free slot capacity if linked."""
    result = await db.execute(
        select(QueueToken).options(selectinload(QueueToken.slot)).where(QueueToken.id == token_id)
    )
    token = result.scalar_one_or_none()
    if token is None:
        raise QueueTokenNotFoundError()
    await _assert_may_access_clinic(db, actor, token.clinic_id)
    if token.status not in (TokenStatus.waiting, TokenStatus.arrived):
        raise InvalidStatusTransitionError(token.status.value, TokenStatus.cancelled.value)

    token.status = TokenStatus.cancelled
    token.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    if token.slot is not None:
        token.slot.booked_count = max(0, (token.slot.booked_count or 0) - 1)
    await db.flush()

    avg_time = await _get_avg_time(db, token.doctor_id)
    token_data = _token_to_dict(token, avg_time)
    _schedule_queue_side_effects(
        redis,
        token.doctor_id,
        token.date,
        "token_cancelled",
        token_data,
    )
    return {"id": str(token.id), "status": "cancelled"}


async def shift_token_to_next_available_slot(
    db: AsyncSession,
    redis: aioredis.Redis,
    token_id: UUID,
    actor: User,
) -> dict[str, Any]:
    """Shift token only to the next slot (same doctor/day) that still has capacity."""
    token_res = await db.execute(
        select(QueueToken).options(selectinload(QueueToken.slot)).where(QueueToken.id == token_id)
    )
    token = token_res.scalar_one_or_none()
    if token is None:
        raise QueueTokenNotFoundError()
    await _assert_may_access_clinic(db, actor, token.clinic_id)
    if token.status not in (TokenStatus.waiting, TokenStatus.arrived):
        raise TokenShiftNotAllowedError()
    if token.slot is None:
        raise NextAvailableSlotNotFoundError()

    cand_res = await db.execute(
        select(Slot)
        .where(
            and_(
                Slot.doctor_id == token.doctor_id,
                Slot.clinic_id == token.clinic_id,
                Slot.date == token.date,
                Slot.is_active == True,
                Slot.start_time > token.slot.start_time,
            )
        )
        .order_by(Slot.start_time.asc())
    )
    next_slot: Slot | None = None
    for cand in cand_res.scalars().all():
        if (cand.booked_count or 0) >= (cand.max_patients or 0):
            continue
        if await _slot_overlaps_scheduled_break(
            db,
            cand.doctor_id,
            cand.date,
            cand.start_time,
            cand.end_time,
        ):
            continue
        next_slot = cand
        break
    if next_slot is None:
        raise NextAvailableSlotNotFoundError()

    current_slot = token.slot
    current_slot.booked_count = max(0, (current_slot.booked_count or 0) - 1)
    next_slot.booked_count = (next_slot.booked_count or 0) + 1
    token.slot_id = next_slot.id
    token.token_number = _calculate_token_number_for_slot(next_slot.start_time, next_slot.slot_duration)
    token.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    await db.flush()

    avg_time = await _get_avg_time(db, token.doctor_id)
    token_data = _token_to_dict(token, avg_time)
    token_data["previous_slot_id"] = str(current_slot.id) if current_slot.id else None
    token_data["slot_start_time"] = next_slot.start_time.strftime("%H:%M") if next_slot.start_time else None
    token_data["slot_end_time"] = next_slot.end_time.strftime("%H:%M") if next_slot.end_time else None
    _schedule_queue_side_effects(
        redis,
        token.doctor_id,
        token.date,
        "token_shifted",
        token_data,
    )
    return token_data


# ──────────────────── Queue snapshot ────────────────────


async def assert_may_view_live_queue(
    db: AsyncSession,
    actor: User,
    doctor_id: UUID,
    queue_date: date,
) -> None:
    """Enforce privacy: patients only if they have an active token for that doctor+day; staff by clinic."""
    if actor.role == UserRole.patient:
        res = await db.execute(
            select(QueueToken.id).where(
                and_(
                    QueueToken.patient_id == actor.id,
                    QueueToken.doctor_id == doctor_id,
                    QueueToken.date == queue_date,
                    QueueToken.status.in_(
                        (
                            TokenStatus.waiting,
                            TokenStatus.arrived,
                            TokenStatus.in_consultation,
                        )
                    ),
                )
            ).limit(1)
        )
        if res.scalar_one_or_none() is None:
            raise LiveQueueAccessDeniedError()
        return

    if actor.role == UserRole.platform_admin:
        return

    if actor.role == UserRole.doctor and actor.id == doctor_id:
        return

    doc_clinic_r = await db.execute(select(Profile.clinic_id).where(Profile.id == doctor_id))
    doc_clinic = doc_clinic_r.scalar_one_or_none()
    if doc_clinic is None:
        raise InsufficientPermissionsError()

    if actor.role == UserRole.receptionist:
        if actor.profile and actor.profile.clinic_id == doc_clinic:
            return
        raise InsufficientPermissionsError()

    if actor.role == UserRole.doctor:
        if actor.profile and actor.profile.clinic_id == doc_clinic:
            return
        own = await db.execute(
            select(Clinic.id).where(Clinic.id == doc_clinic, Clinic.owner_doctor_id == actor.id)
        )
        if own.scalar_one_or_none() is not None:
            return
        raise InsufficientPermissionsError()

    raise InsufficientPermissionsError()


# OPD "delayed" badge when the patient is still waiting past their slot by more than this many minutes.
_OPD_DELAY_BADGE_MINUTES = 15


def _format_slot_clock_12h(t: time) -> str:
    """Format DB ``time`` as 12h clock, e.g. ``9:00 AM``."""
    h, m = t.hour, t.minute
    ampm = "AM" if h < 12 else "PM"
    h12 = h % 12
    if h12 == 0:
        h12 = 12
    return f"{h12}:{m:02d} {ampm}"


def _live_queue_token_dict(
    token: QueueToken,
    avg_time: int,
    now: datetime,
    *,
    doctor_name: str | None = None,
    clinic_name: str | None = None,
    slot_start: time | None = None,
    slot_end: time | None = None,
) -> dict[str, Any]:
    """Queue row for API/Redis/WS: base token fields plus clinic, doctor, slot time, and delay hint.

    When ``doctor_name`` / ``clinic_name`` / ``slot_*`` are passed (from a JOIN), ORM relationships
    are not required on ``token``.
    """
    d = _token_to_dict(token, avg_time)
    dn = doctor_name
    if dn is None and getattr(token, "doctor", None) is not None:
        dn = token.doctor.full_name
    if dn is not None:
        d["doctor_name"] = dn

    cn = clinic_name
    if cn is None and getattr(token, "clinic", None) is not None:
        cn = token.clinic.name
    if cn is not None:
        d["clinic_name"] = cn

    st = slot_start
    if st is None and token.slot is not None:
        st = token.slot.start_time
    en = slot_end
    if en is None and token.slot is not None:
        en = token.slot.end_time
    if st is not None:
        d["slot_start_time"] = st.strftime("%H:%M")
    if en is not None:
        d["slot_end_time"] = en.strftime("%H:%M")

    d["appointment_time"] = None
    delay_minutes = 0

    if st is not None:
        d["appointment_time"] = _format_slot_clock_12h(st)
        sched_start = datetime.combine(token.date, st, tzinfo=IST)
        if token.status in (TokenStatus.waiting, TokenStatus.arrived) and now > sched_start:
            delay_minutes = int((now - sched_start).total_seconds() // 60)

    d["delay_minutes"] = max(0, delay_minutes)
    d["is_delayed"] = bool(
        st is not None
        and token.status in (TokenStatus.waiting, TokenStatus.arrived)
        and d["delay_minutes"] > _OPD_DELAY_BADGE_MINUTES
    )
    return d


async def get_queue(
    db: AsyncSession,
    doctor_id: UUID,
    queue_date: date,
) -> list[dict[str, Any]]:
    """Get the full queue for a doctor on a specific date (one JOIN round-trip + one avg map)."""
    stmt = (
        select(QueueToken, User.full_name, Clinic.name, Slot.start_time, Slot.end_time)
        .join(User, User.id == QueueToken.doctor_id)
        .outerjoin(Clinic, Clinic.id == QueueToken.clinic_id)
        .outerjoin(Slot, Slot.id == QueueToken.slot_id)
        .where(
            and_(
                QueueToken.doctor_id == doctor_id,
                QueueToken.date == queue_date,
            )
        )
        .order_by(QueueToken.token_number)
    )
    result = await db.execute(stmt)
    rows = result.all()
    avg_map = await _avg_consultation_map_for_doctors(db, {doctor_id})
    av = avg_map.get(doctor_id, 15)
    now = now_ist()
    out: list[dict[str, Any]] = []
    for token, doctor_name, clinic_name, st, en in rows:
        out.append(
            _live_queue_token_dict(
                token,
                av,
                now,
                doctor_name=doctor_name,
                clinic_name=clinic_name,
                slot_start=st,
                slot_end=en,
            )
        )
    return out


async def get_my_queue_today_snapshot(db: AsyncSession, doctor: User) -> dict[str, Any]:
    """Doctor workstation: today's queue_date plus current (in consultation) and next (waiting/arrived)."""
    qd = date.today()
    rows = await get_queue(db, doctor.id, qd)
    current: dict[str, Any] | None = None
    for t in rows:
        if t.get("status") == TokenStatus.in_consultation.value:
            current = t
            break
    pool = [t for t in rows if t.get("status") in (TokenStatus.waiting.value, TokenStatus.arrived.value)]
    pool.sort(key=lambda x: int(x.get("token_number") or 0))
    next_line = pool[0] if pool else None
    return {
        "queue_date": qd.isoformat(),
        "doctor_id": str(doctor.id),
        "current": current,
        "next_in_line": next_line,
    }


async def get_queue_from_redis(redis: aioredis.Redis, doctor_id: UUID, queue_date: date) -> list[dict]:
    """Get the cached queue snapshot from Redis."""
    key = f"queue:{doctor_id}:{queue_date.isoformat()}"
    data = await redis.get(key)
    if data:
        return json.loads(data)
    return []


async def list_patient_upcoming_tokens(
    db: AsyncSession,
    patient: User,
    doctor_id: UUID | None = None,
) -> list[dict[str, Any]]:
    """Queue rows for the patient with ``date >= IST today``, excluding stale same-day *waiting* slots.

    Uses India (Asia/Kolkata) for "today" and for whether a same-day slot's ``start_time`` has passed.
    """
    ist_today = now_ist().date()
    now = now_ist()

    query = (
        select(QueueToken)
        .options(selectinload(QueueToken.slot))
        .where(
            QueueToken.patient_id == patient.id,
            QueueToken.date >= ist_today,
            QueueToken.status.in_(
                (
                    TokenStatus.waiting,
                    TokenStatus.arrived,
                    TokenStatus.in_consultation,
                )
            ),
        )
    )
    if doctor_id is not None:
        query = query.where(QueueToken.doctor_id == doctor_id)

    query = query.order_by(QueueToken.date, QueueToken.token_number)
    result = await db.execute(query)
    tokens = list(result.scalars().all())

    # Same calendar day in IST: drop *waiting* tokens whose slot start is already past (IST).
    filtered: list[QueueToken] = []
    for t in tokens:
        if t.date > ist_today:
            filtered.append(t)
            continue
        if t.status in (TokenStatus.arrived, TokenStatus.in_consultation):
            filtered.append(t)
            continue
        if t.slot is None:
            filtered.append(t)
            continue
        slot_start = datetime.combine(t.date, t.slot.start_time, tzinfo=IST)
        if now < slot_start:
            filtered.append(t)

    doctor_ids = {t.doctor_id for t in filtered}
    doctor_names: dict[UUID, str] = {}
    if doctor_ids:
        ures = await db.execute(select(User.id, User.full_name).where(User.id.in_(doctor_ids)))
        doctor_names = {row[0]: row[1] for row in ures.all()}

    avg_times = await _avg_consultation_map_for_doctors(db, doctor_ids)

    out: list[dict[str, Any]] = []
    for t in filtered:
        row = _token_to_dict(t, avg_times[t.doctor_id])
        row["doctor_name"] = doctor_names[t.doctor_id]
        if t.slot is not None:
            st = t.slot.start_time
            row["slot_start_time"] = st.strftime("%H:%M") if st else None
            row["slot_end_time"] = t.slot.end_time.strftime("%H:%M") if t.slot.end_time else None
        out.append(row)
    return out


async def get_my_token(
    db: AsyncSession,
    patient: User,
    doctor_id: UUID | None = None,
    token_date: date | None = None,
) -> list[dict[str, Any]]:
    """Patient checks their own token(s). Omit ``token_date`` for IST *upcoming* list (see ``list_patient_upcoming_tokens``)."""
    if token_date is None:
        return await list_patient_upcoming_tokens(db, patient, doctor_id=doctor_id)

    query = (
        select(QueueToken)
        .options(selectinload(QueueToken.slot))
        .where(QueueToken.patient_id == patient.id)
    )

    if doctor_id:
        query = query.where(QueueToken.doctor_id == doctor_id)
    query = query.where(QueueToken.date == token_date)

    query = query.order_by(QueueToken.date.desc(), QueueToken.token_number)
    result = await db.execute(query)
    tokens = result.scalars().all()

    doctor_ids = {t.doctor_id for t in tokens}
    avg_map = await _avg_consultation_map_for_doctors(db, doctor_ids)
    tokens_data: list[dict[str, Any]] = []
    for t in tokens:
        tokens_data.append(_token_to_dict(t, avg_map.get(t.doctor_id, 15)))
    return tokens_data


# ──────────────────── Redis sync & broadcast ────────────────────

async def _sync_queue_to_redis(
    db: AsyncSession,
    redis: aioredis.Redis,
    doctor_id: UUID,
    queue_date: date,
) -> None:
    """Write the current queue state to Redis for fast reads and WS snapshots."""
    queue = await get_queue(db, doctor_id, queue_date)
    key = f"queue:{doctor_id}:{queue_date.isoformat()}"
    await redis.set(key, json.dumps(queue, default=str), ex=48 * 3600)


async def _sync_queue_to_redis_with_new_session(
    redis: aioredis.Redis,
    doctor_id: UUID,
    queue_date: date,
) -> None:
    """Refresh Redis queue cache in an isolated DB session after request commit."""
    # Retries absorb brief race with request transaction commit visibility.
    for attempt in range(3):
        try:
            async with async_session_factory() as db:
                await _sync_queue_to_redis(db, redis, doctor_id, queue_date)
                await db.commit()
            return
        except Exception:
            if attempt == 2:
                logger.exception(
                    "queue redis sync failed",
                    extra={"doctor_id": str(doctor_id), "queue_date": queue_date.isoformat()},
                )
                return
            await asyncio.sleep(0.15 * (attempt + 1))


def _schedule_queue_side_effects(
    redis: aioredis.Redis,
    doctor_id: UUID,
    queue_date: date,
    event: str,
    payload: dict[str, Any],
) -> None:
    """Keep mutation APIs fast; run Redis publish/cache sync asynchronously."""
    async def _run() -> None:
        try:
            await _broadcast_update(redis, doctor_id, queue_date, event, payload)
            await _sync_queue_to_redis_with_new_session(redis, doctor_id, queue_date)
        except Exception:
            logger.exception(
                "queue side-effect task failed",
                extra={
                    "doctor_id": str(doctor_id),
                    "queue_date": queue_date.isoformat(),
                    "event": event,
                },
            )

    asyncio.create_task(_run())


async def _assert_may_access_clinic(db: AsyncSession, actor: User, clinic_id: UUID) -> None:
    """Staff at clinic, or main doctor who owns the clinic row even if profile.clinic_id drifted."""
    if actor.role == UserRole.receptionist and actor.profile and actor.profile.clinic_id == clinic_id:
        return
    if actor.role == UserRole.doctor:
        if actor.profile and actor.profile.clinic_id == clinic_id:
            return
        res = await db.execute(
            select(Clinic.id).where(Clinic.id == clinic_id, Clinic.owner_doctor_id == actor.id)
        )
        if res.scalar_one_or_none() is not None:
            return
    raise InsufficientPermissionsError()


_ACTIVE_STATUSES = (
    TokenStatus.waiting,
    TokenStatus.arrived,
    TokenStatus.in_consultation,
)


def _coerce_avg_minutes(val) -> int:
    if val is None:
        return 15
    try:
        return int(val)
    except (TypeError, ValueError):
        return 15


async def _avg_consultation_map_for_doctors(
    db: AsyncSession, doctor_ids: set[UUID]
) -> dict[UUID, int]:
    """One query for all doctors (avoids N round-trips per queue payload)."""
    if not doctor_ids:
        return {}
    res = await db.execute(
        select(Profile.id, Profile.avg_consultation_time).where(Profile.id.in_(doctor_ids))
    )
    out: dict[UUID, int] = {
        row[0]: _coerce_avg_minutes(row[1]) for row in res.all()
    }
    for did in doctor_ids:
        out.setdefault(did, 15)
    return out


async def _aggregate_queue_token_stats(
    db: AsyncSession,
    base_clause,
) -> dict[str, int]:
    """Total / active / completed / follow-up counts in a single DB round-trip."""
    pending_expr = sa_func.coalesce(
        sa_func.sum(
            case(
                (
                    and_(
                        QueueToken.status == TokenStatus.completed,
                        QueueToken.is_follow_up.is_(True),
                    ),
                    1,
                ),
                else_=0,
            )
        ),
        0,
    )
    stmt = select(
        sa_func.count(QueueToken.id),
        sa_func.coalesce(
            sa_func.sum(case((QueueToken.status.in_(_ACTIVE_STATUSES), 1), else_=0)),
            0,
        ),
        sa_func.coalesce(
            sa_func.sum(case((QueueToken.status == TokenStatus.completed, 1), else_=0)),
            0,
        ),
        pending_expr,
    ).where(base_clause)
    try:
        row = (await db.execute(stmt)).one()
        return {
            "total": int(row[0] or 0),
            "active": int(row[1] or 0),
            "completed": int(row[2] or 0),
            "pending_follow_ups": int(row[3] or 0),
        }
    except ProgrammingError:
        stmt_simple = select(
            sa_func.count(QueueToken.id),
            sa_func.coalesce(
                sa_func.sum(case((QueueToken.status.in_(_ACTIVE_STATUSES), 1), else_=0)),
                0,
            ),
            sa_func.coalesce(
                sa_func.sum(case((QueueToken.status == TokenStatus.completed, 1), else_=0)),
                0,
            ),
        ).where(base_clause)
        row2 = (await db.execute(stmt_simple)).one()
        return {
            "total": int(row2[0] or 0),
            "active": int(row2[1] or 0),
            "completed": int(row2[2] or 0),
            "pending_follow_ups": 0,
        }


async def get_clinic_queue_stats(
    db: AsyncSession,
    actor: User,
    clinic_id: UUID,
    queue_date: date,
) -> dict[str, Any]:
    """Totals for a clinic/day. Unknown clinic → zeros (200). No permission → 403."""
    cres = await db.execute(select(Clinic.id).where(Clinic.id == clinic_id))
    if cres.scalar_one_or_none() is None:
        return {"total": 0, "active": 0, "completed": 0, "pending_follow_ups": 0}
    await _assert_may_access_clinic(db, actor, clinic_id)

    base = and_(QueueToken.clinic_id == clinic_id, QueueToken.date == queue_date)
    agg = await _aggregate_queue_token_stats(db, base)
    return {
        "total": agg["total"],
        "active": agg["active"],
        "completed": agg["completed"],
        "pending_follow_ups": agg["pending_follow_ups"],
    }


async def get_queue_stats(
    db: AsyncSession,
    actor: User,
    queue_date: date,
    doctor_id: UUID | None,
    clinic_id: UUID | None,
) -> dict[str, Any]:
    """GET /queue/stats — clinic-wide or single-doctor; missing ids → zeros."""
    if clinic_id is not None:
        return await get_clinic_queue_stats(db, actor, clinic_id, queue_date)
    if doctor_id is None:
        return {"total": 0, "active": 0, "completed": 0, "pending_follow_ups": 0}

    pres = await db.execute(select(Profile.clinic_id).where(Profile.id == doctor_id))
    doc_clinic = pres.scalar_one_or_none()
    if doc_clinic is None:
        return {"total": 0, "active": 0, "completed": 0, "pending_follow_ups": 0}
    await _assert_may_access_clinic(db, actor, doc_clinic)

    base = and_(QueueToken.doctor_id == doctor_id, QueueToken.date == queue_date)
    agg = await _aggregate_queue_token_stats(db, base)
    return {
        "total": agg["total"],
        "active": agg["active"],
        "completed": agg["completed"],
        "pending_follow_ups": agg["pending_follow_ups"],
    }


async def _fetch_clinic_queue_live_rows(
    db: AsyncSession,
    clinic_id: UUID,
    queue_date: date,
    doctor_id: UUID | None,
) -> list[dict[str, Any]]:
    """Live rows only (caller must enforce clinic access)."""
    stmt = (
        select(QueueToken, User.full_name, Slot.start_time, Slot.end_time)
        .join(User, User.id == QueueToken.doctor_id)
        .outerjoin(Slot, Slot.id == QueueToken.slot_id)
        .where(
            QueueToken.clinic_id == clinic_id,
            QueueToken.date == queue_date,
            QueueToken.status.in_(_ACTIVE_STATUSES),
        )
    )
    if doctor_id is not None:
        stmt = stmt.where(QueueToken.doctor_id == doctor_id)
    stmt = stmt.order_by(QueueToken.token_number)
    result = await db.execute(stmt)
    rows = result.all()

    doctor_ids = {row[0].doctor_id for row in rows}
    avg_map = await _avg_consultation_map_for_doctors(db, doctor_ids)

    out: list[dict[str, Any]] = []
    for row in rows:
        token = row[0]
        doctor_name = row[1]
        slot_start = row[2]
        slot_end = row[3]
        d = _token_to_dict(token, avg_map.get(token.doctor_id, 15))
        d["doctor_name"] = doctor_name
        d["slot_start_time"] = slot_start.strftime("%H:%M") if slot_start else None
        d["slot_end_time"] = slot_end.strftime("%H:%M") if slot_end else None
        out.append(d)
    return out


async def get_clinic_queue_live(
    db: AsyncSession,
    actor: User,
    clinic_id: UUID,
    queue_date: date,
    doctor_id: UUID | None,
) -> list[dict[str, Any]]:
    """Live tokens for dashboards; unknown clinic → []."""
    cres = await db.execute(select(Clinic.id).where(Clinic.id == clinic_id))
    if cres.scalar_one_or_none() is None:
        return []
    await _assert_may_access_clinic(db, actor, clinic_id)
    return await _fetch_clinic_queue_live_rows(db, clinic_id, queue_date, doctor_id)


async def _fetch_clinic_queue_completed_rows(
    db: AsyncSession,
    clinic_id: UUID,
    queue_date: date,
    doctor_id: UUID | None,
    follow_up_only: bool,
) -> list[dict[str, Any]]:
    """Completed rows only (caller must enforce clinic access)."""
    PatientUser = aliased(User)
    stmt = (
        select(QueueToken, User.full_name, PatientUser.full_name, Slot.start_time, Slot.end_time)
        .join(User, User.id == QueueToken.doctor_id)
        .outerjoin(PatientUser, PatientUser.id == QueueToken.patient_id)
        .outerjoin(Slot, Slot.id == QueueToken.slot_id)
        .where(
            QueueToken.clinic_id == clinic_id,
            QueueToken.date == queue_date,
            QueueToken.status == TokenStatus.completed,
        )
    )
    if doctor_id is not None:
        stmt = stmt.where(QueueToken.doctor_id == doctor_id)
    if follow_up_only:
        stmt = stmt.where(QueueToken.is_follow_up.is_(True))
    stmt = stmt.order_by(
        QueueToken.consultation_end_time.desc().nulls_last(),
        QueueToken.token_number.desc(),
    )
    result = await db.execute(stmt)
    rows = result.all()

    doctor_ids = {row[0].doctor_id for row in rows}
    avg_map = await _avg_consultation_map_for_doctors(db, doctor_ids)

    out: list[dict[str, Any]] = []
    for row in rows:
        token = row[0]
        doctor_name = row[1]
        profile_name = row[2]
        slot_start = row[3]
        slot_end = row[4]
        d = _token_to_dict(token, avg_map.get(token.doctor_id, 15))
        d["doctor_name"] = doctor_name
        d["patient_display_name"] = (profile_name or token.patient_name or "Patient").strip()
        d["slot_start_time"] = slot_start.strftime("%H:%M") if slot_start else None
        d["slot_end_time"] = slot_end.strftime("%H:%M") if slot_end else None
        out.append(d)
    return out


async def get_clinic_queue_completed(
    db: AsyncSession,
    actor: User,
    clinic_id: UUID,
    queue_date: date,
    doctor_id: UUID | None,
    follow_up_only: bool,
) -> list[dict[str, Any]]:
    """Completed tokens for clinic/day with patient display name (profile join)."""
    cres = await db.execute(select(Clinic.id).where(Clinic.id == clinic_id))
    if cres.scalar_one_or_none() is None:
        return []
    await _assert_may_access_clinic(db, actor, clinic_id)
    return await _fetch_clinic_queue_completed_rows(
        db, clinic_id, queue_date, doctor_id, follow_up_only
    )


async def get_clinic_queue_page_bundle(
    db: AsyncSession,
    actor: User,
    clinic_id: UUID,
    queue_date: date,
    follow_up_only: bool,
) -> dict[str, Any]:
    """One HTTP handler should use this: single clinic check, one DB session, fewer round-trips.

    Cuts three separate API calls (stats + live + completed) that each paid NullPool connect cost.
    """
    cres = await db.execute(select(Clinic.id).where(Clinic.id == clinic_id))
    if cres.scalar_one_or_none() is None:
        return {
            "stats": {"total": 0, "active": 0, "completed": 0, "pending_follow_ups": 0},
            "live": [],
            "completed": [],
        }
    await _assert_may_access_clinic(db, actor, clinic_id)
    base = and_(QueueToken.clinic_id == clinic_id, QueueToken.date == queue_date)
    stats = await _aggregate_queue_token_stats(db, base)
    live = await _fetch_clinic_queue_live_rows(db, clinic_id, queue_date, None)
    completed = await _fetch_clinic_queue_completed_rows(
        db, clinic_id, queue_date, None, follow_up_only
    )
    return {"stats": stats, "live": live, "completed": completed}


async def _broadcast_update(
    redis: aioredis.Redis,
    doctor_id: UUID,
    queue_date: date,
    event: str,
    data: dict[str, Any],
) -> None:
    """Publish a queue update to the Redis pub/sub channel for WebSocket broadcast."""
    channel = f"queue_updates:{doctor_id}:{queue_date.isoformat()}"
    payload = json.dumps({"event": event, "data": data}, default=str)
    await redis.publish(channel, payload)


def _assert_actor_in_clinic(actor: User, clinic_id: UUID) -> None:
    if actor.role == UserRole.doctor and actor.profile and actor.profile.clinic_id == clinic_id:
        return
    if (
        actor.role == UserRole.receptionist
        and actor.profile
        and actor.profile.clinic_id == clinic_id
    ):
        return
    raise InsufficientPermissionsError()


async def set_queue_break(
    db: AsyncSession,
    redis: aioredis.Redis,
    actor: User,
    doctor_id: UUID,
    queue_date: date,
    active: bool,
) -> dict[str, Any]:
    """Toggle instant break: Redis flag + clinic.operational_status + WS broadcast."""
    res = await db.execute(
        select(User).options(selectinload(User.profile)).where(User.id == doctor_id)
    )
    target = res.scalar_one_or_none()
    if not target or not target.profile:
        raise UserNotFoundError()
    clinic_id = target.profile.clinic_id
    if clinic_id is None:
        raise DoctorNotInClinicError()
    await _assert_may_access_clinic(db, actor, clinic_id)

    key = f"doctor_break:{doctor_id}:{queue_date.isoformat()}"
    if active:
        await redis.set(
            key,
            json.dumps({"active": True, "clinic_status": "break"}),
            ex=48 * 3600,
        )
    else:
        await redis.delete(key)

    cres = await db.execute(select(Clinic).where(Clinic.id == clinic_id))
    clinic = cres.scalar_one_or_none()
    if clinic:
        clinic.operational_status = "break" if active else "open"
        await db.flush()

    status = "break" if active else "open"
    await _broadcast_update(
        redis,
        doctor_id,
        queue_date,
        "queue_update",
        {"clinic_status": status, "doctor_id": str(doctor_id)},
    )
    return {
        "doctor_id": str(doctor_id),
        "queue_date": queue_date.isoformat(),
        "clinic_status": status,
    }


# ──────────────────── Helpers ────────────────────

async def _get_avg_time(db: AsyncSession, doctor_id: UUID) -> int:
    db_res = await db.execute(select(Profile).where(Profile.id == doctor_id))
    dp = db_res.scalar_one_or_none()
    return dp.avg_consultation_time if dp else 15

def _token_to_dict(token: QueueToken, avg_time: int = 15) -> dict[str, Any]:
    return {
        "id": str(token.id),
        "token_number": token.token_number,
        "doctor_id": str(token.doctor_id),
        "clinic_id": str(token.clinic_id),
        "slot_id": str(token.slot_id) if token.slot_id else None,
        "patient_id": str(token.patient_id) if token.patient_id else None,
        "patient_name": token.patient_name,
        "patient_phone": token.patient_phone,
        "date": token.date.isoformat(),
        "booking_type": token.booking_type.value,
        "status": token.status.value,
        "avg_consultation_time": avg_time,
        "check_in_time": token.check_in_time.isoformat() if token.check_in_time else None,
        "consultation_start_time": (
            token.consultation_start_time.isoformat() if token.consultation_start_time else None
        ),
        "consultation_end_time": (
            token.consultation_end_time.isoformat() if token.consultation_end_time else None
        ),
        "is_follow_up": bool(getattr(token, "is_follow_up", False)),
        "follow_up_date": token.follow_up_date.isoformat() if getattr(token, "follow_up_date", None) else None,
        "follow_up_instructions": getattr(token, "follow_up_instructions", None),
    }


def _visit_type_label(token: QueueToken) -> str:
    return "Online" if token.booking_type == BookingType.online else "Walk-in"


def _consultation_history_row(token: QueueToken) -> dict[str, Any]:
    """Minimal row for doctor / clinic history UIs (matches doctor panel Patients page)."""
    return {
        "id": str(token.id),
        "token_number": token.token_number,
        "patient_name": token.patient_name,
        "visit_type": _visit_type_label(token),
        "date": token.date.isoformat(),
    }


async def list_my_consultation_history(
    db: AsyncSession, doctor: User, limit: int = 200
) -> list[dict[str, Any]]:
    """Completed queue tokens for the logged-in doctor (most recent first)."""
    stmt = (
        select(QueueToken)
        .where(
            QueueToken.doctor_id == doctor.id,
            QueueToken.status == TokenStatus.completed,
        )
        .order_by(
            QueueToken.consultation_end_time.desc().nulls_last(),
            QueueToken.date.desc(),
            QueueToken.token_number.desc(),
        )
        .limit(limit)
    )
    result = await db.execute(stmt)
    tokens = result.scalars().all()
    return [_consultation_history_row(t) for t in tokens]


async def list_clinic_consultation_history(
    db: AsyncSession, actor: User, clinic_id: UUID, limit: int = 200
) -> list[dict[str, Any]]:
    """Completed tokens for a clinic (all doctors); unknown clinic → []."""
    cres = await db.execute(select(Clinic.id).where(Clinic.id == clinic_id))
    if cres.scalar_one_or_none() is None:
        return []
    await _assert_may_access_clinic(db, actor, clinic_id)
    stmt = (
        select(QueueToken)
        .where(
            QueueToken.clinic_id == clinic_id,
            QueueToken.status == TokenStatus.completed,
        )
        .order_by(
            QueueToken.consultation_end_time.desc().nulls_last(),
            QueueToken.date.desc(),
            QueueToken.token_number.desc(),
        )
        .limit(limit)
    )
    result = await db.execute(stmt)
    tokens = result.scalars().all()
    return [_consultation_history_row(t) for t in tokens]
