# Registra o sistema no Agendador de Tarefas do Windows para iniciar
# automaticamente toda vez que o usuario fizer login no computador.

$ErrorActionPreference = 'Stop'

$BaseDir    = Split-Path -Parent $MyInvocation.MyCommand.Path
$ScriptPath = Join-Path $BaseDir 'INICIAR_SISTEMA.ps1'
$TaskName   = 'EspacoAzevedo-AutoStart'

if (-not (Test-Path $ScriptPath)) {
    Write-Host "ERRO: arquivo nao encontrado: $ScriptPath" -ForegroundColor Red
    exit 1
}

Write-Host ''
Write-Host "Registrando tarefa '$TaskName' no Agendador de Tarefas do Windows..."

# Argumento passado ao powershell.exe pela tarefa agendada
$psArgs = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$ScriptPath`" -Hidden"

$action = New-ScheduledTaskAction `
    -Execute   'powershell.exe' `
    -Argument  $psArgs

# Inicia no login do usuario atual, com 15 segundos de atraso
# para a rede e o sistema ja estarem completamente prontos.
$currentUser = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $currentUser
$trigger.Delay = 'PT15S'

$settings = New-ScheduledTaskSettingsSet `
    -ExecutionTimeLimit ([TimeSpan]::Zero) `
    -StartWhenAvailable `
    -MultipleInstances  IgnoreNew

Register-ScheduledTask `
    -TaskName  $TaskName `
    -Action    $action `
    -Trigger   $trigger `
    -Settings  $settings `
    -RunLevel  Limited `
    -Force `
    | Out-Null

Write-Host ''
Write-Host '====================================================' -ForegroundColor Green
Write-Host '  Tarefa registrada com sucesso!'                      -ForegroundColor Green
Write-Host '====================================================' -ForegroundColor Green
Write-Host ''
Write-Host "  Nome da tarefa : $TaskName"
Write-Host "  Usuario        : $currentUser"
Write-Host "  Modo           : Ao fazer login (+ 15s de atraso)"
Write-Host "  Script         : $ScriptPath"
Write-Host ''
Write-Host 'A partir de agora, toda vez que voce ligar o computador'
Write-Host 'e fizer login, o site em http://localhost:8000 subirá'
Write-Host 'automaticamente. Nao e necessario executar nenhum arquivo.'
Write-Host ''
Write-Host 'Para REMOVER o inicio automatico, execute:'
Write-Host "  Unregister-ScheduledTask -TaskName '$TaskName' -Confirm:`$false"
Write-Host ''

exit 0
