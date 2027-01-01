# Started by the Windows task "qpteam-backup". Keeps the last 20 logs.
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $Root
$dir = if ($env:BACKUP_DIR) { $env:BACKUP_DIR } else { "D:\qpteam-backup" }
$logs = Join-Path $dir "logs"
New-Item -ItemType Directory -Force $logs | Out-Null
$log = Join-Path $logs ("backup-{0:yyyyMMdd-HHmmss}.log" -f (Get-Date))
cmd /c "pnpm backup > `"$log`" 2>&1"
$code = $LASTEXITCODE
Get-ChildItem $logs -Filter "backup-*.log" | Sort-Object Name -Descending | Select-Object -Skip 20 | Remove-Item
exit $code
