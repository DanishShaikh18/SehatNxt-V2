"""Seed script — creates demo data for all roles (idempotent).

Creates:
 - Platform admin (admin@sehatnxt.com / admin123)
 - Doctor (dr.demo@sehatnxt.com / doctor123) — approved, with clinic
 - Receptionist (reception@sehatnxt.com / reception123) — linked to clinic
 - Patient (patient@sehatnxt.com / patient123) — active
"""

import asyncio
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from sqlalchemy import select
from app.core.database import async_session_factory, engine, Base
from app.core.security import hash_password
from app.models.user import User, UserRole, UserStatus
from app.models.profile import Profile
from app.models.clinic import Clinic

# Import all models so Base.metadata is complete
import app.models  # noqa: F401


SEED_DATA = {
    "admin": {
        "email": "admin@sehatnxt.com",
        "password": "admin123",
        "full_name": "Platform Admin",
        "phone": "0000000000",
        "role": UserRole.platform_admin,
        "status": UserStatus.active,
    },
    "doctor": {
        "email": "dr.demo@sehatnxt.com",
        "password": "doctor123",
        "full_name": "Dr. Demo Physician",
        "phone": "9876543210",
        "role": UserRole.doctor,
        "status": UserStatus.approved,
    },
    "receptionist": {
        "email": "reception@sehatnxt.com",
        "password": "reception123",
        "full_name": "Priya Reception",
        "phone": "9876543211",
        "role": UserRole.receptionist,
        "status": UserStatus.approved,
    },
    "patient": {
        "email": "patient@sehatnxt.com",
        "password": "patient123",
        "full_name": "Demo Patient",
        "phone": "9876543212",
        "role": UserRole.patient,
        "status": UserStatus.active,
    },
}


async def _get_or_create_user(session, key: str) -> tuple[User, bool]:
    """Return (user, created) — idempotent."""
    data = SEED_DATA[key]
    result = await session.execute(select(User).where(User.email == data["email"]))
    existing = result.scalar_one_or_none()
    if existing:
        return existing, False

    user = User(
        full_name=data["full_name"],
        email=data["email"],
        phone=data["phone"],
        hashed_password=hash_password(data["password"]),
        role=data["role"],
        status=data["status"],
    )
    session.add(user)
    await session.flush()
    return user, True


async def seed() -> None:
    # Create tables if they don't exist (first run convenience)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_factory() as session:
        # 1. Admin
        admin, admin_new = await _get_or_create_user(session, "admin")
        print(f"{'Created' if admin_new else 'Exists '} admin: {admin.email}")

        # 2. Doctor
        doctor, doc_new = await _get_or_create_user(session, "doctor")
        print(f"{'Created' if doc_new else 'Exists '} doctor: {doctor.email}")

        # Create doctor profile if new
        if doc_new:
            dp = Profile(
                id=doctor.id,
                profile_role=UserRole.doctor.value,
                registration_number="MH12345",
                registration_year=2015,
                qualification="MBBS, MD",
                specialization="General Physician",
                experience_years=8,
                avg_consultation_time=15,
                working_days=["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
                daily_schedule=[
                    {"day": "Monday", "start_time": "09:00", "end_time": "17:00"},
                    {"day": "Tuesday", "start_time": "09:00", "end_time": "17:00"},
                    {"day": "Wednesday", "start_time": "09:00", "end_time": "17:00"},
                    {"day": "Thursday", "start_time": "09:00", "end_time": "17:00"},
                    {"day": "Friday", "start_time": "09:00", "end_time": "17:00"},
                    {"day": "Saturday", "start_time": "09:00", "end_time": "13:00"},
                ],
            )
            session.add(dp)
            await session.flush()

        # 3. Clinic — doctor becomes owner
        result = await session.execute(
            select(Clinic).where(Clinic.owner_doctor_id == doctor.id)
        )
        clinic = result.scalar_one_or_none()
        if not clinic:
            clinic = Clinic(
                name="SehatNxt Demo Clinic",
                address="123 Health Street, Medical Complex",
                phone="0291-2550000",
                city="Jodhpur",
                state="Rajasthan",
                pincode="342001",
                clinic_code="demo-clinic-sehatnxt",
                owner_doctor_id=doctor.id,
            )
            session.add(clinic)
            await session.flush()
            print(f"Created clinic: {clinic.name} (id={clinic.id})")
        else:
            print(f"Exists  clinic: {clinic.name} (id={clinic.id})")

        # Link doctor to clinic
        dp_result = await session.execute(
            select(Profile).where(Profile.id == doctor.id)
        )
        doc_profile = dp_result.scalar_one_or_none()
        if doc_profile and doc_profile.clinic_id is None:
            doc_profile.clinic_id = clinic.id
            doc_profile.is_clinic_owner = True
            doc_profile.is_staff_active = True

        # 4. Receptionist
        rec, rec_new = await _get_or_create_user(session, "receptionist")
        print(f"{'Created' if rec_new else 'Exists '} receptionist: {rec.email}")

        if rec_new:
            rp = Profile(
                id=rec.id,
                profile_role=UserRole.receptionist.value,
                clinic_id=clinic.id,
                is_staff_active=True,
            )
            session.add(rp)

        # 5. Patient
        patient, pat_new = await _get_or_create_user(session, "patient")
        print(f"{'Created' if pat_new else 'Exists '} patient: {patient.email}")

        await session.commit()
        print("\n[OK] Seed complete. Credentials:")
        print(f"   Admin:        admin@sehatnxt.com / admin123")
        print(f"   Doctor:       dr.demo@sehatnxt.com / doctor123")
        print(f"   Receptionist: reception@sehatnxt.com / reception123")
        print(f"   Patient:      patient@sehatnxt.com / patient123")


def _connection_refused_hint(exc: BaseException) -> bool:
    if isinstance(exc, ConnectionRefusedError):
        return True
    if isinstance(exc, OSError):
        if getattr(exc, "winerror", None) == 1225:
            return True
        if exc.errno in (111, 61, 10061):
            return True
        if "refused" in str(exc).lower():
            return True
    return False


if __name__ == "__main__":
    try:
        asyncio.run(seed())
    except Exception as e:
        cause = e.__cause__ or e.__context__
        if not (_connection_refused_hint(e) or (cause is not None and _connection_refused_hint(cause))):
            raise
        print(
            "\n[ERROR] PostgreSQL is not reachable (connection refused).\n"
            "  Start Postgres (or point DATABASE_URL at Supabase), then run this script again.\n\n"
            "  Without Docker: local install on 5432, or Supabase direct URI — see backend/README.MD.\n"
            "  Optional Docker: from backend folder  docker compose up -d db  (host port 5433).\n\n"
            "  Ensure backend/.env DATABASE_URL matches your actual host and port.\n",
            file=sys.stderr,
        )
        sys.exit(1)
