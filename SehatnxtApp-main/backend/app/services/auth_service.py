"""Auth service — business logic for registration, login, token management."""

from __future__ import annotations

from datetime import timedelta
import secrets
from typing import Any
import uuid
from uuid import UUID

import httpx
import redis.asyncio as aioredis
from jose import JWTError
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.core.exceptions import (
    AccountNotApprovedError,
    ClinicNotFoundError,
    DuplicateEmailError,
    InvalidCredentialsError,
    RegistrationConflictError,
    SupabaseTokenInvalidError,
    TokenBlacklistedError,
    TokenExpiredError,
    UserNotFoundError,
)
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.clinic import Clinic
from app.models.profile import Profile
from app.models.user import User, UserRole, UserStatus
from app.schemas.auth import (
    DoctorRegisterRequest,
    PatientRegisterRequest,
    ReceptionistRegisterRequest,
    UserUpdateRequest,
)

settings = get_settings()


# ──────────────────── helpers ────────────────────

def _normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def _display_name_from_supabase_user(body: dict[str, Any]) -> str:
    meta = body.get("user_metadata")
    if not isinstance(meta, dict):
        meta = {}
    raw = meta.get("full_name") or meta.get("name") or meta.get("given_name")
    name = str(raw).strip() if raw else ""
    if name:
        return name[:255]
    email = _normalize_email(str(body.get("email") or ""))
    local = email.split("@", 1)[0] if email else ""
    return (local or "Patient")[:255]


async def _fetch_user_by_email_or_supabase_id(
    db: AsyncSession,
    email: str,
    supabase_user_id: UUID,
) -> User | None:
    result = await db.execute(
        select(User)
        .options(selectinload(User.profile))
        .where(or_(func.lower(User.email) == email, User.id == supabase_user_id))
    )
    rows = result.scalars().all()
    if not rows:
        return None
    if len(rows) == 1:
        return rows[0]
    # Prefer row whose id matches Supabase auth user (trigger may have inserted by id)
    for u in rows:
        if u.id == supabase_user_id:
            return u
    return rows[0]


async def _load_or_create_user_for_supabase_exchange(
    db: AsyncSession,
    body: dict[str, Any],
    email: str,
) -> User:
    """Match existing staff/patient by email, or create a **patient** row keyed by Supabase ``auth.users.id``."""
    result = await db.execute(
        select(User)
        .options(selectinload(User.profile))
        .where(func.lower(User.email) == email)
    )
    user = result.scalar_one_or_none()
    if user is not None:
        return user

    sub_raw = body.get("id")
    try:
        supa_id = UUID(str(sub_raw))
    except (ValueError, TypeError) as e:
        raise SupabaseTokenInvalidError(detail="Supabase /user response had no valid user id") from e

    result = await db.execute(
        select(User)
        .options(selectinload(User.profile))
        .where(User.id == supa_id)
    )
    user = result.scalar_one_or_none()
    if user is not None:
        return user

    full_name = _display_name_from_supabase_user(body)
    placeholder_pwd = hash_password(f"oauth-supabase|{secrets.token_urlsafe(32)}")
    new_user = User(
        id=supa_id,
        full_name=full_name,
        email=email,
        phone="",
        hashed_password=placeholder_pwd,
        role=UserRole.patient,
        status=UserStatus.active,
    )
    db.add(new_user)
    try:
        await db.flush()
    except IntegrityError as e:
        await db.rollback()
        user = await _fetch_user_by_email_or_supabase_id(db, email, supa_id)
        if user is None:
            _raise_registration_integrity(e)
        return user

    return new_user


async def _check_duplicate_email(db: AsyncSession, email: str) -> None:
    norm = _normalize_email(email)
    result = await db.execute(select(User).where(func.lower(User.email) == norm))
    if result.scalar_one_or_none() is not None:
        raise DuplicateEmailError()


async def _check_duplicate_registration_number(db: AsyncSession, registration_number: str) -> None:
    """Avoid opaque IntegrityError when DB enforces unique medical council numbers."""
    rn = (registration_number or "").strip()
    if not rn:
        return
    result = await db.execute(select(Profile.id).where(Profile.registration_number == rn))
    if result.scalar_one_or_none() is not None:
        raise RegistrationConflictError(
            "This medical council registration number is already registered. "
            "Use Login if this is your account, or use a different registration number."
        )


def _raise_registration_integrity(exc: IntegrityError) -> None:
    """Map asyncpg IntegrityError to a clear REGISTRATION_CONFLICT (FK / unique)."""
    orig = str(getattr(exc, "orig", None) or exc)
    low = orig.lower()
    hint = ""
    if "profiles_id_fkey" in orig or "auth.users" in orig:
        hint = (
            " If you use Supabase: ensure `profiles.id` references `public.users(id)` — "
            "run `backend/scripts/fix_profiles_fk_public_users.sql`, then retry."
        )
    elif "registration_number" in low:
        hint = " Try another registration number or sign in if you already registered."
    elif "phone" in low and ("unique" in low or "duplicate" in low):
        hint = " This phone number is already registered."
    elif "email" in low and ("unique" in low or "duplicate" in low):
        hint = " This email is already registered — use Login."
    raise RegistrationConflictError(orig + hint) from exc


def _user_token_subject(user: User) -> dict[str, Any]:
    return {"sub": str(user.id), "role": user.role.value}


async def _store_refresh_token(redis: aioredis.Redis, jti: str, user_id: str) -> None:
    """Store the refresh token jti in Redis with an expiry matching the token lifetime."""
    ttl = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    await redis.set(f"refresh:{jti}", user_id, ex=int(ttl.total_seconds()))


async def _is_token_blacklisted(redis: aioredis.Redis, jti: str) -> bool:
    return await redis.exists(f"blacklist:{jti}") > 0


async def _blacklist_token(redis: aioredis.Redis, jti: str) -> None:
    ttl = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    await redis.set(f"blacklist:{jti}", "1", ex=int(ttl.total_seconds()))
    # Also remove from active refresh tokens
    await redis.delete(f"refresh:{jti}")


# ──────────────────── registration ────────────────────

async def register_doctor(db: AsyncSession, data: DoctorRegisterRequest) -> dict[str, Any]:
    """Create User then Profile with the **same** primary key.

    Generate `user_id` once here so Profile never uses a different UUID than User (avoids FK errors
    when ORM default timing differs from flush).
    """
    await _check_duplicate_email(db, data.email)
    await _check_duplicate_registration_number(db, data.registration_number)
    email_norm = _normalize_email(data.email)

    user_id = uuid.uuid4()
    user = User(
        id=user_id,
        full_name=data.full_name,
        email=email_norm,
        phone=data.phone,
        hashed_password=hash_password(data.password),
        role=UserRole.doctor,
        status=UserStatus.pending,
    )
    db.add(user)
    try:
        await db.flush()
    except IntegrityError as e:
        _raise_registration_integrity(e)

    profile = Profile(
        id=user_id,
        profile_role=UserRole.doctor.value,
        registration_number=data.registration_number,
        registration_year=data.registration_year,
        qualification=data.qualification,
        specialization=data.specialization,
        experience_years=data.experience_years,
        avg_consultation_time=data.avg_consultation_time,
        working_days=data.working_days,
        daily_schedule=[s.model_dump() for s in data.daily_schedule],
    )
    db.add(profile)
    try:
        await db.flush()
    except IntegrityError as e:
        _raise_registration_integrity(e)

    return {
        "user_id": str(user.id),
        "name": user.full_name,
        "email": user.email,
        "status": user.status.value,
    }


async def register_receptionist(db: AsyncSession, data: ReceptionistRegisterRequest) -> dict[str, Any]:
    """Same as register_doctor: one shared `user_id` for User and Profile."""
    await _check_duplicate_email(db, data.email)
    email_norm = _normalize_email(data.email)

    if data.clinic_id is not None:
        r = await db.execute(
            select(Clinic.id).where(Clinic.id == data.clinic_id, Clinic.is_active.is_(True))
        )
        if r.scalar_one_or_none() is None:
            raise ClinicNotFoundError()

    user_id = uuid.uuid4()
    user = User(
        id=user_id,
        full_name=data.full_name,
        email=email_norm,
        phone=data.phone,
        hashed_password=hash_password(data.password),
        role=UserRole.receptionist,
        status=UserStatus.pending,
    )
    db.add(user)
    await db.flush()

    staff_active = data.clinic_id is not None
    profile = Profile(
        id=user_id,
        profile_role=UserRole.receptionist.value,
        clinic_id=data.clinic_id,
        is_staff_active=staff_active,
    )
    db.add(profile)
    await db.flush()

    return {
        "user_id": str(user.id),
        "name": user.full_name,
        "email": user.email,
        "clinic_id": str(data.clinic_id) if data.clinic_id is not None else None,
        "status": user.status.value,
    }


async def register_patient(db: AsyncSession, data: PatientRegisterRequest) -> dict[str, Any]:
    await _check_duplicate_email(db, data.email)
    email_norm = _normalize_email(data.email)

    user_id = uuid.uuid4()
    user = User(
        id=user_id,
        full_name=data.full_name,
        email=email_norm,
        phone=data.phone,
        hashed_password=hash_password(data.password),
        role=UserRole.patient,
        status=UserStatus.active,
    )
    db.add(user)
    await db.flush()

    return {
        "user_id": str(user.id),
        "name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "status": user.status.value,
    }


# ──────────────────── login ────────────────────


def _assert_user_eligible_for_session(user: User) -> None:
    """Same status rules as password login (no password check)."""
    if user.role == UserRole.patient:
        if user.status != UserStatus.active:
            raise AccountNotApprovedError(user.status.value)
    elif user.role == UserRole.platform_admin:
        if user.status not in (UserStatus.active, UserStatus.approved):
            raise AccountNotApprovedError(user.status.value)
    else:
        if user.status not in (
            UserStatus.pending,
            UserStatus.approved,
            UserStatus.active,
        ):
            raise AccountNotApprovedError(user.status.value)


async def _finalize_login(db: AsyncSession, redis: aioredis.Redis, user: User) -> dict[str, Any]:
    """Issue access/refresh tokens and build the same payload as successful ``login``."""
    _assert_user_eligible_for_session(user)

    token_data = _user_token_subject(user)
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)

    refresh_payload = decode_token(refresh_token)
    await _store_refresh_token(redis, refresh_payload["jti"], str(user.id))

    platform_ok = user.status.value in ("approved", "active")
    user_data: dict[str, Any] = {
        "id": str(user.id),
        "name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "status": user.status.value,
        "is_active": platform_ok,
        "is_platform_verified": platform_ok,
    }

    if user.role == UserRole.doctor and user.profile:
        dp = user.profile
        user_data["clinic_id"] = str(dp.clinic_id) if dp.clinic_id is not None else None
        user_data["is_clinic_owner"] = dp.is_clinic_owner
        user_data["is_owner"] = bool(dp.is_clinic_owner)
        user_data["is_staff_active"] = bool(dp.is_staff_active)
    elif user.role == UserRole.receptionist and user.profile:
        rp = user.profile
        user_data["clinic_id"] = str(rp.clinic_id) if rp.clinic_id is not None else None
        user_data["is_clinic_owner"] = False
        user_data["is_owner"] = False
        user_data["is_staff_active"] = bool(rp.is_staff_active)
    else:
        user_data["clinic_id"] = None
        user_data["is_clinic_owner"] = False
        user_data["is_owner"] = False
        user_data["is_staff_active"] = True

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "role": user.role.value,
        "user": user_data,
    }


async def login(
    db: AsyncSession,
    redis: aioredis.Redis,
    email: str,
    password: str,
) -> dict[str, Any]:
    email_norm = _normalize_email(email)
    result = await db.execute(
        select(User)
        .options(selectinload(User.profile))
        .where(func.lower(User.email) == email_norm)
    )
    user = result.scalar_one_or_none()

    if user is None or not verify_password(password, user.hashed_password):
        raise InvalidCredentialsError()

    return await _finalize_login(db, redis, user)


async def exchange_supabase_session(
    db: AsyncSession,
    redis: aioredis.Redis,
    supabase_access_token: str,
) -> dict[str, Any]:
    """Validate Supabase access token via GoTrue ``/user``, then issue FastAPI JWTs for matching ``users`` row."""
    cfg = get_settings()
    base = (cfg.SUPABASE_URL or "").strip().rstrip("/")
    anon = (cfg.SUPABASE_ANON_KEY or "").strip()
    if not base or not anon:
        raise SupabaseTokenInvalidError(
            detail="Server missing SUPABASE_URL or SUPABASE_ANON_KEY — cannot verify Supabase tokens.",
        )
    url = f"{base}/auth/v1/user"
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            r = await client.get(
                url,
                headers={
                    "Authorization": f"Bearer {supabase_access_token.strip()}",
                    "apikey": anon,
                },
            )
    except httpx.HTTPError as e:
        raise SupabaseTokenInvalidError(detail=str(e)) from e

    if r.status_code != 200:
        raise SupabaseTokenInvalidError(
            detail=f"Supabase /user returned HTTP {r.status_code}",
        )

    try:
        body = r.json()
    except Exception as e:
        raise SupabaseTokenInvalidError(detail="Invalid JSON from Supabase /user") from e

    email = _normalize_email(str(body.get("email") or ""))
    if not email:
        raise SupabaseTokenInvalidError(detail="Supabase /user response had no email")

    user = await _load_or_create_user_for_supabase_exchange(db, body, email)
    return await _finalize_login(db, redis, user)


# ──────────────────── refresh ────────────────────

async def refresh_access_token(
    redis: aioredis.Redis,
    refresh_token: str,
) -> dict[str, Any]:
    try:
        payload = decode_token(refresh_token)
    except JWTError:
        raise TokenExpiredError()

    if payload.get("type") != "refresh":
        raise InvalidCredentialsError()

    jti = payload.get("jti")
    if jti is None:
        raise InvalidCredentialsError()

    if await _is_token_blacklisted(redis, jti):
        raise TokenBlacklistedError()

    # Issue a new access token
    new_access = create_access_token({"sub": payload["sub"], "role": payload["role"]})
    return {
        "access_token": new_access,
        "token_type": "bearer",
    }


# ──────────────────── logout ────────────────────

async def logout(redis: aioredis.Redis, refresh_token: str) -> None:
    try:
        payload = decode_token(refresh_token)
    except JWTError:
        # Even if the token is invalid/expired, treat logout as successful
        return

    jti = payload.get("jti")
    if jti:
        await _blacklist_token(redis, jti)


# ──────────────────── me ────────────────────


async def enrich_me_response_with_owned_clinic(
    db: AsyncSession, user: User, data: dict[str, Any]
) -> dict[str, Any]:
    """If `profiles.clinic_id` is NULL but this user owns a clinic row, expose that id.

    Fixes dashboards when DB drifted (clinics.owner_doctor_id set but profile.clinic_id not).
    Does not write to DB — run `scripts/verify_and_fix_clinic_links.sql` to persist fixes.
    """
    if user.role != UserRole.doctor:
        return data
    cid = data.get("clinic_id")
    if cid is not None:
        return data
    res = await db.execute(select(Clinic.id).where(Clinic.owner_doctor_id == user.id).limit(1))
    row = res.first()
    if row is None:
        return data
    owned_id = row[0]
    data["clinic_id"] = str(owned_id)
    data["is_clinic_approved"] = True
    data["is_clinic_owner"] = True
    data["is_owner"] = True
    dp = data.get("doctor_profile")
    if isinstance(dp, dict):
        dp["clinic_id"] = str(owned_id)
        dp["is_clinic_owner"] = True
        data["doctor_profile"] = dp
    return data


def build_me_response(user: User) -> dict[str, Any]:
    """Build the /me response tailored to the user's role."""
    platform_ok = user.status.value in ("approved", "active")
    data: dict[str, Any] = {
        "id": str(user.id),
        "name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role.value,
        "status": user.status.value,
        "is_active": platform_ok,
        "is_platform_verified": platform_ok,
    }

    if user.role == UserRole.doctor and user.profile:
        p = user.profile
        data["clinic_id"] = str(p.clinic_id) if p.clinic_id is not None else None
        data["is_clinic_owner"] = bool(p.is_clinic_owner)
        data["is_owner"] = bool(p.is_clinic_owner)
        data["is_staff_active"] = bool(p.is_staff_active)
        data["is_clinic_approved"] = p.clinic_id is not None
        data["doctor_profile"] = {
            "registration_number": p.registration_number,
            "registration_year": p.registration_year,
            "qualification": p.qualification,
            "specialization": p.specialization,
            "experience_years": p.experience_years,
            "avg_consultation_time": p.avg_consultation_time,
            "working_days": p.working_days,
            "daily_schedule": p.daily_schedule,
            "clinic_id": str(p.clinic_id) if p.clinic_id is not None else None,
            "is_clinic_owner": p.is_clinic_owner,
            "is_staff_active": p.is_staff_active,
        }

    if user.role == UserRole.receptionist and user.profile:
        rp = user.profile
        data["clinic_id"] = str(rp.clinic_id) if rp.clinic_id is not None else None
        data["is_clinic_approved"] = rp.clinic_id is not None
        data["is_owner"] = False
        data["is_staff_active"] = bool(rp.is_staff_active)
        data["receptionist_profile"] = {
            "clinic_id": str(rp.clinic_id) if rp.clinic_id is not None else None,
            "is_staff_active": rp.is_staff_active,
        }

    return data


async def update_me(db: AsyncSession, user: User, data: UserUpdateRequest) -> dict[str, Any]:
    """Apply partial profile updates (user + doctor_profile when applicable)."""
    if data.full_name is not None:
        user.full_name = data.full_name
    if data.phone is not None:
        user.phone = data.phone

    if user.role == UserRole.doctor and user.profile:
        dp = user.profile
        if data.specialization is not None:
            dp.specialization = data.specialization
        if data.qualification is not None:
            dp.qualification = data.qualification
        if data.experience_years is not None:
            dp.experience_years = data.experience_years
        if data.avg_consultation_time is not None:
            dp.avg_consultation_time = data.avg_consultation_time
        # bio: add column later; ignored for now

    await db.flush()
    await db.refresh(user)
    out = build_me_response(user)
    return await enrich_me_response_with_owned_clinic(db, user, out)


# ──────────────────── admin: doctor management ────────────────────

async def list_doctors(
    db: AsyncSession,
    status_filter: str | None = None,
) -> list[dict[str, Any]]:
    query = (
        select(User)
        .options(selectinload(User.profile))
        .where(User.role == UserRole.doctor)
    )
    if status_filter:
        query = query.where(User.status == UserStatus(status_filter))

    result = await db.execute(query)
    doctors = result.scalars().all()

    output = []
    for doc in doctors:
        item: dict[str, Any] = {
            "user_id": str(doc.id),
            "name": doc.full_name,
            "email": doc.email,
            "phone": doc.phone,
            "status": doc.status.value,
        }
        if doc.profile:
            item["doctor_profile"] = {
                "registration_number": doc.profile.registration_number,
                "qualification": doc.profile.qualification,
                "specialization": doc.profile.specialization,
                "experience_years": doc.profile.experience_years,
            }
        output.append(item)

    return output


async def list_pending_doctors(db: AsyncSession) -> list[dict[str, Any]]:
    return await list_doctors(db, status_filter="pending")


async def approve_doctor(db: AsyncSession, user_id: UUID) -> dict[str, Any]:
    result = await db.execute(
        select(User).where(User.id == user_id, User.role == UserRole.doctor)
    )
    user = result.scalar_one_or_none()
    if user is None:
        raise UserNotFoundError()

    user.status = UserStatus.approved
    return {
        "user_id": str(user.id),
        "name": user.full_name,
        "status": user.status.value,
    }


async def reject_doctor(
    db: AsyncSession,
    user_id: UUID,
    reason: str | None = None,
) -> dict[str, Any]:
    result = await db.execute(
        select(User).where(User.id == user_id, User.role == UserRole.doctor)
    )
    user = result.scalar_one_or_none()
    if user is None:
        raise UserNotFoundError()

    user.status = UserStatus.rejected
    return {
        "user_id": str(user.id),
        "name": user.full_name,
        "status": user.status.value,
        "reason": reason,
    }
