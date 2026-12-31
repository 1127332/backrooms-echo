param([switch]$NoOpen)
# 后室：回声 · 固定公网联机一键启动
# 1) 确保本机 Node 服务在 8787 运行  2) 确保 Tailscale 在线
# 3) 确保 Tailscale Funnel 指向 8787  4) 验证公网 /api/health 并打开公网地址
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$publicUrl = 'https://desktop-78mme3q.tail8be3c9.ts.net/'
$localHealth = 'http://127.0.0.1:8787/api/health'
$publicHealth = $publicUrl + 'api/health'

function Write-Step([string]$text) { Write-Host "[后室·公网] $text" -ForegroundColor Cyan }
function Write-Ok([string]$text) { Write-Host "  OK  $text" -ForegroundColor Green }
function Write-Bad([string]$text) { Write-Host "  !!  $text" -ForegroundColor Red }
function Test-Health([string]$url, [int]$timeout = 4) {
  try {
    $r = Invoke-WebRequest -Uri $url -TimeoutSec $timeout -UseBasicParsing
    return ($r.StatusCode -eq 200 -and $r.Content -match '"ok"\s*:\s*true')
  } catch { return $false }
}

Write-Host ''
Write-Host '============================================================' -ForegroundColor DarkGray
Write-Host '        后室：回声  ·  公网联机一键启动' -ForegroundColor White
Write-Host '============================================================' -ForegroundColor DarkGray

Write-Step '检查本机游戏服务 (127.0.0.1:8787)…'
if (-not (Test-Health $localHealth 2)) {
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'ensure-game-server.ps1')
  Start-Sleep -Milliseconds 400
}
if (Test-Health $localHealth 2) {
  Write-Ok '本地游戏服务正在运行'
} else {
  Write-Bad '无法启动本地游戏服务。请确认已安装 Node.js，并查看 logs\server.err.log。'
  exit 1
}

Write-Step '检查 Tailscale 是否在线…'
$ts = (Get-Command tailscale.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if (-not $ts) { $ts = 'C:\Program Files\Tailscale\tailscale.exe' }
if (-not (Test-Path $ts)) {
  Write-Bad '找不到 Tailscale。请先安装：winget install --id Tailscale.Tailscale --exact'
  exit 1
}
$tsStatus = & $ts status 2>&1 | Out-String
if ($LASTEXITCODE -ne 0 -or $tsStatus -match 'Logged out|NeedsLogin') {
  Write-Bad 'Tailscale 尚未登录/连接。请打开 Tailscale 托盘登录后，再双击本启动器。'
  exit 1
}
Write-Ok 'Tailscale 已连接'

Write-Step '确认 Tailscale Funnel 已把 8787 发布到公网…'
$funnelOut = & $ts funnel --bg 8787 2>&1 | Out-String
if ($funnelOut -match 'not enabled|未启用') {
  Write-Bad '此 tailnet 还未启用 Funnel。请打开 Tailscale 管理后台启用 Funnel 后重试。'
  Write-Host $funnelOut
  exit 1
}
$funnelStatus = & $ts funnel status 2>&1 | Out-String
if ($funnelStatus -notmatch 'Funnel on' -or $funnelStatus -notmatch 'desktop-78mme3q\.tail8be3c9\.ts\.net') {
  Write-Bad 'Funnel 状态异常。请查看以下输出：'
  Write-Host $funnelStatus
  exit 1
}
Write-Ok 'Funnel 正常：8787 → 固定公网地址'

Write-Step '从公网验证入口 (等待证书/隧道就绪)…'
$publicOk = $false
for ($i = 0; $i -lt 6; $i++) {
  if (Test-Health $publicHealth 6) { $publicOk = $true; break }
  Start-Sleep -Seconds 2
}
if ($publicOk) { Write-Ok '公网健康检查通过' }
else { Write-Bad '公网健康检查暂未通过（可能刚启动需要几秒，或被本机网络拦截）；仍会尝试打开地址。' }

if (-not $NoOpen) {
  try { Set-Clipboard -Value $publicUrl } catch { try { $publicUrl | clip.exe } catch {} }
}
Write-Host ''
Write-Host '============================================================' -ForegroundColor DarkGray
Write-Host "  固定公网地址：$publicUrl" -ForegroundColor Green
if (-not $NoOpen) { Write-Host '  （已复制到剪贴板，发给好友即可）' -ForegroundColor Gray }
Write-Host '  1. 你打开页面后点「创建联机房间」' -ForegroundColor White
Write-Host '  2. 把 4 位房间码发给好友' -ForegroundColor White
Write-Host '  3. 好友打开上面的链接，输入房间码加入' -ForegroundColor White
Write-Host '  不需要填写服务器地址；HTTPS 证书与端口转发都已自动处理' -ForegroundColor DarkGray
Write-Host '  保持这台电脑开机联网；关闭此窗口不影响后台游戏服务。' -ForegroundColor DarkGray
Write-Host '============================================================' -ForegroundColor DarkGray

if (-not $NoOpen) {
  $edge = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1
  try {
    if ($edge) { Start-Process -FilePath $edge -ArgumentList $publicUrl } else { Start-Process $publicUrl }
  } catch { Write-Bad '无法自动打开浏览器，请手动复制上面的地址。' }
}
if ($publicOk) { exit 0 } else { exit 2 }
