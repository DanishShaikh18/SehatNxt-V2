# Free Doctor (5173) and Admin (5174) dev ports when you see "Port already in use"
# after re-running run_all_panels.ps1 without closing old Vite windows.
# Usage: powershell -ExecutionPolicy Bypass -File .\kill_vite_ports.ps1

$ports = @(5173, 5174)
foreach ($port in $ports) {
  try {
    $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    foreach ($c in $conns) {
      $procId = $c.OwningProcess
      if ($procId) {
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
        Write-Host "Stopped process $procId on port $port" -ForegroundColor Yellow
      }
    }
  } catch { }
}
Write-Host "Ports 5173 / 5174 cleared. Start Vite again or re-run run_all_panels.ps1." -ForegroundColor Green
