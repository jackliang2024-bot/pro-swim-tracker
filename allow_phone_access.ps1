# Run as Administrator (right-click -> Run with PowerShell / Run as administrator)
# to let your phone reach AquaTrack over the same Wi-Fi.
param(
  [int]$port = 8080
)

$ruleName = "AquaTrack ($port)"
$existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if (-not $existing) {
  New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port -Profile Any | Out-Null
}

$ips = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
  Select-Object -ExpandProperty IPAddress)
if ($ips.Count -eq 0) { $ips = @('127.0.0.1') }
$ip = $ips[0]

$listening = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if (-not $listening) {
  $dir = Split-Path -Parent $MyInvocation.MyCommand.Path
  $py = (Get-Command python -ErrorAction SilentlyContinue)
  $pyArgs = "serve_pool.py --host 0.0.0.0 --port $port"
  if (-not $py) { $py = (Get-Command py -ErrorAction SilentlyContinue) }
  if ($py) {
    Start-Process -FilePath $py.Source -ArgumentList $pyArgs -WorkingDirectory $dir -WindowStyle Minimized
    Start-Sleep -Seconds 2
  }
}

Write-Host ""
Write-Host "Done. On your phone (connected to the same Wi-Fi), open:" -ForegroundColor Green
foreach ($addr in $ips) {
  Write-Host "  http://${addr}:$port/" -ForegroundColor Cyan
}
Write-Host ""
Write-Host "Make sure the AquaTrack server is listening on 0.0.0.0 (this script starts it automatically if it wasn't running)." -ForegroundColor Yellow
Write-Host ""
pause
