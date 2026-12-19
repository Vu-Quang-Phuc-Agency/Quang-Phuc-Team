# Run ONCE on the Windows VPS, in PowerShell "Run as Administrator".
# Installs OpenSSH Server, trusts the deploy machine's public key, opens port 22,
# and makes PowerShell the default SSH shell.
#
#   powershell -ExecutionPolicy Bypass -File enable-ssh.ps1 -PublicKey "ssh-ed25519 AAAA... name"

param(
  [Parameter(Mandatory = $true)][string]$PublicKey
)

$ErrorActionPreference = "Stop"

function Write-Step($msg) { Write-Host "==> $msg" -ForegroundColor Cyan }

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw "Hay mo PowerShell bang 'Run as Administrator' roi chay lai."
}

if (-not $PublicKey.StartsWith("ssh-")) { throw "PublicKey khong hop le (phai bat dau bang ssh-)." }

Write-Step "Cai OpenSSH Server"
if (-not (Get-Service sshd -ErrorAction SilentlyContinue)) {
  $installed = $false
  try {
    $cap = Get-WindowsCapability -Online -Name "OpenSSH.Server*" | Select-Object -First 1
    if ($cap) {
      Add-WindowsCapability -Online -Name $cap.Name | Out-Null
      $installed = [bool](Get-Service sshd -ErrorAction SilentlyContinue)
    }
  } catch {
    Write-Host "Add-WindowsCapability loi: $($_.Exception.Message). Thu cach tai truc tiep..." -ForegroundColor Yellow
  }
  if (-not $installed) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $zip = Join-Path $env:TEMP "OpenSSH-Win64.zip"
    Invoke-WebRequest "https://github.com/PowerShell/Win32-OpenSSH/releases/latest/download/OpenSSH-Win64.zip" -OutFile $zip -UseBasicParsing
    $dest = "C:\Program Files\OpenSSH"
    if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
    Expand-Archive $zip -DestinationPath "C:\Program Files" -Force
    Rename-Item "C:\Program Files\OpenSSH-Win64" "OpenSSH"
    & powershell -ExecutionPolicy Bypass -File "$dest\install-sshd.ps1"
    [Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path", "Machine") + ";$dest", "Machine")
  }
}

Set-Service sshd -StartupType Automatic
Start-Service sshd

Write-Step "Them khoa SSH cua may deploy"
$keyFile = "C:\ProgramData\ssh\administrators_authorized_keys"
New-Item -ItemType Directory -Force -Path (Split-Path $keyFile) | Out-Null
$existing = if (Test-Path $keyFile) { Get-Content $keyFile } else { @() }
if ($existing -notcontains $PublicKey.Trim()) { Add-Content -Path $keyFile -Value $PublicKey.Trim() -Encoding ascii }
# sshd ignores this file unless only Administrators and SYSTEM can access it.
icacls.exe $keyFile /inheritance:r /grant "*S-1-5-32-544:F" /grant "*S-1-5-18:F" | Out-Null

Write-Step "Dat PowerShell lam shell mac dinh cho SSH"
New-Item -Path "HKLM:\SOFTWARE\OpenSSH" -Force | Out-Null
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell `
  -Value "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -PropertyType String -Force | Out-Null

Write-Step "Mo cong 22 tren tuong lua"
if (-not (Get-NetFirewallRule -Name "qpteam-ssh" -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -Name "qpteam-ssh" -DisplayName "OpenSSH (qpteam)" -Direction Inbound -Protocol TCP `
    -LocalPort 22 -Action Allow | Out-Null
}

Restart-Service sshd
Write-Host ""
Write-Host "XONG. SSH da bat tren cong 22." -ForegroundColor Green
