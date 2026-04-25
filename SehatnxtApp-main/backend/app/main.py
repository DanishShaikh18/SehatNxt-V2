"""FastAPI application entry point for DigitalOcean Production."""

import os
import logging
from contextlib import asynccontextmanager
from uuid import UUID

from fastapi import Depends, FastAPI, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import redis.exceptions as redis_exceptions
from sqlalchemy.exc import DBAPIError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
import uvicorn

from app.core.config import get_settings
from app.core.database import close_redis, engine, get_db, get_redis, async_session_factory
from app.core.dependencies import get_current_user
from app.core.exceptions import AppException
from app.core.responses import error_response, success_response
from app.models.user import User
from app.routers import admin, appointments, auth, clinic, consultations, slot, queue
from app.services import clinic_service
from app.services.auth_service import build_me_response, enrich_me_response_with_owned_clinic
from app.websockets import queue_ws

# Import models so they register with Base.metadata
import app.models  # noqa: F401

settings = get_settings()
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup — Verify DB & Redis
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        logger.info("🚀 Production Database: Connected Successfully")
    except Exception as e:
        logger.error(f"❌ Database unreachable: {e}")

    try:
        r = await get_redis()
        await r.ping()
        logger.info("🚀 Redis: Connected Successfully")
    except Exception as e:
        logger.warning(f"⚠️ Redis unreachable: {e}. Auth sessions might fail.")

    yield
    # Shutdown
    await close_redis()
    await engine.dispose()

app = FastAPI(
    title="SehatNxt API",
    description="Live OPD Queue Management System (DigitalOcean Production)",
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

# ──────────────────── CORS CONFIGURATION ────────────────────
# Optimized for DigitalOcean + Vercel Production
origins = [
    "https://www.sehatnxt.com",
    "http://localhost:3000",
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    "https://sehatnxt-app.vercel.app",
    "https://sehatnxt-admin.vercel.app",
    "https://sehatnxt-user.vercel.app",
    "https://sehatnxt.com",
    "https://api.sehatnxt.com",
    "https://app.sehatnxt.com",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    max_age=86400,
)

# ──────────────────── Exception Handlers ────────────────────

@app.exception_handler(AppException)
async def app_exception_handler(request: Request, exc: AppException):
    return JSONResponse(
        status_code=exc.status_code,
        content=error_response(
            message=exc.message,
            error_code=exc.error_code,
            detail=exc.detail,
        ),
    )

@app.exception_handler(redis_exceptions.RedisError)
async def redis_exception_handler(request: Request, exc: redis_exceptions.RedisError):
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content=error_response(
            message="Auth/Session service temporarily unavailable (Redis).",
            error_code="REDIS_ERROR",
            detail=str(exc),
        ),
    )

@app.exception_handler(DBAPIError)
async def dbapi_exception_handler(request: Request, exc: DBAPIError):
    if "ConnectionDoesNotExistError" in str(getattr(exc, "orig", exc)):
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=error_response(
                message="Database connection lost, please retry.",
                error_code="DATABASE_CONNECTION_LOST",
                detail=str(getattr(exc, "orig", exc)),
            ),
        )
    logger.exception("DBAPI Error")
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content=error_response(
            message="Database connection error. Check Supabase status.",
            error_code="DATABASE_ERROR",
            detail=str(getattr(exc, "orig", exc)),
        ),
    )

@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(request: Request, exc: SQLAlchemyError):
    logger.exception("DB Error")
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content=error_response(
            message="Database connection error. Check Supabase status.",
            error_code="DATABASE_ERROR",
            detail=str(getattr(exc, "orig", exc)),
        ),
    )

# ──────────────────── Routes ────────────────────

@app.get("/api/user/profile", tags=["Auth"])
async def legacy_user_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = build_me_response(current_user)
    data = await enrich_me_response_with_owned_clinic(db, current_user, data)
    return success_response(message="Profile fetched.", data=data)

@app.get("/api/v1/browse/doctors", tags=["Doctors"])
@app.get("/api/v1/doctors", tags=["Doctors"])
@app.get("/api/v1/doctor", tags=["Doctors (compat)"])
@app.get("/api/v1/doctor/", tags=["Doctors (compat)"])
async def browse_doctors_public(
    q: str = Query("", description="Search term"),
    specialty: str = Query("", description="Specialization filter"),
    location: str = Query(
        "",
        description="City, area, or clinic — filters by clinic address fields",
    ),
    lat: float | None = Query(
        None,
        description="Optional: user latitude — results sorted by distance to clinic when lng is also set",
    ),
    lng: float | None = Query(
        None,
        description="Optional: user longitude — results sorted by distance to clinic when lat is also set",
    ),
    db: AsyncSession = Depends(get_db),
):
    spec = specialty.strip() or None
    loc = location.strip() or None
    data = await clinic_service.browse_public_doctors(
        db, q, specialty=spec, location=loc, lat=lat, lng=lng
    )
    return success_response(message="Doctors found.", data=data)


@app.get("/api/v1/doctors/{doctor_id}", tags=["Doctors"])
@app.get("/api/v1/doctor/{doctor_id}", tags=["Doctors (compat)"])
async def get_public_doctor(doctor_id: UUID, db: AsyncSession = Depends(get_db)):
    """Public doctor profile by user id (same payload as browse list items).

    ``/api/v1/doctor/{id}`` is an additive alias for older clients; ``/api/v1/doctors/{id}`` remains canonical.
    """
    data = await clinic_service.get_public_doctor_by_id(db, doctor_id)
    if data is None:
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content=error_response(
                message="Doctor not found.",
                error_code="DOCTOR_NOT_FOUND",
                detail=str(doctor_id),
            ),
        )
    return success_response(message="Doctor found.", data=data)


# Include All Routers
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(appointments.router)
app.include_router(consultations.router)
app.include_router(clinic.router)
app.include_router(slot.router)
app.include_router(queue.router)
app.include_router(queue_ws.router)

# ──────────────────── Health Check ────────────────────

@app.get("/health", tags=["Health"])
async def health_check():
    db_status = "connected"
    try:
        async with async_session_factory() as session:
            await session.execute(text("SELECT 1"))
    except Exception:
        db_status = "disconnected"

    redis_status = "connected"
    try:
        redis = await get_redis()
        await redis.ping()
    except Exception:
        redis_status = "disconnected"

    overall = "ok" if db_status == "connected" and redis_status == "connected" else "degraded"

    return success_response(
        message="SehatNxt API Health Status",
        data={
            "status": overall,
            "db": db_status,
            "redis": redis_status,
            "version": settings.APP_VERSION,
            "domain": "api.sehatnxt.com"
        },
    )

# ──────────────────── DIGITALOCEAN PORT HANDLING ────────────────────

if __name__ == "__main__":
    # DO sets the PORT environment variable automatically
    port = int(os.environ.get("PORT", 8000))
    # '0.0.0.0' is required for the container to be reachable externally
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
