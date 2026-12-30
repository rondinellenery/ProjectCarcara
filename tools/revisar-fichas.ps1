$ErrorActionPreference = 'Stop'
$name = 'Carcara-Coletor-' + [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$task = Get-ScheduledTask -TaskName $name -TaskPath '\' -ErrorAction SilentlyContinue
$tokenPath = Join-Path $env:LOCALAPPDATA 'Carcara-Token.txt'
if (-not (Test-Path -LiteralPath $tokenPath)) { throw 'Token local nao encontrado. Configure o coletor pelo iniciador do Carcara.' }
$secure = ConvertTo-SecureString -String (Get-Content -Raw -LiteralPath $tokenPath).Trim()
$running = $task -and $task.State -eq 'Running'
$stopped = $false
try {
 if ($running) {
   Stop-ScheduledTask -InputObject $task
   $stopped = $true
   Start-Sleep -Seconds 3
 }
 $env:CARCARA_PUBLIC_ORIGIN = 'https://galactic-teal-tiger-41.hostingersite.com'
 $env:CARCARA_COLLECTOR_TOKEN = [Net.NetworkCredential]::new('', $secure).Password
 & node.exe (Join-Path $PSScriptRoot 'collector-cloud.mjs') --once
 if ($LASTEXITCODE -ne 0) { throw 'Falha ao reenviar as fichas.' }
} finally {
 Remove-Item Env:CARCARA_COLLECTOR_TOKEN -ErrorAction SilentlyContinue
 $secure.Dispose()
 if ($stopped) { Start-ScheduledTask -InputObject $task; Write-Host 'Reinicio do coletor solicitado.' }
 elseif (-not $running) { Write-Host 'Coletor automatico nao estava em execucao. Confira o iniciador.' }
}
