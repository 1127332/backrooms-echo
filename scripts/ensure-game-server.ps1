# v1.14.1: ensure the local Backrooms Echo server is listening on 8787.
# Called at Windows logon by the BackroomsEchoServer startup entry (and can be
# run manually). Safe to run repeatedly: if /api/health already responds it
# does nothing. The Tailscale Funnel publishes 8787 at
# https://desktop-78mme3q.tail8be3c9.ts.net/.
$ErrorActionPreference = 'SilentlyContinue'
$root = Split-Path -Parent $PSScriptRoot
function Test-GameHealth {
  try {
    $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8787/api/health' -TimeoutSec 2 -UseBasicParsing
    return ($r.StatusCode -eq 200)
  } catch { return $false }
}
if (Test-GameHealth) { exit 0 }
$logs = Join-Path $root 'logs'
New-Item -ItemType Directory -Path $logs -Force | Out-Null
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) {
  $fallback = 'C:\Program Files\nodejs\node.exe'
  if (Test-Path $fallback) { $node = $fallback }
}
if (-not $node) { exit 1 }
Start-Process -FilePath $node -ArgumentList 'server/index.js' -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logs 'server.out.log') -RedirectStandardError (Join-Path $logs 'server.err.log')
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Milliseconds 500
  if (Test-GameHealth) { exit 0 }
}
exit 1
