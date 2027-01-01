# Runs ON the Windows VPS (called by deploy.ps1 over SSH, as Administrator).
# Installs Node 24 if needed, swaps in the new build and (re)starts the "qpteam-web" task on port 80.

$ErrorActionPreference = "Stop"
function Write-Step($msg) { Write-Host "  -> $msg" }

$Base = "C:\qpteam"
$Incoming = "$Base\incoming"
$App = "$Base\app"
$Storage = "$Base\storage"
$Logs = "$Base\logs"
$TaskName = "qpteam-web"
New-Item -ItemType Directory -Force -Path $Storage, $Logs | Out-Null
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# --- Node 24 LTS (portable zip: the MSI installer fails with 1603 inside SSH sessions) ---
$NodeDir = "$Base\node"
$nodeExe = "$NodeDir\node.exe"
$needNode = $true
if (Test-Path $nodeExe) { $needNode = -not ((& $nodeExe -v) -like "v24.*") }
if ($needNode) {
  Write-Step "Cai Node 24 LTS"
  $sums = (Invoke-WebRequest "https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt" -UseBasicParsing).Content
  $match = [regex]::Match($sums, "([0-9a-f]{64})\s+(node-v24\.[0-9.]+-win-x64\.zip)")
  if (-not $match.Success) { throw "Khong tim thay ban Node 24." }
  $zipName = $match.Groups[2].Value
  $nodeZip = "$env:TEMP\$zipName"
  Invoke-WebRequest "https://nodejs.org/dist/latest-v24.x/$zipName" -OutFile $nodeZip -UseBasicParsing
  if ((Get-FileHash $nodeZip -Algorithm SHA256).Hash -ne $match.Groups[1].Value.ToUpper()) { throw "Node zip sai checksum." }
  if (Test-Path $NodeDir) { cmd /c rmdir /s /q "$NodeDir" }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Compression.ZipFile]::ExtractToDirectory($nodeZip, "$Base\node-tmp")
  Move-Item (Get-ChildItem "$Base\node-tmp" -Directory | Select-Object -First 1).FullName $NodeDir
  Remove-Item "$Base\node-tmp" -Recurse -Force
  Remove-Item $nodeZip -Force
}
Write-Step ("Node " + (& $nodeExe -v))

# --- Prepare the new build while the old one keeps serving visitors ---
Write-Step "Giai nen ban moi (web van chay)"
$new = "$Base\app-new"
$old = "$Base\app-old"
# The app folders contain junctions (node_modules, storage -> C:\qpteam\storage). Remove-Item -Recurse
# in Windows PowerShell can follow them and delete their targets; "rmdir /s" removes only the link.
function Remove-AppFolder($path) { if (Test-Path $path) { cmd /c rmdir /s /q "$path" } }
Remove-AppFolder $new
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory("$Incoming\app.zip", $new)
# Recreate pnpm's junctions (recorded by deploy.ps1). Their targets are absolute, so they already point
# at the final folder name and become right the moment app-new is renamed to app.
foreach ($line in Get-Content "$new\junctions.txt") {
  if (-not $line) { continue }
  $parts = $line.Split("|")
  $linkPath = Join-Path $new $parts[0]
  New-Item -ItemType Directory -Force -Path (Split-Path $linkPath) | Out-Null
  cmd /c mklink /J "$linkPath" "$(Join-Path $App $parts[1])" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Khong tao duoc junction $linkPath" }
}
# The app stores uploads under <cwd>\storage; keep them outside the app folder so deploys never wipe them.
cmd /c mklink /J "$new\storage" "$Storage" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Khong tao duoc junction storage" }
Remove-AppFolder $old

# --- Port 80 must be free for the app (IIS would hold it) ---
$iis = Get-Service W3SVC -ErrorAction SilentlyContinue
if ($iis -and $iis.Status -eq "Running") {
  Write-Step "Tat IIS (dang chiem cong 80)"
  Stop-Service W3SVC -Force
  Set-Service W3SVC -StartupType Disabled
}

function Stop-Web {
  if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) { Stop-ScheduledTask -TaskName $TaskName }
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
    Where-Object { $_.CommandLine -like "*$App*" -or $_.CommandLine -like "*server.js*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}
# Windows releases a stopped process's files a moment later, so a rename may need a few tries.
function Rename-AppFolder($path, $name) {
  for ($try = 1; ; $try++) {
    try { Rename-Item $path $name -ErrorAction Stop; return }
    catch { if ($try -ge 20) { throw }; Start-Sleep -Milliseconds 500 }
  }
}
function Test-Web($seconds) {
  for ($i = 0; $i -lt $seconds; $i++) {
    Start-Sleep -Seconds 1
    try {
      $r = Invoke-WebRequest "http://127.0.0.1/api/health" -UseBasicParsing -TimeoutSec 5
      if ($r.StatusCode -eq 200) { return $r.Content }
    } catch { }
  }
  return $null
}

# --- Swap: the site is down only from here until the new process answers ---
Write-Step "Trao ban moi"
$downSince = Get-Date
Stop-Web
if (Test-Path $App) { Rename-AppFolder $App "app-old" }
Rename-AppFolder $new "app"

if (Test-Path "$Base\.env.production") { Copy-Item "$Base\.env.production" "$Base\.env.production.old" -Force }
Move-Item "$Incoming\.env.production" "$Base\.env.production" -Force

# --- Start script: restarts node if it ever exits ---
@"
@echo off
cd /d $App
set NODE_ENV=production
set NEXT_TELEMETRY_DISABLED=1
set PORT=80
set HOSTNAME=0.0.0.0
:loop
echo [%date% %time%] starting >> "$Logs\web.log"
"$nodeExe" --env-file="$Base\.env.production" server.js >> "$Logs\web.log" 2>&1
echo [%date% %time%] exited with %errorlevel%, restarting in 5s >> "$Logs\web.log"
timeout /t 5 /nobreak > nul
goto loop
"@ | Set-Content -Path "$Base\start-web.cmd" -Encoding ascii

# --- Scheduled task: start at boot as SYSTEM ---
Write-Step "Dang ky tu khoi dong ($TaskName)"
$action = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c `"$Base\start-web.cmd`""
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 `
  -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal `
  -Settings $settings -Force | Out-Null

if (-not (Get-NetFirewallRule -Name "qpteam-http" -ErrorAction SilentlyContinue)) {
  Write-Step "Mo cong 80 tren tuong lua"
  New-NetFirewallRule -Name "qpteam-http" -DisplayName "qpteam web (HTTP 80)" -Direction Inbound `
    -Protocol TCP -LocalPort 80 -Action Allow | Out-Null
}

Start-ScheduledTask -TaskName $TaskName

# --- Health check; a build that does not answer is replaced by the previous one ---
Write-Step "Kiem tra /api/health"
$answer = Test-Web 60
if (-not $answer) {
  Write-Host "Ban moi khong len. 30 dong log cuoi:" -ForegroundColor Yellow
  Get-Content "$Logs\web.log" -Tail 30
  if (Test-Path $old) {
    Write-Step "Quay lai ban cu"
    Stop-Web
    Remove-AppFolder "$Base\app-failed"
    Rename-AppFolder $App "app-failed"
    Rename-AppFolder $old "app"
    if (Test-Path "$Base\.env.production.old") { Move-Item "$Base\.env.production.old" "$Base\.env.production" -Force }
    Start-ScheduledTask -TaskName $TaskName
    if (Test-Web 60) { Write-Host "  Da quay lai ban cu, web dang chay." -ForegroundColor Yellow }
    else { Write-Host "  Ban cu cung khong len!" -ForegroundColor Red }
  }
  exit 1
}
Remove-Item "$Incoming\app.zip" -Force
Remove-Item "$Base\.env.production.old" -Force -ErrorAction SilentlyContinue
Write-Host ("  Web ngat {0:N0} giay." -f ((Get-Date) - $downSince).TotalSeconds)
Write-Host "  Web dang chay: $answer" -ForegroundColor Green
