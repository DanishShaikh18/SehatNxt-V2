"""Clinic service — create clinic, link doctors/receptionists."""

from __future__ import annotations

import math
import re
import secrets
from typing import Any
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import (
    ClinicNotFoundError,
    DoctorAlreadyHasClinicError,
    DoctorAlreadyInClinicError,
    DoctorNotInClinicError,
    InsufficientPermissionsError,
    UserNotFoundError,
)
from app.models.clinic import Clinic
from app.models.profile import Profile
from app.models.user import User, UserRole, UserStatus
from app.schemas.clinic import ClinicCreateRequest, ClinicJoinRequest, MemberActiveRequest


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two WGS84 points (kilometres)."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return r * c


async def _allocate_clinic_code(db: AsyncSession, name: str) -> str:
    """Unique short code for DB NOT NULL + join-by-code flows (max 32 chars)."""
    base = re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")
    base = re.sub(r"-+", "-", base)[:18] or "clinic"
    for _ in range(24):
        suffix = secrets.token_hex(2)
        code = f"{base}-{suffix}"
        if len(code) > 32:
            code = code[:32]
        r = await db.execute(select(Clinic.id).where(Clinic.clinic_code == code))
        if r.scalar_one_or_none() is None:
            return code
    return secrets.token_hex(16)[:32]


async def create_clinic(db: AsyncSession, doctor: User, data: ClinicCreateRequest) -> dict[str, Any]:
    """Doctor creates a clinic and becomes its owner."""
    if doctor.status not in (UserStatus.approved, UserStatus.active):
        raise InsufficientPermissionsError()
    profile = doctor.profile
    if not profile:
        raise DoctorNotInClinicError()

    if profile.clinic_id is not None:
        raise DoctorAlreadyHasClinicError()

    clinic_code = await _allocate_clinic_code(db, data.name)
    clinic = Clinic(
        name=data.name,
        address=data.address,
        phone=data.phone,
        city=data.city,
        state=data.state,
        pincode=data.pincode,
        clinic_code=clinic_code,
        latitude=data.latitude,
        longitude=data.longitude,
        owner_doctor_id=doctor.id,
    )
    db.add(clinic)
    await db.flush()

    # Link the doctor to this clinic
    profile.clinic_id = clinic.id
    profile.is_clinic_owner = True
    profile.is_staff_active = True

    return _clinic_to_dict(clinic, doctor)


async def get_clinic(db: AsyncSession, clinic_id: UUID) -> dict[str, Any]:
    """Fetch a clinic by ID."""
    result = await db.execute(select(Clinic).where(Clinic.id == clinic_id))
    clinic = result.scalar_one_or_none()
    if clinic is None:
        raise ClinicNotFoundError()

    # Get owner info
    owner_result = await db.execute(select(User).where(User.id == clinic.owner_doctor_id))
    owner = owner_result.scalar_one_or_none()

    return _clinic_to_dict(clinic, owner)


async def get_my_clinic(db: AsyncSession, doctor: User) -> dict[str, Any] | None:
    """Get the clinic for the current doctor: linked profile, else owned clinic row.

    Returns ``None`` when no clinic exists (dashboards should show empty state, not 404).
    Mirrors ``enrich_me_response_with_owned_clinic`` without requiring a separate /me call.
    """
    profile = doctor.profile
    if profile and profile.clinic_id is not None:
        return await get_clinic(db, profile.clinic_id)

    result = await db.execute(select(Clinic).where(Clinic.owner_doctor_id == doctor.id).limit(1))
    owned = result.scalar_one_or_none()
    if owned is not None:
        return _clinic_to_dict(owned, doctor)
    return None


def _clinic_to_dict(clinic: Clinic, owner: User | None = None) -> dict[str, Any]:
    data: dict[str, Any] = {
        "id": str(clinic.id),
        "name": clinic.name,
        "address": clinic.address,
        "phone": clinic.phone,
        "city": clinic.city,
        "state": clinic.state,
        "pincode": clinic.pincode,
        "clinic_code": clinic.clinic_code,
        "latitude": clinic.latitude,
        "longitude": clinic.longitude,
        "is_active": clinic.is_active,
        "operational_status": getattr(clinic, "operational_status", "open"),
    }
    if owner:
        data["owner"] = {
            "id": str(owner.id),
            "name": owner.full_name,
        }
    return data


async def search_clinics(db: AsyncSession, q: str) -> list[dict[str, Any]]:
    """Search active clinics by name or city (authenticated)."""
    stmt = select(Clinic).where(Clinic.is_active.is_(True))
    if q and q.strip():
        term = f"%{q.strip()}%"
        stmt = stmt.where(or_(Clinic.name.ilike(term), Clinic.city.ilike(term)))
    stmt = stmt.limit(50)
    result = await db.execute(stmt)
    clinics = result.scalars().all()
    return [_clinic_to_dict(c, None) for c in clinics]


async def list_bookable_doctors(db: AsyncSession, clinic_id: UUID) -> list[dict[str, Any]]:
    """Doctors at a clinic that patients can book (approved/active, staff active)."""
    result = await db.execute(
        select(Clinic).where(Clinic.id == clinic_id, Clinic.is_active.is_(True))
    )
    clinic = result.scalar_one_or_none()
    if clinic is None:
        raise ClinicNotFoundError()

    doc_result = await db.execute(
        select(User)
        .join(Profile, User.id == Profile.id)
        .where(
            Profile.clinic_id == clinic_id,
            Profile.is_staff_active.is_(True),
            Profile.profile_role == UserRole.doctor.value,
            User.role == UserRole.doctor,
            User.status.in_((UserStatus.approved, UserStatus.active)),
        )
    )
    out: list[dict[str, Any]] = []
    for u in doc_result.scalars().unique().all():
        dp = u.profile
        if not dp:
            continue
        out.append(
            {
                "id": str(u.id),
                "full_name": u.full_name,
                "specialization": dp.specialization,
                "qualification": dp.qualification,
                "experience_years": dp.experience_years,
                "registration_number": dp.registration_number,
                "avg_consultation_time": dp.avg_consultation_time,
                "working_days": dp.working_days,
                "daily_schedule": dp.daily_schedule,
                "clinic_id": str(clinic_id),
            }
        )
    return out


async def browse_public_doctors(
    db: AsyncSession,
    q: str = "",
    specialty: str | None = None,
    location: str | None = None,
    lat: float | None = None,
    lng: float | None = None,
) -> list[dict[str, Any]]:
    """All doctors at active clinics — public patient browse (no auth).

    Intentionally does **not** filter on `is_staff_active`: that flag is for clinic-internal
    roster/approval; excluding inactive staff hid legit doctors from discovery. Booking and
    queue flows still enforce staff/active rules where needed.
    """
    stmt = (
        select(User, Profile, Clinic)
        .join(Profile, User.id == Profile.id)
        .join(Clinic, Profile.clinic_id == Clinic.id)
        .where(
            User.role == UserRole.doctor,
            User.status.in_((UserStatus.approved, UserStatus.active)),
            Profile.profile_role == UserRole.doctor.value,
            Profile.is_active.is_(True),
            Profile.clinic_id.isnot(None),
            Clinic.is_active.is_(True),
        )
    )
    if specialty and specialty.strip():
        spec = f"%{specialty.strip()}%"
        stmt = stmt.where(Profile.specialization.ilike(spec))
    if q and q.strip():
        term = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.full_name.ilike(term),
                Profile.specialization.ilike(term),
                Profile.qualification.ilike(term),
                Clinic.name.ilike(term),
                Clinic.city.ilike(term),
            )
        )
    if location and location.strip():
        loc = f"%{location.strip()}%"
        stmt = stmt.where(
            or_(
                Clinic.city.ilike(loc),
                Clinic.state.ilike(loc),
                Clinic.address.ilike(loc),
                Clinic.pincode.ilike(loc),
                Clinic.name.ilike(loc),
            )
        )
    stmt = stmt.order_by(Clinic.name, User.full_name).limit(200)
    result = await db.execute(stmt)
    rows = result.all()
    out: list[dict[str, Any]] = []
    for u, dp, clinic in rows:
        out.append(
            {
                "id": str(u.id),
                "full_name": u.full_name,
                "specialization": dp.specialization,
                "qualification": dp.qualification,
                "experience_years": dp.experience_years,
                "registration_number": dp.registration_number,
                "avg_consultation_time": dp.avg_consultation_time,
                "working_days": dp.working_days,
                "daily_schedule": dp.daily_schedule,
                "clinic_id": str(clinic.id),
                "is_verified": u.status in (UserStatus.approved, UserStatus.active),
                "clinic": {
                    "id": str(clinic.id),
                    "name": clinic.name,
                    "address": clinic.address,
                    "city": clinic.city,
                    "state": clinic.state,
                    "pincode": clinic.pincode,
                    "latitude": clinic.latitude,
                    "longitude": clinic.longitude,
                },
            }
        )
    sort_lat: float | None = None
    sort_lng: float | None = None
    if lat is not None and lng is not None:
        try:
            sort_lat, sort_lng = float(lat), float(lng)
        except (TypeError, ValueError):
            sort_lat, sort_lng = None, None
    if sort_lat is not None and sort_lng is not None:

        def _dist_key(item: dict[str, Any]) -> float:
            c = item.get("clinic") or {}
            la, lo = c.get("latitude"), c.get("longitude")
            if la is None or lo is None:
                return 9e9
            try:
                return _haversine_km(sort_lat, sort_lng, float(la), float(lo))
            except (TypeError, ValueError):
                return 9e9

        out.sort(key=_dist_key)
    return out


async def get_public_doctor_by_id(db: AsyncSession, doctor_id: UUID) -> dict[str, Any] | None:
    """Single doctor for patient profile / deep links (same shape as browse rows)."""
    stmt = (
        select(User, Profile, Clinic)
        .join(Profile, User.id == Profile.id)
        .join(Clinic, Profile.clinic_id == Clinic.id)
        .where(
            User.id == doctor_id,
            User.role == UserRole.doctor,
            User.status.in_((UserStatus.approved, UserStatus.active)),
            Profile.profile_role == UserRole.doctor.value,
            Profile.is_active.is_(True),
            Profile.clinic_id.isnot(None),
            Clinic.is_active.is_(True),
        )
        .limit(1)
    )
    result = await db.execute(stmt)
    row = result.one_or_none()
    if row is None:
        return None
    u, dp, clinic = row
    return {
        "id": str(u.id),
        "full_name": u.full_name,
        "specialization": dp.specialization,
        "qualification": dp.qualification,
        "experience_years": dp.experience_years,
        "registration_number": dp.registration_number,
        "avg_consultation_time": dp.avg_consultation_time,
        "working_days": dp.working_days,
        "daily_schedule": dp.daily_schedule,
        "clinic_id": str(clinic.id),
        "is_verified": u.status in (UserStatus.approved, UserStatus.active),
        "clinic": {
            "id": str(clinic.id),
            "name": clinic.name,
            "address": clinic.address,
            "city": clinic.city,
            "state": clinic.state,
            "pincode": clinic.pincode,
            "latitude": clinic.latitude,
            "longitude": clinic.longitude,
        },
    }


async def join_clinic(db: AsyncSession, user: User, data: ClinicJoinRequest) -> dict[str, Any]:
    """Associate a doctor or receptionist with an existing clinic (not owner)."""
    if user.role == UserRole.doctor:
        if not user.profile:
            raise InsufficientPermissionsError()
        profile = user.profile
        if profile.clinic_id is not None:
            raise DoctorAlreadyInClinicError()

        result = await db.execute(
            select(Clinic).where(Clinic.id == data.clinic_id, Clinic.is_active.is_(True))
        )
        clinic = result.scalar_one_or_none()
        if clinic is None:
            raise ClinicNotFoundError()

        profile.clinic_id = data.clinic_id
        profile.is_clinic_owner = False
        profile.is_staff_active = False  # main doctor must activate via PATCH .../members/.../active
        if data.working_days:
            profile.working_days = list(data.working_days)

        await db.flush()
        return await get_clinic(db, data.clinic_id)

    if user.role == UserRole.receptionist:
        if not user.profile:
            raise InsufficientPermissionsError()
        profile = user.profile
        if profile.clinic_id is not None:
            raise DoctorAlreadyInClinicError()

        result = await db.execute(
            select(Clinic).where(Clinic.id == data.clinic_id, Clinic.is_active.is_(True))
        )
        clinic = result.scalar_one_or_none()
        if clinic is None:
            raise ClinicNotFoundError()

        profile.clinic_id = data.clinic_id
        profile.is_clinic_owner = False
        profile.is_staff_active = False

        await db.flush()
        return await get_clinic(db, data.clinic_id)

    raise InsufficientPermissionsError()


async def join_clinic_by_code(db: AsyncSession, user: User, code: str) -> None:
    """Receptionist links profile to a clinic using its short invite code."""
    if user.role != UserRole.receptionist or not user.profile:
        raise InsufficientPermissionsError()

    profile = user.profile
    if profile.clinic_id is not None:
        raise DoctorAlreadyInClinicError()

    norm = (code or "").strip()
    if len(norm) < 3:
        raise ClinicNotFoundError()

    result = await db.execute(
        select(Clinic).where(
            func.lower(Clinic.clinic_code) == norm.lower(),
            Clinic.is_active.is_(True),
        )
    )
    clinic = result.scalar_one_or_none()
    if clinic is None:
        raise ClinicNotFoundError()

    profile.clinic_id = clinic.id
    profile.is_clinic_owner = False
    profile.is_staff_active = False
    await db.flush()


async def _ensure_clinic_owner(db: AsyncSession, actor: User, clinic_id: UUID) -> None:
    if actor.role != UserRole.doctor or not actor.profile:
        raise InsufficientPermissionsError()
    p = actor.profile
    if p.clinic_id != clinic_id or not p.is_clinic_owner:
        raise InsufficientPermissionsError()


async def _ensure_clinic_roster_readable(db: AsyncSession, actor: User, clinic_id: UUID) -> None:
    """Clinic owner doctors and receptionists may read the on-clinic roster (e.g. queue staff list)."""
    if not actor.profile:
        raise InsufficientPermissionsError()
    p = actor.profile
    if p.clinic_id != clinic_id:
        raise InsufficientPermissionsError()
    if actor.role == UserRole.doctor and p.is_clinic_owner:
        return
    if actor.role == UserRole.receptionist:
        return
    raise InsufficientPermissionsError()


async def list_clinic_members(db: AsyncSession, actor: User, clinic_id: UUID) -> dict[str, Any]:
    await _ensure_clinic_roster_readable(db, actor, clinic_id)

    doc_result = await db.execute(
        select(User)
        .options(selectinload(User.profile))
        .join(Profile, User.id == Profile.id)
        .where(
            Profile.clinic_id == clinic_id,
            Profile.profile_role == UserRole.doctor.value,
        )
    )
    doctors_out: list[dict[str, Any]] = []
    for u in doc_result.scalars().unique().all():
        dp = u.profile
        if not dp:
            continue
        doctors_out.append(
            {
                "id": str(u.id),
                "kind": "doctor",
                "name": u.full_name,
                "role": dp.specialization,
                "active": dp.is_staff_active,
                "is_owner": dp.is_clinic_owner,
            }
        )

    rec_result = await db.execute(
        select(User)
        .options(selectinload(User.profile))
        .join(Profile, User.id == Profile.id)
        .where(
            Profile.clinic_id == clinic_id,
            Profile.profile_role == UserRole.receptionist.value,
        )
    )
    receptionists_out: list[dict[str, Any]] = []
    for u in rec_result.scalars().unique().all():
        rp = u.profile
        if not rp:
            continue
        receptionists_out.append(
            {
                "id": str(u.id),
                "kind": "receptionist",
                "name": u.full_name,
                "role": "Receptionist",
                "active": rp.is_staff_active,
            }
        )

    return {"doctors": doctors_out, "receptionists": receptionists_out}


async def list_pending_clinic_members(db: AsyncSession, actor: User, clinic_id: UUID) -> dict[str, Any]:
    """Staff not yet activated by the owner (join requests)."""
    await _ensure_clinic_owner(db, actor, clinic_id)

    doc_result = await db.execute(
        select(User)
        .join(Profile, User.id == Profile.id)
        .where(
            Profile.clinic_id == clinic_id,
            Profile.profile_role == UserRole.doctor.value,
            Profile.is_staff_active.is_(False),
            Profile.is_clinic_owner.is_(False),
        )
    )
    doctors_out: list[dict[str, Any]] = []
    for u in doc_result.scalars().unique().all():
        dp = u.profile
        if not dp:
            continue
        doctors_out.append(
            {
                "id": str(u.id),
                "kind": "doctor",
                "name": u.full_name,
                "email": u.email,
                "role": dp.specialization,
                "active": dp.is_staff_active,
                "is_owner": dp.is_clinic_owner,
            }
        )

    rec_result = await db.execute(
        select(User)
        .join(Profile, User.id == Profile.id)
        .where(
            Profile.clinic_id == clinic_id,
            Profile.profile_role == UserRole.receptionist.value,
            Profile.is_staff_active.is_(False),
        )
    )
    receptionists_out: list[dict[str, Any]] = []
    for u in rec_result.scalars().unique().all():
        rp = u.profile
        if not rp:
            continue
        receptionists_out.append(
            {
                "id": str(u.id),
                "kind": "receptionist",
                "name": u.full_name,
                "email": u.email,
                "role": "Receptionist",
                "active": rp.is_staff_active,
            }
        )

    return {"doctors": doctors_out, "receptionists": receptionists_out}


async def set_clinic_member_active(
    db: AsyncSession,
    actor: User,
    clinic_id: UUID,
    member_user_id: UUID,
    body: MemberActiveRequest,
) -> dict[str, Any]:
    await _ensure_clinic_owner(db, actor, clinic_id)

    result = await db.execute(select(User).where(User.id == member_user_id))
    member = result.scalar_one_or_none()
    if member is None:
        raise UserNotFoundError()

    if member.role == UserRole.doctor and member.profile:
        dp = member.profile
        if dp.clinic_id != clinic_id:
            raise UserNotFoundError()
        if dp.is_clinic_owner and not body.active:
            raise InsufficientPermissionsError()
        dp.is_staff_active = body.active
    elif member.role == UserRole.receptionist and member.profile:
        rp = member.profile
        if rp.clinic_id != clinic_id:
            raise UserNotFoundError()
        rp.is_staff_active = body.active
    else:
        raise UserNotFoundError()

    await db.flush()
    return {"user_id": str(member_user_id), "active": body.active}
