"""End-to-end API test — verifies all critical flows."""

import asyncio
import sys
import os
from datetime import date, time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import httpx

BASE = "http://127.0.0.1:8000"


async def main():
    async with httpx.AsyncClient(base_url=BASE, timeout=15) as c:
        results = []

        def check(name, r, expect=200):
            ok = r.status_code == expect
            mark = "PASS" if ok else "FAIL"
            results.append((name, mark, r.status_code))
            print(f"  [{mark}] {name} -> {r.status_code}", end="")
            if not ok:
                print(f"  | {r.text[:200]}")
            else:
                print()
            return ok

        # 1. Health
        print("\n=== Health ===")
        r = await c.get("/health")
        check("Health check", r)

        # 2. Admin login
        print("\n=== Admin Login ===")
        r = await c.post("/api/v1/auth/login", json={"email": "admin@sehatnxt.com", "password": "admin123"})
        check("Admin login", r)
        admin_token = r.json().get("data", {}).get("access_token", "")
        admin_headers = {"Authorization": f"Bearer {admin_token}"}

        # 3. Doctor login
        print("\n=== Doctor Login ===")
        r = await c.post("/api/v1/auth/login", json={"email": "dr.demo@sehatnxt.com", "password": "doctor123"})
        check("Doctor login", r)
        doc_data = r.json().get("data", {})
        doc_token = doc_data.get("access_token", "")
        doc_user = doc_data.get("user", {})
        doc_id = doc_user.get("id", "")
        doc_headers = {"Authorization": f"Bearer {doc_token}"}

        # 4. Receptionist login
        print("\n=== Receptionist Login ===")
        r = await c.post("/api/v1/auth/login", json={"email": "reception@sehatnxt.com", "password": "reception123"})
        check("Receptionist login", r)
        rec_token = r.json().get("data", {}).get("access_token", "")
        rec_headers = {"Authorization": f"Bearer {rec_token}"}

        # 5. Patient login
        print("\n=== Patient Login ===")
        r = await c.post("/api/v1/auth/login", json={"email": "patient@sehatnxt.com", "password": "patient123"})
        check("Patient login", r)
        pat_token = r.json().get("data", {}).get("access_token", "")
        pat_headers = {"Authorization": f"Bearer {pat_token}"}

        # 6. GET /me for all roles
        print("\n=== Profile /me ===")
        for name, hdr in [("Admin /me", admin_headers), ("Doctor /me", doc_headers),
                          ("Receptionist /me", rec_headers), ("Patient /me", pat_headers)]:
            r = await c.get("/api/v1/auth/me", headers=hdr)
            check(name, r)

        # 7. Admin: pending doctors
        print("\n=== Admin Endpoints ===")
        r = await c.get("/api/v1/admin/doctors/pending", headers=admin_headers)
        check("Admin pending doctors", r)
        r = await c.get("/api/v1/admin/doctors/", headers=admin_headers)
        check("Admin all doctors", r)

        # 8. Clinic search
        print("\n=== Clinic ===")
        r = await c.get("/api/v1/clinics/search", params={"q": ""}, headers=doc_headers)
        check("Clinic search", r)

        # 9. Slot generation (doctor)
        print("\n=== Slots ===")
        today = date.today().isoformat()
        r = await c.post("/api/v1/slots/generate", headers=doc_headers, json={
            "date": today,
            "start_time": "09:00:00",
            "end_time": "12:00:00",
            "slot_duration": 15,
            "max_patients": 3,
        })
        slot_ok = check("Generate slots", r, 201)
        slot_id = None
        if slot_ok and r.json().get("data"):
            d = r.json()["data"]
            if isinstance(d, dict):
                for period in ("Morning", "Afternoon", "Evening", "Night"):
                    rows = d.get(period) or []
                    if rows:
                        slot_id = rows[0].get("id")
                        break
            elif isinstance(d, list) and d:
                slot_id = d[0].get("id")

        # Get available slots
        r = await c.get(f"/api/v1/slots/{doc_id}/{today}", headers=doc_headers)
        check("Get available slots", r)

        # 10. Queue: patient books a token
        print("\n=== Queue / Tokens ===")
        token_id = None
        if slot_id:
            r = await c.post("/api/v1/queue/book", headers=pat_headers, json={"slot_id": slot_id})
            book_ok = check("Patient book token", r)
            if book_ok:
                token_id = r.json().get("data", {}).get("id")

        # 11. Queue: get queue for doctor today
        r = await c.get(f"/api/v1/queue/{doc_id}/{today}")
        check("Get queue", r)

        # 12. Queue: patient checks their token
        r = await c.get("/api/v1/queue/my-token", headers=pat_headers, params={"doctor_id": doc_id, "token_date": today})
        check("Patient my-token", r)

        # 13. Queue: update token status (doctor)
        if token_id:
            for st, label in [("arrived", "Mark arrived"), ("in_consultation", "Start consult"), ("completed", "Complete")]:
                r = await c.patch(f"/api/v1/queue/token/{token_id}/status", headers=doc_headers, json={"status": st})
                check(f"Token {label}", r)

        # 14. Queue break
        print("\n=== Queue Break ===")
        r = await c.post("/api/v1/queue/break", headers=doc_headers, json={
            "doctor_id": doc_id,
            "queue_date": today,
            "active": True,
        })
        check("Queue break ON", r)
        r = await c.post("/api/v1/queue/break", headers=doc_headers, json={
            "doctor_id": doc_id,
            "queue_date": today,
            "active": False,
        })
        check("Queue break OFF", r)

        # 15. Walk-in (receptionist)
        print("\n=== Walk-in ===")
        r = await c.post("/api/v1/queue/walkin", headers=rec_headers, json={
            "patient_name": "Walk-in Patient",
            "patient_phone": "9988776655",
            "doctor_id": doc_id,
            "date": today,
        })
        check("Receptionist walk-in", r)

        # 16. Patient registration
        print("\n=== Registration ===")
        r = await c.post("/api/v1/auth/register/patient", json={
            "full_name": "New Patient",
            "email": "newpatient@test.com",
            "phone": "1122334455",
            "password": "test1234",
        })
        # 201 for new, 409 for already exists
        if r.status_code in (201, 409):
            results.append(("Patient registration", "PASS", r.status_code))
            print(f"  [PASS] Patient registration -> {r.status_code}")
        else:
            check("Patient registration", r, 201)

        # Summary
        print("\n" + "=" * 60)
        passed = sum(1 for _, m, _ in results if m == "PASS")
        failed = sum(1 for _, m, _ in results if m == "FAIL")
        print(f"Results: {passed} passed, {failed} failed, {len(results)} total")
        if failed:
            print("\nFailed tests:")
            for name, mark, code in results:
                if mark == "FAIL":
                    print(f"  - {name} (status: {code})")
        print("=" * 60)

        return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
