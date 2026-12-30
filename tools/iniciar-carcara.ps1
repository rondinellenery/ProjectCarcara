param([switch]$Preparar, [switch]$Automatico, [string]$NodePath)
$log = Join-Path $env:LOCALAPPDATA 'Carcara-Coletor\estado.txt'
# Carcara - inicia somente o coletor de homologacao.
# O token e armazenado via DPAPI no perfil Windows, fora do GitHub.
$ErrorActionPreference = 'Stop'
$origin = 'https://galactic-teal-tiger-41.hostingersite.com'
$tokenPath = Join-Path $env:LOCALAPPDATA 'Carcara-Token.txt'
$mutex = $null
$locked = $false

function Test-TokenFormat([string]$Value) {
    return ($Value -cmatch '^[a-fA-F0-9]{64}$')
}

function Read-Token([System.Security.SecureString]$Secure) {
    return [System.Net.NetworkCredential]::new('', $Secure).Password
}

function Test-PortalToken([string]$Value) {
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Uri "$origin/api/coleta" -Method Get `
            -Headers @{ Authorization = "Bearer $Value" } -MaximumRedirection 0 -TimeoutSec 15
        $data = $response.Content | ConvertFrom-Json
        if ($null -eq $data.PSObject.Properties["sids"]) { throw "Resposta inesperada do portal." }
        return $true
    } catch {
        $response = $_.Exception.Response
        if ($null -ne $response -and [int]$response.StatusCode -eq 403) {
            return $false
        }
        throw 'Nao foi possivel validar o coletor na Hostinger. Confira a internet e a implantacao do portal.'
    }
}

try {
    $mutex = [System.Threading.Mutex]::new($false, 'Local\CarcaraColetorHomologacao')
    try {
        $locked = $mutex.WaitOne(0)
    } catch [System.Threading.AbandonedMutexException] {
        $locked = $true
    }
    if (-not $locked) { throw 'O inicializador do coletor ja esta aberto. Feche a janela anterior.' }

    $project = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
    Set-Location -LiteralPath $project
    if ($Automatico) {
        if (-not (Test-Path -LiteralPath $NodePath -PathType Leaf)) { throw 'Node ausente. Reinstale a tarefa.' }
        $secure = ConvertTo-SecureString -String (Get-Content -LiteralPath $tokenPath -Raw).Trim()
        $env:CARCARA_PUBLIC_ORIGIN = $origin
        $env:CARCARA_COLLECTOR_TOKEN = Read-Token $secure
        $secure.Dispose()
        if (-not (Test-TokenFormat $env:CARCARA_COLLECTOR_TOKEN)) { throw 'Token invalido. Reconfigure o coletor.' }
        & $NodePath 'tools\collector-cloud.mjs' '--automatico'
        throw 'Processo do coletor encerrado. O Windows tentara reiniciar.'
    }
    $git = (Get-Command git.exe -ErrorAction Stop).Source
    $node = (Get-Command node.exe -ErrorAction Stop).Source

    $branch = & $git branch --show-current
    if ($LASTEXITCODE -ne 0 -or $branch -ne 'homologacao') {
        throw 'Este inicializador precisa estar no clone da branch homologacao. Nenhuma branch sera trocada automaticamente.'
    }

    if (-not $Preparar) {
    Write-Host '=== Atualizando homologacao ===' -ForegroundColor Cyan
    & $git pull --ff-only origin homologacao
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao atualizar o GitHub. Resolva o erro acima antes de iniciar.' }
    }
    & $node -e "require('node:sqlite')"
    if ($LASTEXITCODE -ne 0) { throw 'Node sem SQLite. Confira a instalacao do Node.' }
    if (-not (Test-Path -LiteralPath 'tools\collector-cloud.mjs')) { throw 'Coletor nao encontrado no projeto.' }

    $secure = $null
    $value = ''
    if (Test-Path -LiteralPath $tokenPath) {
        try {
            $encrypted = (Get-Content -LiteralPath $tokenPath -Raw).Trim()
            $secure = ConvertTo-SecureString -String $encrypted
            $value = Read-Token $secure
        } catch {
            Write-Host 'Nao foi possivel ler o token criptografado deste usuario Windows.' -ForegroundColor Yellow
        }
    }
    if (-not (Test-TokenFormat $value) -and (Test-TokenFormat $env:CARCARA_COLLECTOR_TOKEN)) {
        $value = $env:CARCARA_COLLECTOR_TOKEN
        $secure = ConvertTo-SecureString -String $value -AsPlainText -Force
    }

    # O token so e substituido no disco apos a Hostinger confirmar a credencial.
    $valid = $false
    if (Test-TokenFormat $value) {
        Write-Host 'Validando token salvo na Hostinger...' -ForegroundColor Cyan
        $valid = Test-PortalToken $value
    }
    if (-not $valid) {
        Write-Host 'Cole o valor atual de CARCARA_COLLECTOR_TOKEN da Hostinger. Nao gere outro token.' -ForegroundColor Yellow
        $secure = Read-Host 'Token do coletor' -AsSecureString
        $value = Read-Token $secure
        if (-not (Test-TokenFormat $value)) { throw 'Token invalido: deve conter exatamente 64 caracteres hexadecimais.' }
        if (-not (Test-PortalToken $value)) { throw 'Token recusado pela Hostinger. Confira se e o mesmo valor implantado no site.' }
    }
    if ($null -eq $secure) { $secure = ConvertTo-SecureString -String $value -AsPlainText -Force }
    $secure | ConvertFrom-SecureString | Set-Content -LiteralPath $tokenPath -Encoding ASCII
    Write-Host 'Token confirmado e salvo com criptografia do Windows.' -ForegroundColor Green

    if ($Preparar) { $secure.Dispose(); exit 0 }
    $env:CARCARA_PUBLIC_ORIGIN = $origin
    $env:CARCARA_COLLECTOR_TOKEN = $value
    $value = $null
    $secure.Dispose()
    Write-Host '=== Iniciando coletor Carcara ===' -ForegroundColor Green
    Write-Host 'Mantenha esta janela aberta. Para encerrar, use Ctrl+C.'
    & $node 'tools\collector-cloud.mjs'
    exit $LASTEXITCODE
} catch {
    if ($Automatico) {
        ('{0} | Falha ao iniciar o coletor. Verifique Node, token e outras instancias.' -f (Get-Date)) | Set-Content -LiteralPath $log -Encoding UTF8
    }
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    Remove-Item Env:CARCARA_COLLECTOR_TOKEN -ErrorAction SilentlyContinue
    if ($locked) { $mutex.ReleaseMutex() }
    if ($null -ne $mutex) { $mutex.Dispose() }
}
