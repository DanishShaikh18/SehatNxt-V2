# Returns full path to adb.exe (PowerShell does not run "adb" from the current folder — use .\adb.exe or PATH).
function Get-AdbExecutable {
  if ($env:ADB -and (Test-Path -LiteralPath $env:ADB)) {
    return (Resolve-Path -LiteralPath $env:ADB).Path
  }
  $fromPath = Get-Command adb -ErrorAction SilentlyContinue
  if ($fromPath) {
    return $fromPath.Source
  }
  $candidates = @(
    "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe",
    "$env:USERPROFILE\Downloads\platform-tools-latest-windows\platform-tools\adb.exe"
  )
  foreach ($c in $candidates) {
    if (Test-Path -LiteralPath $c) {
      return (Resolve-Path -LiteralPath $c).Path
    }
  }
  return $null
}
