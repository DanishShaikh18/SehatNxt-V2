# Idempotent demo: admin, doctor + clinic, receptionist, patient (see scripts/seed_dev_data.py).
# Requires PostgreSQL reachable at DATABASE_URL in .env (local, Supabase, or docker compose — see README.MD).
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$py = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $py)) {
    Write-Host "Missing .venv. From backend run: py -3.12 -m venv .venv" -ForegroundColor Yellow
    Write-Host "Then: .\.venv\Scripts\pip.exe install -r requirements.txt" -ForegroundColor Yellow
    exit 1
}
& $py "scripts\seed_dev_data.py"
