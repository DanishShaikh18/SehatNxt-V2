# Admin web app only — Vite on http://127.0.0.1:5174
# Run:  powershell -ExecutionPolicy Bypass -File .\start_admin_panel.ps1
# Keep this window open while you use the admin site.

$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
$Admin = Join-Path $Root "frontend\adminwebapp"

if (-not (Test-Path $Admin)) {
  Write-Host "Missing folder: $Admin" -ForegroundColor Red
  exit 1
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Write-Host "npm not found in PATH. Install Node.js LTS." -ForegroundColor Red
  exit 1
}
$nm = Join-Path $Admin "node_modules"
if (-not (Test-Path $nm)) {
  Write-Host "Running npm install in adminwebapp..." -ForegroundColor Yellow
  Push-Location $Admin
  npm.cmd install
  if ($LASTEXITCODE -ne 0) { Pop-Location; exit 1 }
  Pop-Location
}

Write-Host "Starting Admin Vite — wait for 'VITE ... ready', then open http://127.0.0.1:5174" -ForegroundColor Cyan
Write-Host ""
Set-Location $Admin
npm.cmd run dev
