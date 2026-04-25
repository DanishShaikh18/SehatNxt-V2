# Start API without relying on broken uvicorn.exe launchers (venv moved / copied from another PC).
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$py = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $py)) {
    Write-Host "Missing .venv. From this folder run:" -ForegroundColor Yellow
    Write-Host "  py -3.12 -m venv .venv" -ForegroundColor Yellow
    Write-Host "  .\.venv\Scripts\pip.exe install -r requirements.txt" -ForegroundColor Yellow
    exit 1
}
Write-Host "Starting uvicorn via: python -m uvicorn ..." -ForegroundColor DarkGray
& $py -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
