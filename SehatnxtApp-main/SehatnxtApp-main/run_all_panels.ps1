# Sehat Nxt - run backend + Doctor web + Admin web + User app (Expo) in separate windows (Windows).
# Run from repo root (folder that contains this file). You MUST use .\ prefix:
#   cd C:\path\to\SehatnxtApp-main
#   .\run_all_panels.ps1
# Or:  powershell -ExecutionPolicy Bypass -File .\run_all_panels.ps1
# (Typing "run_all_panels.ps1" alone fails — PowerShell does not run scripts from the current folder by default.)
#
# Close any old API/Vite/Expo PowerShell windows before re-running, or you may have port conflicts.
# If Vite says "Port 5173/5174 already in use", run:  powershell -ExecutionPolicy Bypass -File .\kill_vite_ports.ps1
#
# URL map (keep backend on 8000; Vite apps use fixed ports):
#   API / Swagger     http://127.0.0.1:8000/docs
#   Doctor panel      http://127.0.0.1:5173
#   Admin panel       http://127.0.0.1:5174
#   User app          Expo dev server (QR in its window - Expo Go / emulator / "w" for web)
#
# Doctor stuck on "Verification pending"?
#   That is normal until a platform admin approves the doctor:
#   1) Open http://127.0.0.1:5174/login  →  admin@sehatnxt.com / admin123 (or your seed admin)
#   2) Medical registry → Verify the doctor. Then the doctor app updates on next /auth/me poll (~10s).
#
# Prerequisites (once):
#   backend:  copy .env.example .env  →  set DATABASE_URL + REDIS_URL (Supabase/local Postgres + Redis — see backend/README.MD). Docker is optional.
#   backend:  py -3.12 -m venv .venv  →  pip install -r requirements.txt
#   frontends:  npm install in frontend\doctorwebapp, frontend\adminwebapp, frontend\UserApp

$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
$Backend = Join-Path $Root "backend"
$Doctor = Join-Path $Root "frontend\doctorwebapp"
$Admin = Join-Path $Root "frontend\adminwebapp"
$UserApp = Join-Path $Root "frontend\UserApp"

function Test-Dir($p, $name) {
  if (-not (Test-Path $p)) {
    Write-Host "Missing folder: $name ($p)" -ForegroundColor Red
    exit 1
  }
}
Test-Dir $Backend "backend"
Test-Dir $Doctor "frontend/doctorwebapp"
Test-Dir $Admin "frontend/adminwebapp"
Test-Dir $UserApp "frontend/UserApp"

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Write-Host "npm was not found in PATH. Install Node.js (LTS) and reopen the terminal, or add Node to PATH." -ForegroundColor Red
  exit 1
}

function Ensure-NpmInstall($dir, $name) {
  $nm = Join-Path $dir "node_modules"
  if (-not (Test-Path $nm)) {
    Write-Host "Installing npm dependencies for $name (first run)..." -ForegroundColor Yellow
    Push-Location $dir
    npm install
    if ($LASTEXITCODE -ne 0) {
      Pop-Location
      Write-Host "npm install failed in $name" -ForegroundColor Red
      exit 1
    }
    Pop-Location
  }
}
Ensure-NpmInstall $Doctor "doctorwebapp"
Ensure-NpmInstall $Admin "adminwebapp"
Ensure-NpmInstall $UserApp "UserApp"

$VenvPy = Join-Path $Backend ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPy)) {
  Write-Host "No backend\.venv - create it first:  cd backend; py -3.12 -m venv .venv" -ForegroundColor Yellow
  exit 1
}

Write-Host ""
Write-Host "Optional: Docker Compose (Postgres + Redis on ports from docker-compose.yml)..." -ForegroundColor Cyan
Push-Location $Backend
$ErrorActionPreference = "Continue"
docker compose up -d
if ($LASTEXITCODE -ne 0) {
  Write-Host "docker compose skipped or failed — OK if you use Supabase/local Postgres + Redis (see backend/README.MD)." -ForegroundColor Yellow
}
$ErrorActionPreference = "Stop"
Pop-Location

# Seed idempotent demo clinic + doctor so UserApp "Find a clinic" is not empty (same as run_local.ps1).
$ApiCmd = "Set-Location '$Backend'; & '$VenvPy' -m alembic upgrade head; & '$VenvPy' scripts/seed_demo_clinic.py; & '$VenvPy' -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"

# Use npm.cmd so new windows don't hit npm.ps1 execution-policy edge cases on Windows.
$DoctorCmd = "Set-Location '$Doctor'; npm.cmd run dev"
$AdminCmd = "Set-Location '$Admin'; npm.cmd run dev"
$UserAppCmd = "Set-Location '$UserApp'; npm.cmd start"

Start-Process powershell -WorkingDirectory $Backend -ArgumentList "-NoExit", "-Command", $ApiCmd
Start-Sleep -Seconds 2
Start-Process powershell -WorkingDirectory $Doctor -ArgumentList "-NoExit", "-Command", $DoctorCmd
Start-Sleep -Seconds 1
Start-Process powershell -WorkingDirectory $Admin -ArgumentList "-NoExit", "-Command", $AdminCmd
Start-Sleep -Seconds 1
Start-Process powershell -WorkingDirectory $UserApp -ArgumentList "-NoExit", "-Command", $UserAppCmd

Write-Host ""
Write-Host "Opened 4 windows: API, Doctor (5173), Admin (5174), UserApp (Expo)." -ForegroundColor Green
Write-Host "Wait until the Doctor and Admin windows show:  VITE ... ready  - then open the URLs below." -ForegroundColor DarkYellow
Write-Host "(If the browser says connection refused, the dev server is not running yet or crashed - read that window for errors.)" -ForegroundColor DarkYellow
Write-Host ""

Write-Host "Checking localhost ports (about 12 seconds after Vite starts)..." -ForegroundColor Cyan
Start-Sleep -Seconds 12
foreach ($port in @(5173, 5174)) {
  $ok = $false
  try {
    $t = Test-NetConnection -ComputerName 127.0.0.1 -Port $port -WarningAction SilentlyContinue -ErrorAction SilentlyContinue
    if ($t -and $t.TcpTestSucceeded) { $ok = $true }
  } catch { }
  if ($ok) {
    Write-Host "  Port $port : reachable (Vite is listening)" -ForegroundColor Green
  } else {
    Write-Host "  Port $port : NOT reachable - check that PowerShell window for errors, or run only that app:  .\start_doctor_panel.ps1  or  .\start_admin_panel.ps1" -ForegroundColor Red
  }
}

Write-Host "Checking API backend (8000) - wait if migrations are still running..." -ForegroundColor Cyan
$apiOk = $false
for ($i = 0; $i -lt 8; $i++) {
  try {
    $r = Invoke-WebRequest -Uri "http://127.0.0.1:8000/health" -UseBasicParsing -TimeoutSec 4 -ErrorAction Stop
    if ($r.StatusCode -eq 200) { $apiOk = $true; break }
  } catch { }
  if (-not $apiOk -and $i -lt 7) { Start-Sleep -Seconds 4 }
}
if ($apiOk) {
  Write-Host "  API http://127.0.0.1:8000/health : OK (login should work; if not, hard-refresh the browser)" -ForegroundColor Green
} else {
  Write-Host "  API :8000 not up yet - keep the first (API) window open until you see 'Uvicorn running'." -ForegroundColor Yellow
  Write-Host "  Admin login 502 / doctor errors until then are normal (nothing to proxy to)." -ForegroundColor Yellow
}
Write-Host ""
Write-Host "  Swagger / API    http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "  Doctor panel     http://127.0.0.1:5173" -ForegroundColor White
Write-Host "  Admin panel      http://127.0.0.1:5174" -ForegroundColor White
Write-Host "  User app         Expo window (scan QR or press w for web)" -ForegroundColor White
Write-Host ""
Write-Host "Optional .env files:" -ForegroundColor DarkGray
Write-Host "  frontend\doctorwebapp\.env  VITE_GOOGLE_MAPS_API_KEY; leave VITE_API_BASE_URL unset to use Vite proxy (no CORS). If set to :8000, API must allow that origin (see backend CORS)." -ForegroundColor DarkGray
Write-Host "  frontend\adminwebapp\.env    optional; omit VITE_API_BASE_URL to use Vite proxy to :8000" -ForegroundColor DarkGray
Write-Host "  frontend\UserApp\.env        EXPO_PUBLIC_API_URL=http://127.0.0.1:8000" -ForegroundColor DarkGray
Write-Host "  (Physical phone: use your PC LAN IP instead of 127.0.0.1)" -ForegroundColor DarkGray
Write-Host ""
