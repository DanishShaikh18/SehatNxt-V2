@echo off
REM Double-click or run from repo: falls back to LAN if ngrok tunnel fails
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-expo-tunnel.ps1"
