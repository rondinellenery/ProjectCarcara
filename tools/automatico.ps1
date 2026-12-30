param([switch]$Remover)
$ErrorActionPreference = 'Stop'
$user = [Security.Principal.WindowsIdentity]::GetCurrent()
$name = 'Carcara-Coletor-' + $user.User.Value
$base = Join-Path $env:LOCALAPPDATA 'Carcara-Coletor'
$log = Join-Path $base 'estado.txt'
$ps = Join-Path $PSHOME 'powershell.exe'
$script = Join-Path $PSScriptRoot 'iniciar-carcara.ps1'
$task = Get-ScheduledTask -TaskName $name -TaskPath '\' -ErrorAction SilentlyContinue
if ($Remover) {
    if ($task) {
        Stop-ScheduledTask -InputObject $task
        Unregister-ScheduledTask -InputObject $task -Confirm:$false
    }
    Write-Host 'Inicio automatico removido. Dados e token preservados.'
    exit 0
}
if ($task -and $task.State -eq 'Running') {
    Write-Host "Coletor ja em execucao. Estado: $log"
    if (Test-Path -LiteralPath $log) { Get-Content -LiteralPath $log }
    exit 0
}
& $ps -NoProfile -ExecutionPolicy Bypass -File $script -Preparar
if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel preparar o coletor.' }
New-Item -Path $base -ItemType Directory -Force | Out-Null
$node = (Get-Command node.exe -ErrorAction Stop).Source
$argsTask = '-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $script + '" -Automatico -NodePath "' + $node + '"'
$action = New-ScheduledTaskAction -Execute $ps -Argument $argsTask -WorkingDirectory (Split-Path $PSScriptRoot -Parent)
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user.Name
$principal = New-ScheduledTaskPrincipal -UserId $user.Name -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartInterval (New-TimeSpan -Minutes 1) -RestartCount 999
Register-ScheduledTask -TaskName $name -TaskPath '\' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'Carcara - sincroniza o servidor local com o portal de homologacao.' -Force | Out-Null
'Iniciando...' | Set-Content -LiteralPath $log
Start-ScheduledTask -TaskName $name -TaskPath '\'
Start-Sleep -Seconds 5
Get-Content -LiteralPath $log
if ((Get-ScheduledTask -TaskName $name -TaskPath '\').State -ne 'Running') { throw 'Tarefa nao iniciou. Verifique o Agendador de Tarefas.' }
Write-Host "Coletor automatico instalado e em execucao. Estado: $log" -ForegroundColor Green
