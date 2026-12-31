param(
  [int]$Port = 8787,
  [string]$BrowserPath = '',
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$url = "http://127.0.0.1:$Port/"

function Test-GameServer {
  try {
    $response = Invoke-WebRequest -Uri ($url + 'api/health') -UseBasicParsing -TimeoutSec 2
    return ($response.StatusCode -eq 200 -and $response.Content -match 'backrooms-echo')
  } catch {
    return $false
  }
}

function Start-GameServer {
  $distIndex = Join-Path $root 'dist\index.html'
  if (-not (Test-Path $distIndex)) {
    throw "Missing dist\index.html. Run npm install and npm run build in $root first."
  }
  $node = Get-Command node -ErrorAction SilentlyContinue
  if (-not $node) {
    throw 'Node.js 20+ was not found in PATH. Install it from https://nodejs.org/ and try again.'
  }
  $logDir = Join-Path $root 'logs'
  if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir | Out-Null }
  $outLog = Join-Path $logDir 'server.out.log'
  $errLog = Join-Path $logDir 'server.err.log'
  $env:PORT = "$Port"
  $process = Start-Process -FilePath $node.Source -ArgumentList 'server/index.js' `
    -WorkingDirectory $root -WindowStyle Hidden `
    -RedirectStandardOutput $outLog -RedirectStandardError $errLog -PassThru
  Set-Content -Path (Join-Path $root '.game-server.pid') -Value $process.Id -Encoding Ascii
  for ($i = 0; $i -lt 48; $i += 1) {
    Start-Sleep -Milliseconds 250
    if (Test-GameServer) { return }
  }
  throw "The game server did not become ready on port $Port. See logs\server.err.log for details."
}

if (-not (Test-GameServer)) { Start-GameServer }

if ($NoBrowser) {
  Write-Output "SERVER_READY $url"
  exit 0
}

$opened = $false
if ($BrowserPath -and (Test-Path $BrowserPath)) {
  Start-Process -FilePath $BrowserPath -ArgumentList @('--new-window', $url)
  $opened = $true
}
if (-not $opened) {
  $candidates = @(
    'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Google\Chrome\Application\chrome.exe',
    'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
  )
  foreach ($candidate in $candidates) {
    if (Test-Path $candidate) {
      Start-Process -FilePath $candidate -ArgumentList @('--new-window', $url)
      $opened = $true
      break
    }
  }
}
if (-not $opened) { Start-Process $url }
Write-Output "OPENED $url"
