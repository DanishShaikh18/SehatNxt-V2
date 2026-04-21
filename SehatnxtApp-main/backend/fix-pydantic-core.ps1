# Fixes broken native wheels after a copied/moved venv (wrong paths or incomplete .pyd files):
#   - pydantic_core._pydantic_core
#   - asyncpg.protocol.protocol
#   - greenlet._greenlet (SQLAlchemy async)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$py = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $py)) {
    Write-Host "No .venv here. Run from backend folder:" -ForegroundColor Yellow
    Write-Host "  py -3.12 -m venv .venv" -ForegroundColor Yellow
    Write-Host "  .\.venv\Scripts\pip.exe install -r requirements.txt" -ForegroundColor Yellow
    exit 1
}

# Pip writes warnings to stderr; with $ErrorActionPreference Stop, PowerShell treats them as errors.
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"

Write-Host "Reinstalling pydantic-core + pydantic (no cache)..." -ForegroundColor Cyan
& $py -m pip uninstall -y pydantic-core pydantic
& $py -m pip install --no-cache-dir "pydantic-core==2.27.2" "pydantic[email]==2.10.4" "pydantic-settings==2.7.1"
if ($LASTEXITCODE -ne 0) { $ErrorActionPreference = $prevEap; exit $LASTEXITCODE }

Write-Host "Reinstalling asyncpg (no cache)..." -ForegroundColor Cyan
& $py -m pip install --no-cache-dir --force-reinstall "asyncpg==0.30.0"
if ($LASTEXITCODE -ne 0) { $ErrorActionPreference = $prevEap; exit $LASTEXITCODE }

Write-Host "Reinstalling greenlet (no cache)..." -ForegroundColor Cyan
& $py -m pip install --no-cache-dir --force-reinstall "greenlet==3.4.0"
if ($LASTEXITCODE -ne 0) { $ErrorActionPreference = $prevEap; exit $LASTEXITCODE }

$ErrorActionPreference = $prevEap

Write-Host "Verify imports..." -ForegroundColor Cyan
& $py -c "import pydantic_core; import pydantic; import asyncpg; import greenlet._greenlet; print('native wheels OK')"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Next:  .\run-api.ps1" -ForegroundColor Green
