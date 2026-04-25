"""Appointment table reads — dashboard counts using indexed ``clinic_id`` + ``appointment_date``."""

from __future__ import annotations

import logging
from datetime import date
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import ProgrammingError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.appointment import Appointment

logger = logging.getLogger(__name__)

_CANCELLED = "cancelled"


async def count_non_cancelled_for_clinic_on_date(
    db: AsyncSession,
    clinic_id: UUID,
    target_date: date,
) -> int:
    """
    Count appointments for a clinic on ``appointment_date`` (excludes cancelled).

    Uses equality on ``clinic_id`` and ``appointment_date`` so Postgres can use
    ``ix_appointments_clinic_appointment_date`` when present.
    """
    try:
        q = (
            select(func.count())
            .select_from(Appointment)
            .where(
                Appointment.clinic_id == clinic_id,
                Appointment.appointment_date == target_date,
                Appointment.status != _CANCELLED,
            )
        )
        n = await db.scalar(q)
        return int(n or 0)
    except ProgrammingError as e:
        logger.warning("appointments count skipped (table or column missing): %s", e)
        return 0
