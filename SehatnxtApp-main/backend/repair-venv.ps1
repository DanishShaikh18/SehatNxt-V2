# Reinstall console scripts so uvicorn/pip launchers match this folder (after moving the project).
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$py = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $py)) {
    Write-Host "No .venv here. Create with: py -3.12 -m venv .venv" -ForegroundColor Red
    exit 1
}
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"

Write-Host "Reinstalling uvicorn (fixes 'Fatal error in launcher' if venv was moved)..." -ForegroundColor Cyan
& $py -m pip install --force-reinstall --no-cache-dir uvicorn
if ($LASTEXITCODE -ne 0) { $ErrorActionPreference = $prevEap; exit $LASTEXITCODE }

Write-Host "Reinstalling pydantic-core (fixes pydantic_core._pydantic_core)..." -ForegroundColor Cyan
& $py -m pip uninstall -y pydantic-core pydantic
& $py -m pip install --no-cache-dir "pydantic-core==2.27.2" "pydantic[email]==2.10.4" "pydantic-settings==2.7.1"
if ($LASTEXITCODE -ne 0) { $ErrorActionPreference = $prevEap; exit $LASTEXITCODE }

Write-Host "Reinstalling asyncpg (fixes asyncpg.protocol.protocol)" -ForegroundColor Cyan
& $py -m pip install --no-cache-dir --force-reinstall "asyncpg==0.30.0"
if ($LASTEXITCODE -ne 0) { $ErrorActionPreference = $prevEap; exit $LASTEXITCODE }

Write-Host "Reinstalling greenlet (fixes greenlet._greenlet)" -ForegroundColor Cyan
& $py -m pip install --no-cache-dir --force-reinstall "greenlet==3.4.0"
if ($LASTEXITCODE -ne 0) { $ErrorActionPreference = $prevEap; exit $LASTEXITCODE }

$ErrorActionPreference = $prevEap
Write-Host "Done. Use:  .\run-api.ps1" -ForegroundColor Green
