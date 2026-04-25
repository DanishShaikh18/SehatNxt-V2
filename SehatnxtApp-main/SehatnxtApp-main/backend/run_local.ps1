# Sehat Nxt backend — Windows
# Uses .venv with Python 3.12 / 3.11 / 3.13 so pip gets binary wheels (asyncpg, pydantic-core).
# Python 3.14 often has no wheels → source builds → requires MSVC + Rust.
#
# Does NOT start Docker. Configure backend/.env first (Postgres + Redis: local, Supabase, or docker-compose).
# See README.MD — "Without Docker" (B1/B2) or optional Docker Compose.
#
# Usage:  cd backend
#         .\run_local.ps1
#
# See WINDOWS_SETUP.txt if pip still fails.

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Test-PythonOk {
  param([string]$PythonExe)
  if (-not (Test-Path $PythonExe)) { return $false }
  $null = & $PythonExe -c "import sys; sys.exit(0 if (3,11) <= sys.version_info[:2] <= (3,13) else 1)" 2>$null
  return $LASTEXITCODE -eq 0
}

function Find-PyLauncherVersion {
  if (-not (Get-Command py -ErrorAction SilentlyContinue)) { return $null }
  foreach ($ver in @("-3.12", "-3.11", "-3.13")) {
    $null = & py $ver -c "import sys; sys.exit(0 if (3,11) <= sys.version_info[:2] <= (3,13) else 1)" 2>$null
    if ($LASTEXITCODE -eq 0) { return $ver }
  }
  return $null
}

$venvPython = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"

if (Test-Path $venvPython) {
  if (-not (Test-PythonOk $venvPython)) {
    Write-Host ""
    Write-Host "This project's .venv was created with Python 3.14 or an unsupported version." -ForegroundColor Red
    Write-Host "Remove it and recreate with 3.12:" -ForegroundColor Yellow
    Write-Host "  Remove-Item -Recurse -Force .venv"
    Write-Host "  py -3.12 -m venv .venv"
    Write-Host "  .\.venv\Scripts\Activate.ps1"
    Write-Host "  python -m pip install -r requirements.txt"
    Write-Host ""
    Write-Host "See WINDOWS_SETUP.txt" -ForegroundColor Yellow
    exit 1
  }
  $PyExe = $venvPython
  Write-Host "Using venv: $PyExe" -ForegroundColor Cyan
}
else {
  $pyVer = Find-PyLauncherVersion
  if (-not $pyVer) {
    Write-Host ""
    Write-Host "No Python 3.11–3.13 found via the 'py' launcher." -ForegroundColor Red
    Write-Host "Install Python 3.12 (64-bit) from https://www.python.org/downloads/windows/"
    Write-Host "Then:  py -3.12 -m venv .venv"
    Write-Host ""
    Write-Host "See WINDOWS_SETUP.txt" -ForegroundColor Yellow
    exit 1
  }
  Write-Host "Creating .venv with py $pyVer ..." -ForegroundColor Cyan
  & py $pyVer -m venv .venv
  $PyExe = $venvPython
  if (-not (Test-Path $PyExe)) {
    Write-Host "Failed to create .venv" -ForegroundColor Red
    exit 1
  }
}

& $PyExe -m pip install -U pip setuptools wheel
& $PyExe -m pip install -r requirements.txt
& $PyExe -m alembic upgrade head
& $PyExe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
