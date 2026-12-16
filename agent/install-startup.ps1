# Run as the same Windows user that paired the agent, not as Administrator.
# This installs a task for the simulated agent, not WhatsApp automation.
$ErrorActionPreference = 'Stop'
$agent = (Resolve-Path (Join-Path $PSScriptRoot 'agent.py')).Path
$python = (Get-Command python.exe -ErrorAction Stop).Source
if (-not (Test-Path (Join-Path $env:LOCALAPPDATA 'MaisBaratoIA\agent.dpapi'))) {
    throw 'Faça o pareamento com --save antes de instalar a inicialização.'
}
if ($agent.Contains('"') -or $python.Contains('"')) { throw 'Caminho inválido.' }
$action = New-ScheduledTaskAction -Execute $python -Argument ('"' + $agent + '" --saved') -WorkingDirectory $PSScriptRoot
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit (New-TimeSpan -Seconds 0)
Register-ScheduledTask -TaskName 'MaisBaratoIA-Agent' -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Write-Host 'Tarefa local instalada. Inicia ao entrar no Windows. Não há envio WhatsApp habilitado.'
