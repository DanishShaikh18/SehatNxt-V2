# Expo --tunnel uses ngrok (@expo/ngrok). Typical errors:
#   "remote gone away", "session closed", "failed to start tunnel",
#   "Cannot read properties of undefined (reading 'body')"
# These are ngrok / Expo tunnel infra — not your app code.
#
# USE THIS PROJECT SCRIPT (retry + LAN fallback is only here):
#   cd frontend\UserApp
#   npm run tunnel
#   npm run start:tunnel
#
# Raw "npx expo start --tunnel" has NO fallback — use LAN instead when tunnel is down:
#   npm run start:lan
#
# Optional: https://dashboard.ngrok.com/get-started/your-authtoken
#   setx NGROK_AUTH_TOKEN "your_token"  (then new terminal)

$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host ""
Write-Host "Starting Expo with --tunnel (ngrok). If it fails, LAN starts next." -ForegroundColor Cyan
Write-Host "Reliable same-Wi-Fi dev: npm run start:lan" -ForegroundColor DarkGray
Write-Host ""

if ($env:NGROK_AUTH_TOKEN) {
  Write-Host "NGROK_AUTH_TOKEN is set." -ForegroundColor DarkGray
}

# First attempt: tunnel
npx expo start --go --clear --tunnel --port 8081
$tunnelExit = $LASTEXITCODE

# Tunnel often fails fast (non-zero). One retry helps transient ngrok blips.
if ($tunnelExit -ne 0) {
  Write-Host ""
  Write-Host "Tunnel failed (exit $tunnelExit). Retrying once in 6 seconds..." -ForegroundColor Yellow
  Start-Sleep -Seconds 6
  npx expo start --go --clear --tunnel --port 8081
  $tunnelExit = $LASTEXITCODE
}

if ($tunnelExit -ne 0) {
  Write-Host ""
  Write-Host "Tunnel still failing. Starting Metro on LAN (same Wi-Fi as this PC)." -ForegroundColor Yellow
  Write-Host "Set EXPO_PUBLIC_API_URL to http://YOUR_PC_LAN_IP:8000 for a physical phone." -ForegroundColor DarkGray
  Write-Host "Status: https://status.ngrok.com/" -ForegroundColor DarkGray
  Write-Host ""
  npx expo start --go --clear --lan --port 8081
}

exit $LASTEXITCODE
