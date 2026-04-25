"""Auth router — registration, login, refresh, logout, me."""

from fastapi import APIRouter, Depends, HTTPException, status
import redis.asyncio as aioredis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db, get_redis
from app.core.dependencies import get_current_user
from app.core.responses import success_response
from app.models.user import User
from app.schemas.auth import (
    DoctorRegisterRequest,
    ExchangeSupabaseRequest,
    LoginRequest,
    LogoutRequest,
    PatientRegisterRequest,
    ReceptionistRegisterRequest,
    RefreshTokenRequest,
    UserUpdateRequest,
)
from app.services import auth_service

router = APIRouter(prefix="/api/v1/auth", tags=["Auth"])


# ──────────────────── Registration ────────────────────

@router.post("/register/doctor", status_code=status.HTTP_201_CREATED)
async def register_doctor(
    data: DoctorRegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    result = await auth_service.register_doctor(db, data)
    return success_response(
        message="Account created. Awaiting platform admin approval.",
        data=result,
    )


@router.post("/register/receptionist", status_code=status.HTTP_201_CREATED)
async def register_receptionist(
    data: ReceptionistRegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    result = await auth_service.register_receptionist(db, data)
    return success_response(
        message="Account created. Awaiting clinic doctor approval.",
        data=result,
    )


@router.post("/register/patient", status_code=status.HTTP_201_CREATED)
async def register_patient(
    data: PatientRegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    result = await auth_service.register_patient(db, data)
    return success_response(
        message="Account created successfully.",
        data=result,
    )


# ──────────────────── Login ────────────────────

@router.post("/login")
async def login(
    data: LoginRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    result = await auth_service.login(db, redis, data.email, data.password)
    return success_response(message="Login successful.", data=result)


@router.post("/exchange-supabase")
async def exchange_supabase(
    data: ExchangeSupabaseRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """Mobile: Supabase session → FastAPI JWT (same email must exist in ``users``)."""
    s = get_settings()
    if not (s.SUPABASE_URL or "").strip() or not (s.SUPABASE_ANON_KEY or "").strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Set SUPABASE_URL and SUPABASE_ANON_KEY on the server for token exchange.",
        )
    result = await auth_service.exchange_supabase_session(db, redis, data.access_token)
    return success_response(message="Session exchanged.", data=result)


# ──────────────────── Refresh ────────────────────

@router.post("/refresh")
async def refresh_token(
    data: RefreshTokenRequest,
    redis: aioredis.Redis = Depends(get_redis),
):
    result = await auth_service.refresh_access_token(redis, data.refresh_token)
    return success_response(message="Token refreshed.", data=result)


# ──────────────────── Logout ────────────────────

@router.post("/logout")
async def logout(
    data: LogoutRequest,
    _current_user: User = Depends(get_current_user),
    redis: aioredis.Redis = Depends(get_redis),
):
    await auth_service.logout(redis, data.refresh_token)
    return success_response(message="Logged out successfully.")


# ──────────────────── Me ────────────────────

@router.get("/me")
async def me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = auth_service.build_me_response(current_user)
    data = await auth_service.enrich_me_response_with_owned_clinic(db, current_user, data)
    return success_response(message="Profile fetched.", data=data)


@router.patch("/me")
async def patch_me(
    body: UserUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = await auth_service.update_me(db, current_user, body)
    return success_response(message="Profile updated.", data=data)
