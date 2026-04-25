# Run from any folder. Forwards phone 127.0.0.1:8081 and :8000 to this PC.
# Set ADB to full path of adb.exe if it is not on PATH and not under default locations.
$ErrorActionPreference = "Stop"
. "$PSScriptRoot\Resolve-Adb.ps1"
$adb = Get-AdbExecutable
if (-not $adb) {
  Write-Host "adb.exe not found. Do one of:" -ForegroundColor Red
  Write-Host "  1) Add Android platform-tools to your User PATH, or" -ForegroundColor Yellow
  Write-Host "  2) `$env:ADB = 'C:\path\to\platform-tools\adb.exe' then run this script again." -ForegroundColor Yellow
  exit 1
}
Write-Host "Using: $adb" -ForegroundColor DarkGray
& $adb kill-server 2>$null
& $adb start-server
& $adb devices
& $adb reverse tcp:8081 tcp:8081
& $adb reverse tcp:8000 tcp:8000
& $adb reverse --list
