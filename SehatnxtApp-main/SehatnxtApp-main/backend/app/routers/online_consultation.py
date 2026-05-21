"""Online consultation router — manages slots, appointments, and Daily.co integration."""

import enum
import uuid
import time as time_module
from datetime import date, datetime, time, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_role, resolve_doctor_id_path, get_current_user
from app.core.exceptions import AppException
from app.core.responses import success_response
from app.models.user import User, UserRole
from app.models.online_consultation import OnlineSlot, OnlineAppointment, OnlineAppointmentStatus


router = APIRouter(tags=["Online Consultation"])


# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Schemas
# ──────────────────────────────────────────────────────────────────────────────

class OnlineSlotCreate(BaseModel):
    clinic_id: UUID
    date: date
    start_time: time
    end_time: time
    duration_minutes: int = Field(..., ge=1, le=120)


class OnlineAppointmentCreate(BaseModel):
    slot_id: UUID


# ──────────────────────────────────────────────────────────────────────────────
# Serialization Helpers
# ──────────────────────────────────────────────────────────────────────────────

def slot_to_dict(slot: OnlineSlot, is_booked: bool = False) -> dict:
    return {
        "id": str(slot.id),
        "doctor_id": str(slot.doctor_id),
        "clinic_id": str(slot.clinic_id),
        "date": slot.date.isoformat(),
        "start_time": slot.start_time.isoformat() if slot.start_time else None,
        "end_time": slot.end_time.isoformat() if slot.end_time else None,
        "duration_minutes": slot.duration_minutes,
        "is_active": slot.is_active,
        "is_booked": is_booked,
        "created_at": slot.created_at.isoformat() if slot.created_at else None,
        "updated_at": slot.updated_at.isoformat() if slot.updated_at else None,
    }


def appointment_to_dict(appt: OnlineAppointment) -> dict:
    return {
        "id": str(appt.id),
        "slot_id": str(appt.slot_id),
        "doctor_id": str(appt.doctor_id),
        "patient_id": str(appt.patient_id),
        "scheduled_at": appt.scheduled_at.isoformat() if appt.scheduled_at else None,
        "status": appt.status.value,
        "daily_room_url": appt.daily_room_url,
        "daily_room_name": appt.daily_room_name,
        "created_at": appt.created_at.isoformat() if appt.created_at else None,
        "updated_at": appt.updated_at.isoformat() if appt.updated_at else None,
    }


# ──────────────────────────────────────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────────────────────────────────────

# 1. POST /online-slots — doctor creates a slot
@router.post("/online-slots", status_code=status.HTTP_201_CREATED)
@router.post("/api/v1/online-slots", status_code=status.HTTP_201_CREATED)
async def create_online_slot(
    data: OnlineSlotCreate,
    doctor: User = Depends(require_role("doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Doctor creates an online consultation time slot."""
    slot = OnlineSlot(
        doctor_id=doctor.id,
        clinic_id=data.clinic_id,
        date=data.date,
        start_time=data.start_time,
        end_time=data.end_time,
        duration_minutes=data.duration_minutes,
        is_active=True,
    )
    db.add(slot)
    await db.commit()
    await db.refresh(slot)
    
    return success_response(
        message="Online consultation slot created successfully",
        data=slot_to_dict(slot),
    )


# 2. GET /online-slots/{doctor_id} — returns active slots with is_booked
@router.get("/online-slots/{doctor_id}")
@router.get("/api/v1/online-slots/{doctor_id}")
async def get_online_slots(
    doctor_id: UUID = Depends(resolve_doctor_id_path),
    db: AsyncSession = Depends(get_db),
):
    """Returns active, upcoming online slots for a doctor with an `is_booked` flag."""
    stmt = (
        select(OnlineSlot, OnlineAppointment)
        .outerjoin(
            OnlineAppointment,
            (OnlineSlot.id == OnlineAppointment.slot_id) & (OnlineAppointment.status != OnlineAppointmentStatus.cancelled)
        )
        .where(
            (OnlineSlot.doctor_id == doctor_id) &
            (OnlineSlot.is_active == True) &
            (OnlineSlot.date >= func.current_date())
        )
        .order_by(OnlineSlot.date.asc(), OnlineSlot.start_time.asc())
    )
    result = await db.execute(stmt)
    rows = result.all()
    
    slots_data = []
    for slot, appt in rows:
        is_booked = appt is not None
        slots_data.append(slot_to_dict(slot, is_booked=is_booked))
        
    return success_response(
        message="Available slots fetched successfully",
        data=slots_data,
    )


# 3. POST /online-appointments — patient books a slot
@router.post("/online-appointments", status_code=status.HTTP_201_CREATED)
@router.post("/api/v1/online-appointments", status_code=status.HTTP_201_CREATED)
async def create_online_appointment(
    data: OnlineAppointmentCreate,
    patient: User = Depends(require_role("patient")),
    db: AsyncSession = Depends(get_db),
):
    """Patient books an online time slot and spins up a Daily.co video room."""
    # A. Verify the slot exists and is active
    slot = await db.scalar(
        select(OnlineSlot).where((OnlineSlot.id == data.slot_id) & (OnlineSlot.is_active == True))
    )
    if not slot:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Slot not found",
            error_code="NOT_FOUND",
            detail="The requested slot is either inactive or does not exist."
        )

    # B. Verify the slot is not already booked
    existing_appt = await db.scalar(
        select(OnlineAppointment).where(
            (OnlineAppointment.slot_id == data.slot_id) & 
            (OnlineAppointment.status != OnlineAppointmentStatus.cancelled)
        )
    )
    if existing_appt:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Slot unavailable",
            error_code="SLOT_ALREADY_BOOKED",
            detail="This slot has already been booked by another patient."
        )

    # C. Generate unique room name and call Daily.co
    room_name = f"room-{str(data.slot_id)}-{int(time_module.time())}"
    try:
        from app.utils.daily_utility import create_daily_room
        daily_room = await create_daily_room(room_name)
    except Exception as daily_error:
        raise AppException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            message="Video room creation failed",
            error_code="PROVIDER_ERROR",
            detail=str(daily_error) or "Could not spin up Daily.co consultation room."
        )

    # D. Construct scheduled_at timestamp
    scheduled_at = datetime.combine(slot.date, slot.start_time).replace(tzinfo=timezone.utc)

    # E. Create Online Appointment
    appt = OnlineAppointment(
        slot_id=slot.id,
        doctor_id=slot.doctor_id,
        patient_id=patient.id,
        scheduled_at=scheduled_at,
        status=OnlineAppointmentStatus.booked,
        daily_room_url=daily_room["url"],
        daily_room_name=daily_room["name"]
    )
    db.add(appt)
    await db.commit()
    await db.refresh(appt)

    return success_response(
        message="Online consultation booked successfully",
        data=appointment_to_dict(appt),
    )


# 4. GET /online-appointments/mine — returns user's appointments with details
@router.get("/online-appointments/mine")
@router.get("/api/v1/online-appointments/mine")
async def get_my_online_appointments(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Returns the online appointments associated with the logged-in patient or doctor."""
    if current_user.role == UserRole.doctor:
        stmt = (
            select(OnlineAppointment, User, OnlineSlot)
            .join(User, OnlineAppointment.patient_id == User.id)
            .join(OnlineSlot, OnlineAppointment.slot_id == OnlineSlot.id)
            .where(OnlineAppointment.doctor_id == current_user.id)
            .order_by(OnlineAppointment.scheduled_at.desc())
        )
    elif current_user.role == UserRole.patient:
        stmt = (
            select(OnlineAppointment, User, OnlineSlot)
            .join(User, OnlineAppointment.doctor_id == User.id)
            .join(OnlineSlot, OnlineAppointment.slot_id == OnlineSlot.id)
            .where(OnlineAppointment.patient_id == current_user.id)
            .order_by(OnlineAppointment.scheduled_at.desc())
        )
    else:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            message="Access denied",
            error_code="FORBIDDEN",
            detail="Only doctors and patients have consultations to view."
        )

    result = await db.execute(stmt)
    rows = result.all()

    appts_data = []
    for appt, user, slot in rows:
        d = appointment_to_dict(appt)
        if current_user.role == UserRole.doctor:
            d["patient_name"] = user.full_name
        else:
            d["doctor_name"] = user.full_name
        
        # Include slot details
        d["slot_date"] = slot.date.isoformat()
        d["slot_start_time"] = slot.start_time.isoformat() if slot.start_time else None
        d["slot_end_time"] = slot.end_time.isoformat() if slot.end_time else None
        appts_data.append(d)

    return success_response(
        message="Your online appointments fetched successfully",
        data=appts_data,
    )


# 5. PATCH /online-appointments/{id}/complete — doctor marks complete
@router.patch("/online-appointments/{id}/complete")
@router.patch("/api/v1/online-appointments/{id}/complete")
async def complete_online_appointment(
    id: UUID,
    doctor: User = Depends(require_role("doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Doctor marks the online appointment as completed."""
    appt = await db.scalar(
        select(OnlineAppointment).where(
            (OnlineAppointment.id == id) & 
            (OnlineAppointment.doctor_id == doctor.id)
        )
    )
    if not appt:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Appointment not found",
            error_code="NOT_FOUND_OR_UNAUTHORIZED",
            detail="No matching appointment was found, or you are not authorized to edit this consultation."
        )

    appt.status = OnlineAppointmentStatus.completed
    await db.commit()
    await db.refresh(appt)

    return success_response(
        message="Online consultation marked as completed",
        data=appointment_to_dict(appt),
    )
