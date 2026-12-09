# 由 config/cron-jobs.json 生成 10 个巡查任务的 schedule 与 query，输出到 logs/cron-queries.txt
# 用法：pwsh -File scripts\build-cron-queries.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$cfg = Get-Content (Join-Path $root 'config\cron-jobs.json') -Raw -Encoding utf8 | ConvertFrom-Json
$out = Join-Path $root 'logs\cron-queries.txt'
$sb = New-Object System.Text.StringBuilder

foreach ($job in $cfg.jobs) {
    $schedule = $cfg.scheduleTemplate.Replace('{minute}', $job.minute)
    $query = $cfg.queryTemplate.Replace('{title}', $job.title)
    [void]$sb.AppendLine('========== ' + $job.title + ' ==========')
    [void]$sb.AppendLine('schedule_type: cron')
    [void]$sb.AppendLine('schedule: ' + $schedule)
    [void]$sb.AppendLine('runtime_type: 2')
    [void]$sb.AppendLine('deadline: ' + $cfg.platformConstraints.deadline)
    [void]$sb.AppendLine('query: ' + $query)
    [void]$sb.AppendLine('')
}

New-Item -ItemType Directory -Path (Split-Path $out) -Force | Out-Null
$sb.ToString() | Set-Content $out -Encoding utf8
"wrote $out ($($cfg.jobs.Count) jobs, window $($cfg.scheduleWindow))"
