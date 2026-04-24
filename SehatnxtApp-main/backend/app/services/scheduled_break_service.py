"""CRUD for planned doctor breaks (lunch / emergency windows)."""

from __future__ import annotations

from datetime import date, time
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import (
    InsufficientPermissionsError,
    InvalidScheduledBreakError,
    ScheduledBreakNotFoundError,
)
from app.models.clinic import Clinic
from app.models.profile import Profile
from app.models.scheduled_break import DoctorScheduledBreak
from app.models.slot import Slot
from app.models.user import User, UserRole
from app.services.queue_service import _assert_may_access_clinic


def _parse_hhmm(s: str) -> time:
    raw = (s or "").strip()
    parts = raw.replace(".", ":").split(":")
    if len(parts) >= 2:
        h, m = int(parts[0]), int(parts[1])
        return time(h % 24, min(m, 59))
    raise ValueError("Invalid time; use HH:MM")


def _break_to_dict(row: DoctorScheduledBreak) -> dict[str, Any]:
    return {
        "id": str(row.id),
        "clinic_id": str(row.clinic_id),
        "doctor_id": str(row.doctor_id),
        "break_date": row.break_date.isoformat(),
        "start_time": row.start_time.strftime("%H:%M"),
        "end_time": row.end_time.strftime("%H:%M"),
        "reason": row.reason,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


async def _validate_break_aligns_consecutive_slots(
    db: AsyncSession,
    doctor_id: UUID,
    break_date: date,
    st: time,
    en: time,
) -> None:
    """Break window must equal a contiguous run of active slots (first slot start → last slot end)."""
    if st >= en:
        raise InvalidScheduledBreakError("Break end time must be after start time.")
    res = await db.execute(
        select(Slot)
        .where(
            Slot.doctor_id == doctor_id,
            Slot.date == break_date,
            Slot.is_active == True,
        )
        .order_by(Slot.start_time)
    )
    day_slots = list(res.scalars().all())
    if not day_slots:
        raise InvalidScheduledBreakError("No active slots exist for this doctor on that date.")

    idx_start: int | None = None
    idx_end: int | None = None
    for i, sl in enumerate(day_slots):
        if sl.start_time == st:
            idx_start = i
            break
    for i, sl in enumerate(day_slots):
        if sl.end_time == en:
            idx_end = i
    if idx_start is None or idx_end is None:
        raise InvalidScheduledBreakError(
            "Start and end must match real slot boundaries (e.g. first token 09:00–09:10, last 11:00–11:10)."
        )
    if idx_start > idx_end:
        raise InvalidScheduledBreakError("End slot must be the same as or after the start slot in the day.")
    for k in range(idx_start, idx_end):
        if day_slots[k].end_time != day_slots[k + 1].start_time:
            raise InvalidScheduledBreakError("Break must cover consecutive slots with no gaps.")


async def _assert_doctor_at_clinic(db: AsyncSession, doctor_id: UUID, clinic_id: UUID) -> None:
    res = await db.execute(
        select(Profile).where(Profile.id == doctor_id, Profile.clinic_id == clinic_id)
    )
    p = res.scalar_one_or_none()
    if p is None:
        raise InsufficientPermissionsError()


async def create_scheduled_breaks(
    db: AsyncSession,
    actor: User,
    clinic_id: UUID,
    doctor_id: UUID,
    break_date: date,
    slots: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    await _assert_may_access_clinic(db, actor, clinic_id)
    await _assert_doctor_at_clinic(db, doctor_id, clinic_id)

    if actor.role == UserRole.doctor and actor.id != doctor_id:
        ores = await db.execute(select(Clinic.owner_doctor_id).where(Clinic.id == clinic_id))
        owner_id = ores.scalar_one_or_none()
        if owner_id != actor.id:
            raise InsufficientPermissionsError()

    out: list[DoctorScheduledBreak] = []
    for slot in slots:
        st = _parse_hhmm(str(slot.get("start_time", "")))
        en = _parse_hhmm(str(slot.get("end_time", "")))
        await _validate_break_aligns_consecutive_slots(db, doctor_id, break_date, st, en)
        reason_raw = slot.get("reason")
        reason = (reason_raw.strip()[:500] if isinstance(reason_raw, str) and reason_raw.strip() else None)
        row = DoctorScheduledBreak(
            clinic_id=clinic_id,
            doctor_id=doctor_id,
            break_date=break_date,
            start_time=st,
            end_time=en,
            reason=reason,
        )
        db.add(row)
        out.append(row)
    await db.flush()
    return [_break_to_dict(r) for r in out]


async def list_scheduled_breaks(
    db: AsyncSession,
    actor: User,
    clinic_id: UUID,
    break_date: date,
    doctor_id: UUID | None,
) -> list[dict[str, Any]]:
    await _assert_may_access_clinic(db, actor, clinic_id)

    eff_doctor_id = doctor_id
    if actor.role == UserRole.doctor:
        ores = await db.execute(select(Clinic.owner_doctor_id).where(Clinic.id == clinic_id))
        owner_id = ores.scalar_one_or_none()
        if owner_id != actor.id:
            eff_doctor_id = actor.id

    q = select(DoctorScheduledBreak).where(
        DoctorScheduledBreak.clinic_id == clinic_id,
        DoctorScheduledBreak.break_date == break_date,
    )
    if eff_doctor_id is not None:
        q = q.where(DoctorScheduledBreak.doctor_id == eff_doctor_id)
    q = q.order_by(DoctorScheduledBreak.start_time)
    result = await db.execute(q)
    rows = list(result.scalars().all())
    return [_break_to_dict(r) for r in rows]


async def delete_scheduled_break(
    db: AsyncSession,
    actor: User,
    clinic_id: UUID,
    break_id: UUID,
) -> None:
    await _assert_may_access_clinic(db, actor, clinic_id)
    res = await db.execute(
        select(DoctorScheduledBreak).where(
            DoctorScheduledBreak.id == break_id,
            DoctorScheduledBreak.clinic_id == clinic_id,
        )
    )
    row = res.scalar_one_or_none()
    if row is None:
        raise ScheduledBreakNotFoundError()

    if actor.role == UserRole.doctor:
        ores = await db.execute(select(Clinic.owner_doctor_id).where(Clinic.id == clinic_id))
        owner_id = ores.scalar_one_or_none()
        if owner_id != actor.id and row.doctor_id != actor.id:
            raise InsufficientPermissionsError()

    await db.delete(row)
