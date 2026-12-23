param([switch]$CheckOnly,[switch]$Shortcut)
trap {
    if ($Shortcut) {
        Add-Type -AssemblyName System.Windows.Forms
        [void][System.Windows.Forms.MessageBox]::Show($_.Exception.Message,'Lume')
    }
    exit 1
}
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$node = Get-Command node.exe -ErrorAction SilentlyContinue
if (-not $node) {
    $node = Get-ChildItem "$env:LOCALAPPDATA\Programs\nodejs" -Filter node.exe -Recurse -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $node) { throw 'Instale o Node.js 22.12+ com npm antes de abrir o Lume.' }
    $node = Get-Command $node.FullName
}
$env:Path = "$(Split-Path $node.Source);$env:LOCALAPPDATA\Programs\OpenAI\Codex\bin;$env:Path"
if ((Test-Path '.latex-environment\workspace.local.json') -and (Test-Path '..\tools\environment.local.json')) {
    $config = Get-Content '..\tools\environment.local.json' -Raw | ConvertFrom-Json
    $env:Path = "$($config.texLiveRoot)\bin\windows;$env:Path"
}
$url = 'http://127.0.0.1:4377'
function Test-LumeServer {
    try {
        $response = Invoke-WebRequest -Uri "$url/api/init" -UseBasicParsing -Method Post -Headers @{'X-Lume'='1'} -Body '{}' -ContentType 'application/json' -TimeoutSec 4
        return ($response.StatusCode -eq 200 -and ($response.Content | ConvertFrom-Json).projects.Count -gt 0)
    } catch { return $false }
}
if (-not (Test-LumeServer)) {
    if (-not (Test-Path 'node_modules\express')) { & npm.cmd ci; if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar dependencias.' } }
    if (-not (Test-Path 'dist\index.html')) { & npm.cmd run build; if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar interface.' } }
    $env:LUME_PORT='4377'
    $null = New-Item -ItemType Directory -Force -Path '.latex-environment'
    $proc=Start-Process -FilePath $node.Source -WorkingDirectory $PSScriptRoot -ArgumentList 'server/index.mjs' -WindowStyle Hidden -RedirectStandardError "$PSScriptRoot\.latex-environment\server.err.log" -RedirectStandardOutput "$PSScriptRoot\.latex-environment\server.log" -PassThru
    for ($i=0; $i -lt 25; $i++) {
        Start-Sleep -Milliseconds 400
        if (Test-LumeServer) {break}
        if ($proc.HasExited) {break}
    }
    if (-not (Test-LumeServer)) {throw 'Servidor indisponivel. Consulte Lume\.latex-environment\server.err.log'}
    Set-Content -LiteralPath '.latex-environment\server.pid' -Value $proc.Id
}
if (-not $CheckOnly) { Start-Process $url }
Write-Output "Lume - $url"
