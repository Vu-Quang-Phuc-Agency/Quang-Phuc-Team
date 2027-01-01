# Build the app on this Windows machine and ship it to the Windows VPS.
#   powershell -ExecutionPolicy Bypass -File deploy/windows/deploy.ps1
# Needs: pnpm, OpenSSH client, SSH access to the VPS (see enable-ssh.ps1 and docs/06-deploy.md).

param(
  [string]$SshHost = "qpteam-vps",
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
function Write-Step($msg) { Write-Host "==> $msg" -ForegroundColor Cyan }

$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $Root

$EnvFile = Join-Path $Root "deploy\.env.production"
if (-not (Test-Path $EnvFile)) { throw "Thieu deploy\.env.production (xem deploy\.env.production.example)." }

if (-not $SkipBuild) {
  Write-Step "Build standalone"
  $buildEnv = @{
    NEXT_STANDALONE         = "1"
    NEXT_TELEMETRY_DISABLED = "1"
    HUSKY                   = "0"
    # Placeholders: real values are read from .env.production on the VPS at runtime.
    DB_URL                  = "postgresql://build:build@127.0.0.1:5432/build"
    BETTER_AUTH_SECRET      = "build-only-secret-0123456789abcdef0123456789"
    BETTER_AUTH_URL         = "https://vuquangphuc.com"
    STORAGE_DRIVER          = "local"
    TIKTOK_PROVIDER         = "free"
  }
  # Turbopack's build cache once served a stale tokens.css (old colours, no landing motion).
  # Production builds are rare, so always start from a clean cache.
  if (Test-Path ".next\cache\turbopack") { Remove-Item ".next\cache\turbopack" -Recurse -Force }
  $saved = @{}
  foreach ($k in $buildEnv.Keys) { $saved[$k] = [Environment]::GetEnvironmentVariable($k); [Environment]::SetEnvironmentVariable($k, $buildEnv[$k]) }
  try {
    pnpm build
    if ($LASTEXITCODE -ne 0) { throw "pnpm build that bai." }
  } finally {
    foreach ($k in $saved.Keys) { [Environment]::SetEnvironmentVariable($k, $saved[$k]) }
  }
}

Write-Step "Thu thu vien xu ly anh trong goi"
# The package only holds what the build traced. Resize one picture with the packaged copy before shipping it.
Push-Location ".next\standalone"
try {
  node -e "require('sharp')({create:{width:8,height:8,channels:3,background:'red'}}).webp().toBuffer().then(()=>process.exit(0),()=>process.exit(1))"
  if ($LASTEXITCODE -ne 0) { throw "Goi build thieu thu vien sharp, khong gui len VPS." }
} finally { Pop-Location }

Write-Step "Dong goi"
$Stage = Join-Path $env:TEMP "qpteam-stage"
$Zip = Join-Path $env:TEMP "qpteam-app.zip"
if (Test-Path $Stage) { Remove-Item $Stage -Recurse -Force }
if (Test-Path $Zip) { Remove-Item $Zip -Force }
# pnpm's node_modules relies on junctions with absolute targets. Copy without them (/XJ) and record
# each one as "path|target" relative to the app folder; server-setup.ps1 recreates them on the VPS.
# Local uploads (storage) and the local .env must never be shipped.
$Standalone = (Resolve-Path ".next\standalone").Path
robocopy $Standalone $Stage /E /XJ /NFL /NDL /NJH /NJS /NP /XD "$Standalone\storage" "$Standalone\content" /XF ".env" ".env.*" | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy standalone loi ($LASTEXITCODE)." }
$links = New-Object System.Collections.Generic.List[string]
$stack = New-Object System.Collections.Stack
$stack.Push($Standalone)
while ($stack.Count) {
  $dir = $stack.Pop()
  foreach ($child in [IO.Directory]::GetDirectories($dir)) {
    if ([IO.File]::GetAttributes($child) -band [IO.FileAttributes]::ReparsePoint) {
      $target = (Get-Item $child).Target | Select-Object -First 1
      if (-not $target.StartsWith($Standalone)) { throw "Junction tro ra ngoai standalone: $child" }
      $links.Add($child.Substring($Standalone.Length + 1) + "|" + $target.Substring($Standalone.Length + 1))
    } elseif ($child -ne "$Standalone\storage") {
      $stack.Push($child)
    }
  }
}
[IO.File]::WriteAllLines("$Stage\junctions.txt", $links)
robocopy ".next\static" "$Stage\.next\static" /E /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy static loi ($LASTEXITCODE)." }
robocopy "public" "$Stage\public" /E /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy public loi ($LASTEXITCODE)." }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($Stage, $Zip, [IO.Compression.CompressionLevel]::Fastest, $false)
Remove-Item $Stage -Recurse -Force
Write-Host ("    {0:N0} MB" -f ((Get-Item $Zip).Length / 1MB))

Write-Step "Gui len $SshHost"
# Without these a dropped connection would hang here for ever.
$SshOptions = @("-o", "ConnectTimeout=20", "-o", "ServerAliveInterval=10", "-o", "ServerAliveCountMax=6")
ssh @SshOptions $SshHost "New-Item -ItemType Directory -Force -Path C:\qpteam\incoming | Out-Null"
if ($LASTEXITCODE -ne 0) { throw "Khong SSH duoc vao $SshHost." }
# Check every copy: a half-sent package must never reach the install step.
foreach ($copy in @(
    @($Zip, "app.zip"),
    @($EnvFile, ".env.production"),
    @((Join-Path $PSScriptRoot "server-setup.ps1"), "server-setup.ps1"))) {
  scp @SshOptions $copy[0] "${SshHost}:C:/qpteam/incoming/$($copy[1])"
  if ($LASTEXITCODE -ne 0) { throw "scp that bai: $($copy[1])" }
}
Remove-Item $Zip -Force

Write-Step "Cai dat tren VPS"
ssh @SshOptions $SshHost "powershell -ExecutionPolicy Bypass -File C:\qpteam\incoming\server-setup.ps1"
if ($LASTEXITCODE -ne 0) {
  # The connection may have dropped after the install finished, so ask the server which build it runs.
  $built = (Get-Content (Join-Path $Root ".next\BUILD_ID") -Raw).Trim()
  $running = "$(ssh @SshOptions $SshHost 'Get-Content C:\qpteam\app\.next\BUILD_ID')".Trim()
  if ($running -ne $built) { throw "Cai dat tren VPS that bai. VPS dang chay ban: $running" }
  Write-Host "  Ket noi bi ngat giua chung, nhung ban moi da cai xong."
}

Write-Step "Xong. Kiem tra: https://vuquangphuc.com/api/health"
