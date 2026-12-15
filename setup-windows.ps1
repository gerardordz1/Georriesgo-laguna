#Requires -Version 5.1
<#
.SYNOPSIS
    Instalador todo-en-uno para desarrollar Georriesgo Laguna en Windows.
.DESCRIPTION
    Instala (si faltan) Git, Node.js LTS y MongoDB Server mediante winget,
    clona el repositorio si no estas dentro de el, instala dependencias de
    backend y frontend, genera los archivos .env con JWT_SECRET aleatorio
    verifica el servicio de MongoDB y, opcionalmente, crea usuarios de prueba
    y alertas de ejemplo.
.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\setup-windows.ps1
#>

$ErrorActionPreference = "Stop"

function Write-Paso($mensaje) {
    Write-Host "`n==> $mensaje" -ForegroundColor Cyan
}

function Write-Ok($mensaje) {
    Write-Host "  [OK] $mensaje" -ForegroundColor Green
}

function Write-Aviso($mensaje) {
    Write-Host "  [AVISO] $mensaje" -ForegroundColor Yellow
}

function Refresh-Path {
    $machinePath = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
    $userPath = [System.Environment]::GetEnvironmentVariable("Path", "User")
    $env:Path = "$machinePath;$userPath"
}

function Test-Comando($nombre) {
    return [bool](Get-Command $nombre -ErrorAction SilentlyContinue)
}

function Install-ConWinget($idPaquete, $nombreLegible) {
    Write-Host "  Instalando $nombreLegible ($idPaquete)..."
    winget install --id $idPaquete -e --source winget --accept-package-agreements --accept-source-agreements
    if ($LASTEXITCODE -ne 0) {
        throw "Fallo la instalacion de $nombreLegible con winget (codigo $LASTEXITCODE)."
    }
    Refresh-Path
}

Write-Host "=========================================" -ForegroundColor Magenta
Write-Host "  Georriesgo Laguna - Setup para Windows " -ForegroundColor Magenta
Write-Host "=========================================" -ForegroundColor Magenta

# 1. Verificar winget
Write-Paso "1/6 Verificando gestor de paquetes (winget)"
if (-not (Test-Comando "winget")) {
    throw "No se encontro 'winget'. Instala 'App Installer' desde Microsoft Store e intentalo de nuevo."
}
Write-Ok "winget disponible."

# 2. Instalar dependencias del sistema si faltan
Write-Paso "2/6 Verificando Git, Node.js y MongoDB"

if (-not (Test-Comando "git")) {
    Install-ConWinget "Git.Git" "Git"
} else {
    Write-Ok "Git ya instalado ($(git --version))."
}

if (-not (Test-Comando "node")) {
    Install-ConWinget "OpenJS.NodeJS.LTS" "Node.js LTS"
} else {
    Write-Ok "Node.js ya instalado ($(node -v))."
}

$mongoServicio = Get-Service -Name "MongoDB*" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $mongoServicio) {
    Install-ConWinget "MongoDB.Server" "MongoDB Community Server"
    $mongoServicio = Get-Service -Name "MongoDB*" -ErrorAction SilentlyContinue | Select-Object -First 1
} else {
    Write-Ok "Servicio MongoDB detectado ($($mongoServicio.Name))."
}

# 3. Iniciar servicio de MongoDB si esta detenido
Write-Paso "3/6 Verificando servicio de MongoDB en 127.0.0.1:27017"
if ($mongoServicio) {
    if ($mongoServicio.Status -ne "Running") {
        try {
            Start-Service -Name $mongoServicio.Name
            Write-Ok "Servicio $($mongoServicio.Name) iniciado."
        } catch {
            Write-Aviso "No se pudo iniciar $($mongoServicio.Name) sin permisos de Administrador. Abre PowerShell como Administrador y ejecuta: Start-Service $($mongoServicio.Name)"
        }
    } else {
        Write-Ok "MongoDB ya esta corriendo."
    }
} else {
    Write-Aviso "No se detecto el servicio de Windows 'MongoDB'. Si instalaste MongoDB recien, reinicia PowerShell o ejecuta mongod manualmente."
}

# 4. Ubicar o clonar el repositorio
Write-Paso "4/6 Ubicando proyecto Georriesgo Laguna"
$esRepoLocal = (Test-Path ".\backend\package.json") -and (Test-Path ".\frontend\package.json")
if (-not $esRepoLocal) {
    $carpetaDestino = ".\Georriesgo-laguna"
    if (-not (Test-Path $carpetaDestino)) {
        Write-Host "  Clonando repositorio desde GitHub..."
        git clone https://github.com/gerardordz1/Georriesgo-laguna.git $carpetaDestino
    }
    Set-Location $carpetaDestino
    Write-Ok "Dentro de $((Get-Location).Path)"
} else {
    Write-Ok "Repositorio detectado en $((Get-Location).Path)"
}

# 5. Configurar archivos .env
Write-Paso "5/6 Configurando variables de entorno (.env)"

if (-not (Test-Path ".\backend\.env")) {
    $bytes = New-Object byte[] 32
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $jwtSecret = -join ($bytes | ForEach-Object { $_.ToString("x2") })

    $contenidoEnv = Get-Content ".\backend\.env.example" -Raw
    $contenidoEnv = $contenidoEnv -replace "JWT_SECRET=.*", "JWT_SECRET=$jwtSecret"
    Set-Content -Path ".\backend\.env" -Value $contenidoEnv -Encoding UTF8
    Write-Ok "Creado backend\.env con JWT_SECRET aleatorio."
} else {
    Write-Ok "backend\.env ya existe (no se sobrescribe)."
}

if (-not (Test-Path ".\frontend\.env")) {
    Copy-Item ".\frontend\.env.example" ".\frontend\.env"
    Write-Ok "Creado frontend\.env."
} else {
    Write-Ok "frontend\.env ya existe (no se sobrescribe)."
}

# 6. Instalar paquetes npm de backend y frontend
Write-Paso "6/6 Instalando dependencias npm (backend y frontend)"

Push-Location ".\backend"
npm install
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Fallo npm install en backend." }
Pop-Location
Write-Ok "Dependencias del backend instaladas."

Push-Location ".\frontend"
npm install
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Fallo npm install en frontend." }
Pop-Location
Write-Ok "Dependencias del frontend instaladas."

# Usuarios de demostracion y alertas de ejemplo (contraseñas publicas, solo para desarrollo)
Write-Host ""
$demo = Read-Host "¿Crear usuarios de prueba (admin@demo.local / Admin2026 y usuario@demo.local / Usuario2026)? (S/n)"
if ($demo -notmatch "^[nN]$") {
    Push-Location ".\backend"
    npm run crear-demo
    Pop-Location
}

$sembrar = Read-Host "¿Cargar alertas de ejemplo de la Laguna (npm run seed)? (S/n)"
if ($sembrar -notmatch "^[nN]$") {
    Push-Location ".\backend"
    npm run seed
    Pop-Location
}

$crearAdmin = Read-Host "¿Crear ademas un administrador propio con tu correo (npm run crear-admin)? (s/N)"
if ($crearAdmin -match "^[sS]$") {
    Push-Location ".\backend"
    npm run crear-admin
    Pop-Location
}

Write-Host "`n=========================================" -ForegroundColor Green
Write-Host "  Listo! Para empezar a trabajar:" -ForegroundColor Green
Write-Host "=========================================" -ForegroundColor Green
Write-Host "  Terminal 1 (API):"
Write-Host "    cd backend && npm run dev" -ForegroundColor White
Write-Host ""
Write-Host "  Terminal 2 (Frontend):"
Write-Host "    cd frontend && npm run dev" -ForegroundColor White
Write-Host ""
Write-Host "  Abre en tu navegador: http://127.0.0.1:5173" -ForegroundColor Cyan
Write-Host "  Salud de la API:       http://127.0.0.1:3000/api/health" -ForegroundColor Cyan
