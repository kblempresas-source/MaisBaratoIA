$ErrorActionPreference = 'Stop'
$task = Get-ScheduledTask -TaskName 'MaisBaratoIA-Agent' -ErrorAction SilentlyContinue
if ($task) {
    Stop-ScheduledTask -TaskName 'MaisBaratoIA-Agent' -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName 'MaisBaratoIA-Agent' -Confirm:$false
}
Write-Host 'Inicialização removida. Revogue o dispositivo no painel e use python agent.py --clear para remover a credencial local.'
