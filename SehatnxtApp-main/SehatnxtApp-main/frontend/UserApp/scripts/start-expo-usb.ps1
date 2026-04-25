# USB debugging: forwards phone 127.0.0.1:8081 and :8000 to this PC.
# Requires: Device connected, USB debugging on, UserApp .env using 127.0.0.1 for API + auth redirect.

$ErrorActionPreference = "Stop"
. "$PSScriptRoot\Resolve-Adb.ps1"
$adb = Get-AdbExecutable
if (-not $adb) {
  Write-Host "adb.exe not found. Set `$env:ADB to your platform-tools\adb.exe or add platform-tools to PATH." -ForegroundColor Red
  exit 1
}

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host ""
Write-Host "Using adb: $adb" -ForegroundColor DarkGray
Write-Host "Forwarding phone 127.0.0.1 -> this PC (Metro 8081, API 8000)..." -ForegroundColor Cyan
& $adb kill-server 2>$null
& $adb start-server
& $adb devices
& $adb reverse tcp:8081 tcp:8081
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& $adb reverse tcp:8000 tcp:8000
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& $adb reverse --list

Write-Host "OK. In UserApp .env use EXPO_PUBLIC_API_URL and EXPO_PUBLIC_AUTH_REDIRECT_URL with 127.0.0.1 (see file header)." -ForegroundColor Yellow
Write-Host "Starting Expo (Expo Go + localhost)..." -ForegroundColor Cyan
Write-Host ""

npx expo start --go --clear --localhost --port 8081
