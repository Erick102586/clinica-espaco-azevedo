# -Hidden : modo silencioso para inicializacao automatica pelo Windows
# (sem janelas, sem pausa, abre o navegador assim que tudo estiver pronto)
param(
    [switch]$Hidden
)

$ErrorActionPreference = 'Stop'

$BaseDir         = Split-Path -Parent $MyInvocation.MyCommand.Path
$ServerDir       = Join-Path $BaseDir 'servidor'
$LogsDir         = Join-Path $BaseDir 'logs'
$FrontendUrl     = 'http://localhost:8000/'
$BackendHealthUrl = 'http://localhost:3001/api/health'

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

function Write-Status ([string]$Msg) {
    if (-not $Hidden) { Write-Host $Msg }
}

function Fail-Start ([string]$Msg) {
    $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    $errLine   = "[$timestamp] ERRO: $Msg"
    $null = New-Item -ItemType Directory -Force -Path $LogsDir
    Add-Content -Path (Join-Path $LogsDir 'startup-error.log') -Value $errLine
    if (-not $Hidden) { Write-Host $errLine -ForegroundColor Red }
    exit 1
}

function Test-PortListening ([int]$Port) {
    try {
        return @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop).Count -gt 0
    } catch {
        return ($null -ne (netstat -ano | Select-String "\:$Port\s"))
    }
}

function Wait-HttpReady ([string]$Url, [int]$TimeoutSeconds = 90) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $r = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5 -ErrorAction Stop
            if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { return $true }
        } catch { }
        Start-Sleep -Seconds 2
    }
    return $false
}

# ---------------------------------------------------------------------------
# Validacoes
# ---------------------------------------------------------------------------

if (-not (Test-Path (Join-Path $ServerDir 'package.json'))) {
    Fail-Start "Pasta 'servidor' ou package.json nao encontrado."
}

if (-not (Test-Path (Join-Path $ServerDir 'node_modules'))) {
    Fail-Start "Dependencias nao instaladas. Abra um terminal em 'servidor' e execute: npm install"
}

$nodeCmd = Get-Command 'node' -ErrorAction SilentlyContinue
if (-not $nodeCmd) { Fail-Start "Node.js nao encontrado no PATH." }
$nodePath = $nodeCmd.Source

$venvPython = Join-Path $BaseDir '.venv\Scripts\python.exe'
if (Test-Path $venvPython) {
    $pythonExe = $venvPython
} else {
    $pyCmd = Get-Command 'py' -ErrorAction SilentlyContinue
    $pythonCmd = Get-Command 'python' -ErrorAction SilentlyContinue
    if ($pyCmd)     { $pythonExe = $pyCmd.Source }
    elseif ($pythonCmd) { $pythonExe = $pythonCmd.Source }
    else            { Fail-Start "Python nao encontrado." }
}

$null = New-Item -ItemType Directory -Force -Path $LogsDir

# ---------------------------------------------------------------------------
# Backend (porta 3001)
# ---------------------------------------------------------------------------

Write-Status 'Verificando backend (porta 3001)...'
if (-not (Test-PortListening -Port 3001)) {
    Write-Status 'Iniciando backend...'
    $backendLog    = Join-Path $LogsDir 'backend.log'
    $backendErrLog = Join-Path $LogsDir 'backend-err.log'
    # Inicia node diretamente — sem janela visivel, log salvo em arquivo
    Start-Process -FilePath $nodePath `
        -ArgumentList 'server.js' `
        -WorkingDirectory $ServerDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput $backendLog `
        -RedirectStandardError  $backendErrLog
} else {
    Write-Status 'Backend ja em execucao.'
}

# ---------------------------------------------------------------------------
# Frontend (porta 8000)
# ---------------------------------------------------------------------------

Write-Status 'Verificando frontend (porta 8000)...'
if (-not (Test-PortListening -Port 8000)) {
    Write-Status 'Iniciando frontend...'
    $frontendLog    = Join-Path $LogsDir 'frontend.log'
    $frontendErrLog = Join-Path $LogsDir 'frontend-err.log'
    Start-Process -FilePath $pythonExe `
        -ArgumentList '-m', 'http.server', '8000' `
        -WorkingDirectory $BaseDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput $frontendLog `
        -RedirectStandardError  $frontendErrLog
} else {
    Write-Status 'Frontend ja em execucao.'
}

# ---------------------------------------------------------------------------
# Aguarda ambos responderem
# ---------------------------------------------------------------------------

Write-Status 'Aguardando backend responder (ate 90s)...'
if (-not (Wait-HttpReady -Url $BackendHealthUrl -TimeoutSeconds 90)) {
    Fail-Start "Backend nao respondeu. Veja: $LogsDir\backend.log e $LogsDir\backend-err.log"
}

Write-Status 'Aguardando frontend responder (ate 45s)...'
if (-not (Wait-HttpReady -Url $FrontendUrl -TimeoutSeconds 45)) {
    Fail-Start "Frontend nao respondeu. Veja: $LogsDir\frontend.log"
}

# ---------------------------------------------------------------------------
# Pronto
# ---------------------------------------------------------------------------

Write-Status ''
Write-Status 'Sistema pronto!'
Write-Status "  Frontend : $FrontendUrl"
Write-Status "  Backend  : http://localhost:3001"
Write-Status ''

# Abre o navegador em ambos os modos (manual e automatico)
Start-Process $FrontendUrl

if (-not $Hidden) {
    Write-Host 'Pressione qualquer tecla para fechar esta janela...'
    $null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')
}

exit 0