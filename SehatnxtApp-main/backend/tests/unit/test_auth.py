"""Auth tests — covering registration, login, tokens, admin flows, and access control."""

import pytest
import pytest_asyncio
from httpx import AsyncClient

pytestmark = pytest.mark.asyncio


# ──────────────────── Helpers ────────────────────

DOCTOR_PAYLOAD = {
    "full_name": "Dr. Anand Sharma",
    "email": "anand@example.com",
    "phone": "9876543210",
    "password": "password123",
    "registration_number": "MH12345",
    "registration_year": 2015,
    "qualification": "MBBS",
    "specialization": "General Physician",
    "experience_years": 8,
    "avg_consultation_time": 15,
    "working_days": ["mon", "tue", "wed", "thu", "fri"],
    "daily_schedule": [
        {"day": "mon", "start_time": "09:00", "end_time": "17:00"},
        {"day": "tue", "start_time": "09:00", "end_time": "17:00"},
    ],
}

PATIENT_PAYLOAD = {
    "full_name": "Ramesh Patient",
    "email": "ramesh@example.com",
    "phone": "9876543212",
    "password": "password123",
}

RECEPTIONIST_PAYLOAD = {
    "full_name": "Priya Receptionist",
    "email": "priya@example.com",
    "phone": "9876543211",
    "password": "password123",
    "clinic_id": 1,
}

ADMIN_PAYLOAD = {
    "full_name": "Platform Admin",
    "email": "admin@sehatnxt.com",
    "phone": "0000000000",
    "password": "admin123",
}


async def _create_admin(client: AsyncClient) -> dict:
    """Register an admin by directly inserting via the patient endpoint then patching role."""
    # We'll use the seed approach: register as patient, then patch via DB
    # For simplicity in tests, we create admin via a helper that goes through the service layer
    from app.core.security import hash_password
    from app.models.user import User, UserRole, UserStatus
    from tests.conftest import test_session_factory

    async with test_session_factory() as session:
        admin = User(
            full_name=ADMIN_PAYLOAD["full_name"],
            email=ADMIN_PAYLOAD["email"],
            phone=ADMIN_PAYLOAD["phone"],
            hashed_password=hash_password(ADMIN_PAYLOAD["password"]),
            role=UserRole.platform_admin,
            status=UserStatus.active,
        )
        session.add(admin)
        await session.commit()
        await session.refresh(admin)
        return {"id": str(admin.id), "email": admin.email}


async def _login(client: AsyncClient, email: str, password: str) -> dict:
    resp = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    return resp.json()


async def _auth_header(client: AsyncClient, email: str, password: str) -> dict:
    login_data = await _login(client, email, password)
    token = login_data["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


# ──────────────────── 1. Doctor registration → pending ────────────────────

async def test_doctor_registration_returns_pending(client: AsyncClient):
    resp = await client.post("/api/v1/auth/register/doctor", json=DOCTOR_PAYLOAD)
    assert resp.status_code == 201
    body = resp.json()
    assert body["success"] is True
    assert body["data"]["status"] == "pending"
    assert body["data"]["email"] == DOCTOR_PAYLOAD["email"]


# ──────────────────── 2. Duplicate email → 400 ────────────────────

async def test_duplicate_email_returns_400(client: AsyncClient):
    await client.post("/api/v1/auth/register/doctor", json=DOCTOR_PAYLOAD)
    resp = await client.post("/api/v1/auth/register/doctor", json=DOCTOR_PAYLOAD)
    assert resp.status_code == 400


# ──────────────────── 3. Doctor login before approval → 403 ────────────────────

async def test_doctor_login_before_approval_returns_403(client: AsyncClient):
    await client.post("/api/v1/auth/register/doctor", json=DOCTOR_PAYLOAD)
    resp = await client.post(
        "/api/v1/auth/login",
        json={"email": DOCTOR_PAYLOAD["email"], "password": DOCTOR_PAYLOAD["password"]},
    )
    assert resp.status_code == 403


# ──────────────────── 4. Doctor login after approval → tokens ────────────────────

async def test_doctor_login_after_approval(client: AsyncClient):
    # Register doctor
    reg_resp = await client.post("/api/v1/auth/register/doctor", json=DOCTOR_PAYLOAD)
    doctor_user_id = reg_resp.json()["data"]["user_id"]

    # Create admin and approve doctor
    await _create_admin(client)
    admin_headers = await _auth_header(client, ADMIN_PAYLOAD["email"], ADMIN_PAYLOAD["password"])
    approve_resp = await client.post(
        f"/api/v1/admin/doctors/{doctor_user_id}/approve", headers=admin_headers
    )
    assert approve_resp.status_code == 200

    # Now doctor can login
    resp = await client.post(
        "/api/v1/auth/login",
        json={"email": DOCTOR_PAYLOAD["email"], "password": DOCTOR_PAYLOAD["password"]},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["data"]["access_token"]
    assert body["data"]["refresh_token"]
    assert body["data"]["role"] == "doctor"


# ──────────────────── 5. Patient registration → active ────────────────────

async def test_patient_registration_returns_active(client: AsyncClient):
    resp = await client.post("/api/v1/auth/register/patient", json=PATIENT_PAYLOAD)
    assert resp.status_code == 201
    body = resp.json()
    assert body["data"]["status"] == "active"


# ──────────────────── 6. Patient login → tokens immediately ────────────────────

async def test_patient_login_returns_tokens(client: AsyncClient):
    await client.post("/api/v1/auth/register/patient", json=PATIENT_PAYLOAD)
    resp = await client.post(
        "/api/v1/auth/login",
        json={"email": PATIENT_PAYLOAD["email"], "password": PATIENT_PAYLOAD["password"]},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["data"]["access_token"]
    assert body["data"]["refresh_token"]


# ──────────────────── 7. Token refresh → new access token ────────────────────

async def test_token_refresh(client: AsyncClient):
    await client.post("/api/v1/auth/register/patient", json=PATIENT_PAYLOAD)
    login_resp = await _login(client, PATIENT_PAYLOAD["email"], PATIENT_PAYLOAD["password"])
    refresh_token = login_resp["data"]["refresh_token"]

    resp = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert resp.status_code == 200
    body = resp.json()
    assert body["data"]["access_token"]
    assert body["data"]["token_type"] == "bearer"


# ──────────────────── 8. Logout → refresh token blacklisted ────────────────────

async def test_logout_blacklists_refresh_token(client: AsyncClient):
    await client.post("/api/v1/auth/register/patient", json=PATIENT_PAYLOAD)
    login_resp = await _login(client, PATIENT_PAYLOAD["email"], PATIENT_PAYLOAD["password"])
    access_token = login_resp["data"]["access_token"]
    refresh_token = login_resp["data"]["refresh_token"]

    # Logout
    resp = await client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": refresh_token},
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert resp.status_code == 200

    # Try to use the blacklisted refresh token
    resp = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert resp.status_code == 401


# ──────────────────── 9. /me → correct profile ────────────────────

async def test_me_returns_correct_profile(client: AsyncClient):
    await client.post("/api/v1/auth/register/patient", json=PATIENT_PAYLOAD)
    headers = await _auth_header(client, PATIENT_PAYLOAD["email"], PATIENT_PAYLOAD["password"])

    resp = await client.get("/api/v1/auth/me", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["data"]["email"] == PATIENT_PAYLOAD["email"]
    assert body["data"]["role"] == "patient"


# ──────────────────── 10. Admin can see pending doctors ────────────────────

async def test_admin_sees_pending_doctors(client: AsyncClient):
    await client.post("/api/v1/auth/register/doctor", json=DOCTOR_PAYLOAD)
    await _create_admin(client)
    headers = await _auth_header(client, ADMIN_PAYLOAD["email"], ADMIN_PAYLOAD["password"])

    resp = await client.get("/api/v1/admin/doctors/pending", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["data"]) >= 1
    assert body["data"][0]["status"] == "pending"


# ──────────────────── 11. Admin approve doctor ────────────────────

async def test_admin_approve_doctor(client: AsyncClient):
    reg = await client.post("/api/v1/auth/register/doctor", json=DOCTOR_PAYLOAD)
    user_id = reg.json()["data"]["user_id"]
    await _create_admin(client)
    headers = await _auth_header(client, ADMIN_PAYLOAD["email"], ADMIN_PAYLOAD["password"])

    resp = await client.post(f"/api/v1/admin/doctors/{user_id}/approve", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "approved"


# ──────────────────── 12. Admin reject doctor ────────────────────

async def test_admin_reject_doctor(client: AsyncClient):
    reg = await client.post("/api/v1/auth/register/doctor", json=DOCTOR_PAYLOAD)
    user_id = reg.json()["data"]["user_id"]
    await _create_admin(client)
    headers = await _auth_header(client, ADMIN_PAYLOAD["email"], ADMIN_PAYLOAD["password"])

    resp = await client.post(
        f"/api/v1/admin/doctors/{user_id}/reject",
        headers=headers,
        json={"reason": "Incomplete documents"},
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "rejected"


# ──────────────────── 13. Unauthenticated access → 401 ────────────────────

async def test_unauthenticated_access_returns_401(client: AsyncClient):
    resp = await client.get("/api/v1/auth/me")
    assert resp.status_code == 403  # HTTPBearer returns 403 when no credentials


# ──────────────────── 14. Wrong role access to admin route → 403 ────────────────────

async def test_wrong_role_returns_403(client: AsyncClient):
    await client.post("/api/v1/auth/register/patient", json=PATIENT_PAYLOAD)
    headers = await _auth_header(client, PATIENT_PAYLOAD["email"], PATIENT_PAYLOAD["password"])

    resp = await client.get("/api/v1/admin/doctors/pending", headers=headers)
    assert resp.status_code == 403
