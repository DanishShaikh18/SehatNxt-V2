"""Slot service — generate, list, and delete time-block slots.

Rows live in ``queue_slots`` (see :class:`~app.models.slot.Slot`). Auto-generation
(``_ensure_slots_from_profile``) splits each working-day shift into blocks of
``avg_consultation_time`` minutes (e.g. 10 → 09:00–09:10, 09:10–09:20).

``GET`` available slots returns a dict grouped by ``time_period`` (from slot
*start* time): Morning 05:00–12:00, Afternoon 12:00–16:00, Evening 16:00–20:00,
Night otherwise.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, time, timedelta, timezone
from typing import Any
from uuid import UUID
from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import (
    DoctorNotInClinicError,
    InvalidDateRangeError,
    SlotNotFoundError,
)
from app.core.ist_timezone import IST, now_ist
from app.models.scheduled_break import DoctorScheduledBreak
from app.models.slot import Slot
from app.models.user import User, UserRole
from app.schemas.slot import SlotGenerateRequest

# Display buckets for GET /slots/... (start_time of slot)
PERIOD_ORDER: tuple[str, ...] = ("Morning", "Afternoon", "Evening", "Night")

def _filter_slots_by_ist_availability(slots: list[Slot], target_date: date) -> list[Slot]:
    """Past dates → none. Future dates → all. Today (IST) → only slots strictly after current IST time."""
    now = now_ist()
    today_ist = now.date()
    if target_date < today_ist:
        return []
    if target_date > today_ist:
        return list(slots)
    out: list[Slot] = []
    for s in slots:
        slot_start = datetime.combine(target_date, s.start_time, IST)
        if slot_start > now:
            out.append(s)
    return out


def _time_period_for_start(t: time) -> str:
    """Bucket by slot start: Morning 05:00–12:00, Afternoon 12:00–16:00, Evening 16:00–20:00, Night otherwise."""
    minutes = t.hour * 60 + t.minute
    if 300 <= minutes < 720:  # 05:00 – 12:00
        return "Morning"
    if 720 <= minutes < 960:  # 12:00 – 16:00
        return "Afternoon"
    if 960 <= minutes < 1200:  # 16:00 – 20:00
        return "Evening"
    return "Night"


def _empty_period_groups() -> dict[str, list]:
    return {p: [] for p in PERIOD_ORDER}


def _interval_overlaps(a0: time, a1: time, b0: time, b1: time) -> bool:
    """True if half-open intervals [a0,a1) and [b0,b1) overlap (wall-clock same day)."""
    return a0 < b1 and a1 > b0


async def _scheduled_break_intervals_by_clinic(
    db: AsyncSession,
    doctor_id: UUID,
    target_date: date,
) -> dict[UUID, list[tuple[time, time]]]:
    res = await db.execute(
        select(
            DoctorScheduledBreak.clinic_id,
            DoctorScheduledBreak.start_time,
            DoctorScheduledBreak.end_time,
        ).where(
            DoctorScheduledBreak.doctor_id == doctor_id,
            DoctorScheduledBreak.break_date == target_date,
        )
    )
    by_clinic: dict[UUID, list[tuple[time, time]]] = defaultdict(list)
    for clinic_id, st, en in res.all():
        by_clinic[clinic_id].append((st, en))
    return by_clinic


def _group_slot_dicts(flat: list[dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    out = _empty_period_groups()
    for row in flat:
        p = row.get("time_period") or "Morning"
        if p not in out:
            p = "Morning"
        out[p].append(row)
    for p in PERIOD_ORDER:
        out[p].sort(key=lambda r: str(r.get("start_time", "")))
    return out


def _weekday_key(name: str) -> str:
    """Match profile schedule keys ('Mon', 'Monday', 'monday') to strftime '%A' names."""
    n = (name or "").strip().lower()
    abbrevs: dict[str, str] = {
        "mon": "monday",
        "tue": "tuesday",
        "wed": "wednesday",
        "thu": "thursday",
        "fri": "friday",
        "sat": "saturday",
        "sun": "sunday",
    }
    if len(n) <= 3 and n in abbrevs:
        return abbrevs[n]
    return n


def _parse_time_flexible(raw: str | None) -> time | None:
    """Parse wall-clock strings from registration (e.g. '09:00 AM', '17:30')."""
    s = (raw or "").strip()
    if not s:
        return None
    for fmt in ("%I:%M %p", "%I:%M%p", "%H:%M:%S", "%H:%M"):
        try:
            return datetime.strptime(s, fmt).time()
        except ValueError:
            continue
    return None


async def _ensure_slots_from_profile(
    db: AsyncSession,
    doctor_id: UUID,
    target_date: date,
) -> None:
    """If there are no active slots for this doctor+date, create rows from Profile."""
    cnt = await db.execute(
        select(func.count())
        .select_from(Slot)
        .where(
            and_(
                Slot.doctor_id == doctor_id,
                Slot.date == target_date,
                Slot.is_active.is_(True),
            )
        )
    )
    if (cnt.scalar_one() or 0) > 0:
        return

    result = await db.execute(
        select(User)
        .options(selectinload(User.profile))
        .where(User.id == doctor_id)
    )
    user = result.scalar_one_or_none()
    if user is None or user.role != UserRole.doctor:
        return
    profile = user.profile
    if profile is None or profile.clinic_id is None:
        return

    day_name = target_date.strftime("%A")
    day_key = _weekday_key(day_name)
    working = profile.working_days or []
    if working:
        allowed = {_weekday_key(str(w)) for w in working}
        if day_key not in allowed:
            return

    daily = profile.daily_schedule
    if not isinstance(daily, list):
        daily = []

    block: dict[str, Any] | None = None
    for entry in daily:
        if not isinstance(entry, dict):
            continue
        d = _weekday_key(str(entry.get("day", "")))
        if d == day_key:
            block = entry
            break

    if block is None:
        if daily:
            # Doctor did not configure this weekday
            return
        start_t, end_t = time(9, 0), time(18, 0)
    else:
        start_t = _parse_time_flexible(block.get("start_time"))
        end_t = _parse_time_flexible(block.get("end_time"))
        if start_t is None or end_t is None:
            return

    duration_min = profile.avg_consultation_time or 15
    # Keep exact doctor-configured cadence (e.g. 4-minute slots); only guard invalid values.
    duration_min = max(1, min(120, int(duration_min)))

    clinic_id = profile.clinic_id
    current = datetime.combine(target_date, start_t)
    end_dt = datetime.combine(target_date, end_t)
    step = timedelta(minutes=duration_min)
    if current >= end_dt:
        return

    while current + step <= end_dt:
        st = current.time()
        et = (current + step).time()
        db.add(
            Slot(
                doctor_id=doctor_id,
                clinic_id=clinic_id,
                date=target_date,
                start_time=st,
                end_time=et,
                slot_duration=duration_min,
                max_patients=1,
            )
        )
        current += step

    await db.flush()


def _validate_date_window(target_date: date) -> None:
    """Ensure date is within IST today + next 2 days (3-day window)."""
    today = now_ist().date()
    max_date = today + timedelta(days=2)
    if target_date < today or target_date > max_date:
        raise InvalidDateRangeError()


async def generate_slots(
    db: AsyncSession,
    doctor: User,
    data: SlotGenerateRequest,
) -> list[dict[str, Any]]:
    """Generate time-block slots for a specific date."""
    _validate_date_window(data.date)

    profile = doctor.profile
    if not profile or profile.clinic_id is None:
        raise DoctorNotInClinicError()

    clinic_id = profile.clinic_id

    # Generate individual slots from the time range
    slots_created = []
    current = datetime.combine(data.date, data.start_time)
    end = datetime.combine(data.date, data.end_time)
    duration = timedelta(minutes=data.slot_duration)

    while current + duration <= end:
        slot_start = current.time()
        slot_end = (current + duration).time()

        slot = Slot(
            doctor_id=doctor.id,
            clinic_id=clinic_id,
            date=data.date,
            start_time=slot_start,
            end_time=slot_end,
            slot_duration=data.slot_duration,
            max_patients=data.max_patients,
        )
        db.add(slot)
        slots_created.append(slot)
        current += duration

    await db.flush()

    flat = [_slot_to_dict(s) for s in slots_created]
    return _group_slot_dicts(flat)


async def get_available_slots(
    db: AsyncSession,
    doctor_id: UUID,
    target_date: date,
) -> dict[str, list[dict[str, Any]]]:
    """Active slots for a doctor+date, grouped by time period (Morning / Afternoon / Evening / Night).

    Slots are generated from profile (shift + ``avg_consultation_time``) when none exist yet.
    """
    await _ensure_slots_from_profile(db, doctor_id, target_date)

    result = await db.execute(
        select(Slot).where(
            and_(
                Slot.doctor_id == doctor_id,
                Slot.date == target_date,
                Slot.is_active == True,
            )
        ).order_by(Slot.start_time)
    )
    slots = result.scalars().all()
    slots = _filter_slots_by_ist_availability(list(slots), target_date)
    by_clinic = await _scheduled_break_intervals_by_clinic(db, doctor_id, target_date)
    # Doctor-wide union: same wall-clock break must hide/block slots even if break row clinic_id != slot.clinic_id.
    combined_ranges: list[tuple[time, time]] = []
    for ranges in by_clinic.values():
        combined_ranges.extend(ranges)
    flat: list[dict[str, Any]] = []
    for s in slots:
        d = _slot_to_dict(s)
        during = any(
            _interval_overlaps(s.start_time, s.end_time, b0, b1) for b0, b1 in combined_ranges
        )
        d["during_scheduled_break"] = during
        if during:
            d["available"] = 0
        flat.append(d)
    grouped = _group_slot_dicts(flat)
    # Public/mobile clients: union of break windows (HH:MM) so apps can hide slots even if a proxy strips flags.
    break_windows: list[dict[str, str]] = []
    for b0, b1 in combined_ranges:
        break_windows.append(
            {
                "start_time": b0.strftime("%H:%M"),
                "end_time": b1.strftime("%H:%M"),
            }
        )
    grouped["break_windows"] = break_windows
    return grouped


async def delete_slot(db: AsyncSession, doctor: User, slot_id: UUID) -> dict[str, Any]:
    """Doctor deactivates a slot (soft delete)."""
    result = await db.execute(
        select(Slot).where(and_(Slot.id == slot_id, Slot.doctor_id == doctor.id))
    )
    slot = result.scalar_one_or_none()
    if slot is None:
        raise SlotNotFoundError()

    slot.is_active = False
    return {"slot_id": str(slot.id), "status": "deactivated"}


def _slot_to_dict(slot: Slot) -> dict[str, Any]:
    tp = _time_period_for_start(slot.start_time)
    return {
        "id": str(slot.id),
        "doctor_id": str(slot.doctor_id),
        "clinic_id": str(slot.clinic_id),
        "date": slot.date.isoformat(),
        "start_time": slot.start_time.isoformat(),
        "end_time": slot.end_time.isoformat(),
        "slot_duration": slot.slot_duration,
        "time_period": tp,
        "max_patients": slot.max_patients,
        "booked_count": slot.booked_count,
        "available": slot.max_patients - slot.booked_count,
        "is_active": slot.is_active,
    }
