# Copy-paste friendly backend setup (Windows PowerShell).
# Run from:  C:\Users\HP\Downloads\SehatnxtApp-main\backend
#
# 1) API server (use this — NOT plain "uvicorn" if you get "Fatal error in launcher"):
#    .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
#    OR:  .\run-api.ps1
#
# 2) If pydantic_core / asyncpg native module errors (copied venv):
#    .\fix-pydantic-core.ps1
#
# 3) Fresh venv (only if venv is totally broken — deletes old .venv):
#    Remove-Item -Recurse -Force .venv -ErrorAction SilentlyContinue
#    py -3.12 -m venv .venv
#    .\.venv\Scripts\pip.exe install -U pip setuptools wheel
#    .\.venv\Scripts\pip.exe install -r requirements.txt
#    .\fix-pydantic-core.ps1
#
# 4) DB migrate + seed (after .env has DATABASE_URL):
#    .\.venv\Scripts\python.exe -m alembic upgrade head
#    .\.venv\Scripts\python.exe scripts\seed_admin.py
#    .\seed_demo_clinic.ps1
#
# 5) Seed script must run inside backend folder:
#    cd ...\backend
#    .\seed_demo_clinic.ps1

Write-Host "Open this file in an editor for the full command list. Run:  .\run-api.ps1" -ForegroundColor Cyan
