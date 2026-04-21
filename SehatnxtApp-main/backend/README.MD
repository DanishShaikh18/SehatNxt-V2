# Sehat Nxt — Backend API

> Live OPD Queue Management System  
> **"Remove waiting confusion. Enable live queue tracking."**

---

## What This Is

Sehat Nxt is a hospital queue management platform where:
- **Doctors** create clinics, manage their own slots and queue
- **Receptionists** handle walk-ins, mark arrivals, manage daily queue
- **Patients** book appointments and track their token live like tracking a train

---

## Tech Stack

| Layer | Tool | Version |
|---|---|---|
| Language | Python | 3.11+ |
| Framework | FastAPI | 0.111+ |
| Database | PostgreSQL | 15 (Supabase) |
| Cache / Queue State | Redis | 7 (Upstash) |
| Real-time | FastAPI WebSockets | built-in |
| Auth | JWT + bcrypt | — |
| Migrations | Alembic | — |
| ORM | SQLAlchemy (async) | 2.0 |
| Deployment | Railway | — |

---

## Project Structure

```
backend/
│
├── app/
│   ├── main.py                  # App entry point, router registration
│   │
│   ├── core/                    # Shared infrastructure (never business logic here)
│   │   ├── config.py            # All env vars via Pydantic Settings
│   │   ├── database.py          # Async SQLAlchemy engine + session
│   │   ├── security.py          # JWT creation/verification, bcrypt hashing
│   │   ├── dependencies.py      # FastAPI deps: get_db, get_current_user, role guards
│   │   ├── exceptions.py        # Global exception handlers + custom exceptions
│   │   └── responses.py         # Standard API response wrapper
│   │
│   ├── models/                  # SQLAlchemy DB models (one file per domain)
│   │   ├── user.py              # Base user: id, email, phone, role, status
│   │   ├── doctor.py            # Doctor profile: specialization, schedule, avg consult time
│   │   ├── receptionist.py      # Receptionist profile: clinic binding
│   │   ├── clinic.py            # Clinic + clinic_doctors join table + join requests
│   │   ├── slot.py              # Slot templates + generated slots (doctor controlled)
│   │   ├── queue.py             # Daily queue per doctor per clinic
│   │   ├── token.py             # Individual patient token in a queue
│   │   └── prescription.py      # Prescription with items
│   │
│   ├── schemas/                 # Pydantic schemas (request/response shapes)
│   │   ├── common.py            # APIResponse, Pagination, enums
│   │   ├── auth.py              # Login, Register, TokenResponse
│   │   ├── doctor.py            # DoctorCreate, DoctorProfile, DoctorUpdate
│   │   ├── receptionist.py      # ReceptionistCreate, ReceptionistProfile
│   │   ├── clinic.py            # ClinicCreate, ClinicJoinRequest, ClinicDetail
│   │   ├── slot.py              # SlotTemplateCreate, SlotGenerate, SlotResponse
│   │   ├── queue.py             # QueueStatus, QueueDetail
│   │   ├── token.py             # TokenCreate, TokenUpdate, TokenStatus
│   │   └── prescription.py      # PrescriptionCreate, PrescriptionResponse
│   │
│   ├── routers/                 # Route definitions only (thin layer, call services)
│   │   ├── auth.py              # POST /auth/register, /auth/login, /auth/refresh
│   │   ├── admin.py             # Doctor/receptionist approvals
│   │   ├── doctor.py            # Doctor profile, schedule
│   │   ├── receptionist.py      # Receptionist profile
│   │   ├── clinic.py            # Create clinic, join, manage members
│   │   ├── slot.py              # Create templates, generate slots, copy templates
│   │   ├── queue.py             # Queue status, start/end session
│   │   ├── token.py             # Add token, update status (arrived/no-show/done)
│   │   ├── prescription.py      # Write and fetch prescriptions
│   │   └── patient.py           # Patient register, book, view token
│   │
│   ├── services/                # ALL business logic lives here (routers call services)
│   │   ├── auth_service.py      # Register, login, token refresh logic
│   │   ├── doctor_service.py    # Profile management, schedule
│   │   ├── clinic_service.py    # Clinic creation, join requests, approvals
│   │   ├── slot_service.py      # Template creation, slot generation, copy-to-days
│   │   ├── queue_service.py     # Queue lifecycle, break management, consultation flow
│   │   ├── token_service.py     # Token assignment, status transitions, walk-in logic
│   │   ├── prescription_service.py  # Write prescriptions, fetch history
│   │   └── patient_service.py   # Patient registration, booking flow
│   │
│   ├── websockets/              # Real-time queue broadcasting
│   │   ├── manager.py           # Connection manager: rooms, broadcast, disconnect
│   │   └── queue_ws.py          # WS endpoint: /ws/queue/{doctor_id}/{date}
│   │
│   └── utils/
│       ├── constants.py         # Enums, status values, role names
│       └── helpers.py           # Date utils, token number generation, etc.
│
├── alembic/                     # Database migrations
│   ├── versions/                # Auto-generated migration files
│   ├── env.py                   # Alembic async config
│   └── script.py.mako           # Migration template
│
├── docs/                        # Documentation for team
│   ├── SETUP.md                 # How to run locally
│   ├── ENV_VARIABLES.md         # Every env variable explained
│   ├── API_INTEGRATION.md       # Guide for frontend developer
│   ├── WEBSOCKET_GUIDE.md       # WS events, payloads, how to connect
│   └── CONTRIBUTING.md          # How to add features, naming conventions
│
├── tests/
│   ├── conftest.py              # Shared fixtures (test db, test client, auth headers)
│   ├── unit/                    # Test services in isolation
│   │   ├── test_auth.py
│   │   ├── test_queue.py
│   │   └── test_slot.py
│   └── integration/             # Test full request → response → db
│       ├── test_auth_flow.py
│       └── test_queue_flow.py
│
├── scripts/
│   ├── seed_admin.py            # Create platform admin account
│   └── seed_dev_data.py         # Seed doctors, clinic, sample queue for dev
│
├── .env.example                 # Template — commit this, never commit .env
├── .gitignore
├── alembic.ini
├── docker-compose.yml           # PostgreSQL + Redis for local dev
├── Dockerfile
└── requirements.txt
```

---

## API Response Standard

Every endpoint returns the same shape. No surprises for frontend.

```json
{
  "success": true,
  "message": "Token created successfully",
  "data": { ... },
  "error": null
}
```

Error response:
```json
{
  "success": false,
  "message": "Unauthorized",
  "data": null,
  "error": {
    "code": "UNAUTHORIZED",
    "detail": "Token expired or invalid"
  }
}
```

---

## Role System

| Role | How they get in | What they can do |
|---|---|---|
| `platform_admin` | Seeded manually | Approve/reject doctors |
| `main_doctor` | Registers → admin approves → creates clinic | Full clinic control |
| `doctor` | Registers → admin approves → joins clinic → main doctor approves | Own queue + prescriptions |
| `receptionist` | Registers with clinic selection → main doctor approves | Queue operations for any doctor in clinic |
| `patient` | Registers directly (no approval) | Book, track token |

---

## WebSocket — Live Queue

```
Connect: ws://<host>/ws/queue/{doctor_id}/{date}

Server pushes on any queue change:
{
  "event": "queue_update",
  "current_token": 5,
  "your_token": 8,          # null if not a patient connection
  "tokens_ahead": 3,
  "queue": [
    { "token_number": 4, "status": "completed" },
    { "token_number": 5, "status": "in_consultation" },
    { "token_number": 6, "status": "arrived" },
    { "token_number": 7, "status": "waiting" },
    { "token_number": 8, "status": "waiting" }
  ]
}
```

See `docs/WEBSOCKET_GUIDE.md` for full event list.

---

## Slot System (Doctor Controlled)

Doctors have full control over their slots:

1. **Create a template** — define time blocks for a day (e.g. Monday: 9AM–1PM, 15 min each)
2. **Generate slots** from template for specific dates
3. **Copy template** — apply Monday's template to Friday in one click
4. Slots respect breaks — if doctor adds a break, those slots are blocked

---

## Quick Start (Local)

**Prerequisites:** Python **3.11 or 3.12** (on Windows, avoid 3.14 until wheels catch up — see `WINDOWS_SETUP.txt`). You need **PostgreSQL** and **Redis** reachable from your machine. **You do not need Docker** if you use cloud DBs or install Postgres locally.

### Recommended — Without Docker (Windows / no containers)

You must still run **Postgres** and **Redis** somewhere. Pick one approach.

**B1 — Cloud (no local DB install):** Create a free **[Supabase](https://supabase.com)** project (Postgres) and a free **[Upstash Redis](https://upstash.com)** database. In Supabase: **Settings → Database → URI** (use the **direct** connection, port **5432**). Edit `.env`:

- `DATABASE_URL=postgresql+asyncpg://USER:PASSWORD@HOST:5432/postgres`  
  (Replace `USER`, `PASSWORD`, `HOST` with your Supabase values. Keep `+asyncpg` in the URL.)
- `REDIS_URL=` paste the **rediss://** URL from Upstash (TLS).

**B2 — Install Postgres + Redis on your PC**

1. Install [PostgreSQL for Windows](https://www.postgresql.org/download/windows/) (default port **5432**). Create a database and user (e.g. `sehatnxt` / password), or use the `postgres` user and put the password in `.env`.
2. Install a Redis-compatible server on Windows, e.g. **[Memurai Developer](https://www.memurai.com/)** (listens on **6379** by default), or use WSL2 + Redis.

Then:

```powershell
cd backend
copy .env.example .env
notepad .env
```

Set `DATABASE_URL` to your database (example for local Postgres on 5432):

`DATABASE_URL=postgresql+asyncpg://sehatnxt:YOUR_PASSWORD@localhost:5432/sehatnxt`

Set `REDIS_URL=redis://localhost:6379` (or your Memurai/Redis URL).

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -U pip setuptools wheel
python -m pip install -r requirements.txt
python -m alembic upgrade head
python scripts\seed_admin.py
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**One-shot (no Docker):** from `backend`, `.\run_local.ps1` installs deps, runs migrations, and starts uvicorn — **only** if Postgres/Redis already match your `.env` (no container startup).

**Swagger:** [http://localhost:8000/docs](http://localhost:8000/docs)

### Optional — Docker Compose for Postgres + Redis

If you use **Docker Desktop** and prefer local containers, set `DATABASE_URL` to use host port **5433** (see `docker-compose.yml`: `5433:5432`).

```bash
copy .env.example .env
# Edit DATABASE_URL: ...@localhost:5433/sehatnxt
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -U pip setuptools wheel
python -m pip install -r requirements.txt
docker compose up -d
python -m alembic upgrade head
python scripts/seed_admin.py
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend (local) — connect to this API

Keep the backend running on **port 8000**. Then:

| App | Folder | Dev URL | Typical setup |
|-----|--------|---------|----------------|
| **Doctor web** | `frontend/doctorwebapp` | **http://127.0.0.1:5173** | `npm install` → `npm run dev`. Leave **`VITE_API_BASE_URL` unset** so `/api/v1` is proxied to `http://127.0.0.1:8000` (`vite.config.js`). |
| **Admin web** | `frontend/adminwebapp` | **http://127.0.0.1:5174** | `npm install` → `npm run dev`. Optional: `copy .env.example .env` — **`VITE_API_BASE_URL=http://127.0.0.1:8000`**. |
| **User app (Expo)** | `frontend/UserApp` | Expo dev server | Physical device: **`EXPO_PUBLIC_API_URL=http://<your-PC-LAN-IP>:8000`**. Android emulator uses `10.0.2.2:8000` in code. |

**Run all panels at once (Windows):** from the **repo root**, `powershell -ExecutionPolicy Bypass -File .\run_all_panels.ps1` — starts API, Doctor (5173), Admin (5174), and UserApp (Expo) in separate windows. It **tries** `docker compose up -d` if Docker is available; **if you do not use Docker**, ignore any Docker warning and ensure Postgres + Redis are already running per **B1/B2** above.

All API routes are under **`/api/v1/...`**. WebSockets: **`ws://127.0.0.1:8000/...`** (see backend docs).

**Note:** Doctor and Admin use **different ports** (5173 vs 5174), so **localStorage is not shared** between them; production should use one domain or sync via API.

---

## Docs Index

| Document | Purpose |
|---|---|
| [SETUP.md](docs/SETUP.md) | Local development setup |
| [ENV_VARIABLES.md](docs/ENV_VARIABLES.md) | All environment variables |
| [API_INTEGRATION.md](docs/API_INTEGRATION.md) | Frontend integration guide |
| [WEBSOCKET_GUIDE.md](docs/WEBSOCKET_GUIDE.md) | Real-time queue guide |
| [CONTRIBUTING.md](docs/CONTRIBUTING.md) | How to contribute / add features |

---

## Deployment

| Service | Platform | Tier |
|---|---|---|
| Backend API | Railway | Free |
| PostgreSQL | Supabase | Free (500MB) |
| Redis | Upstash | Free (10k req/day) |
