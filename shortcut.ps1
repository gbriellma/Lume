$ErrorActionPreference = 'Stop'
$desktop=[Environment]::GetFolderPath('DesktopDirectory')
$path=Join-Path $desktop 'Lume.lnk'
$shell=New-Object -ComObject WScript.Shell
$entry=$shell.CreateShortcut($path)
if ((Test-Path -LiteralPath $path) -and ($entry.WorkingDirectory -ne $PSScriptRoot)) {
    throw 'Ja existe outro atalho Lume no Desktop. Renomeie-o antes de instalar.'
}
$entry.TargetPath=Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$entry.Arguments='-NoProfile -NoLogo -WindowStyle Hidden -ExecutionPolicy Bypass -File "'+(Join-Path $PSScriptRoot 'start.ps1')+'" -Shortcut'
$entry.WorkingDirectory=$PSScriptRoot
$entry.IconLocation=(Join-Path $PSScriptRoot 'public\lume.ico')+',0'
$entry.Description='Lume - LaTeX Studio'
$entry.Save()
Write-Output 'Lume - Desktop'
