# Run Alembic only (same venv / Python rules as run_local.ps1).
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
    Write-Host ".venv is not Python 3.11–3.13. Remove .venv and run run_local.ps1 or py -3.12 -m venv .venv" -ForegroundColor Red
    Write-Host "See WINDOWS_SETUP.txt" -ForegroundColor Yellow
    exit 1
  }
  $PyExe = $venvPython
}
else {
  $pyVer = Find-PyLauncherVersion
  if (-not $pyVer) {
    Write-Host "No .venv and no py -3.12/-3.11/-3.13. See WINDOWS_SETUP.txt" -ForegroundColor Red
    exit 1
  }
  Write-Host "Creating .venv with py $pyVer ..." -ForegroundColor Cyan
  & py $pyVer -m venv .venv
  $PyExe = $venvPython
}

Write-Host "Using $PyExe" -ForegroundColor Cyan
& $PyExe -m pip install -U pip setuptools wheel
& $PyExe -m pip install -r requirements.txt
& $PyExe -m alembic upgrade head
Write-Host "Done: alembic upgrade head" -ForegroundColor Green
