# Doctor web app only — Vite on http://127.0.0.1:5173
# Run:  powershell -ExecutionPolicy Bypass -File .\start_doctor_panel.ps1

$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
$Doctor = Join-Path $Root "frontend\doctorwebapp"

if (-not (Test-Path $Doctor)) {
  Write-Host "Missing folder: $Doctor" -ForegroundColor Red
  exit 1
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Write-Host "npm not found in PATH. Install Node.js LTS." -ForegroundColor Red
  exit 1
}
$nm = Join-Path $Doctor "node_modules"
if (-not (Test-Path $nm)) {
  Write-Host "Running npm install in doctorwebapp..." -ForegroundColor Yellow
  Push-Location $Doctor
  npm.cmd install
  if ($LASTEXITCODE -ne 0) { Pop-Location; exit 1 }
  Pop-Location
}

Write-Host "Starting Doctor Vite — wait for 'VITE ... ready', then open http://127.0.0.1:5173" -ForegroundColor Cyan
Write-Host ""
Set-Location $Doctor
npm.cmd run dev
