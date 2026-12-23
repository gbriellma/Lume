$ErrorActionPreference='Stop'
$pidFile = Join-Path $PSScriptRoot '.latex-environment\server.pid'
if (-not (Test-Path -LiteralPath $pidFile)) { return }
$serverId=[int](Get-Content -LiteralPath $pidFile)
$proc=Get-CimInstance Win32_Process -Filter "ProcessId=$serverId"
$listener=Get-NetTCPConnection -LocalPort 4377 -State Listen -ErrorAction SilentlyContinue
if ($proc.Name -eq 'node.exe' -and $proc.CommandLine -like '*server/index.mjs*' -and $listener.OwningProcess -contains $serverId) {
    Stop-Process -Id $serverId
    Remove-Item -LiteralPath $pidFile
}
