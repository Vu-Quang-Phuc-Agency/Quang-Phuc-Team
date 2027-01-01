# Registers the weekly backup on this PC (docs/06-deploy.md 0.4). Run again to update it.
#   powershell -ExecutionPolicy Bypass -File scripts/backup/install-schedule.ps1
$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$runner = Join-Path $PSScriptRoot "run-weekly.ps1"
$action = New-ScheduledTaskAction -Execute "powershell.exe" -WorkingDirectory $Root `
  -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$runner`""
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At 10:00
# StartWhenAvailable: when the PC was off on Sunday morning, it runs after the next start.
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 2)
Register-ScheduledTask -TaskName "qpteam-backup" -Action $action -Trigger $trigger -Settings $settings `
  -Description "Sao luu hang tuan web Quang Phuc Team" -Force | Out-Null
Get-ScheduledTaskInfo -TaskName "qpteam-backup" | Select-Object TaskName, NextRunTime
