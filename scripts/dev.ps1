# VoiceGrade Development Startup Script

param(
    [switch]$KillOld = $true
)

$ErrorActionPreference = 'Stop'

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  VoiceGrade - India-first Voice AI" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Get the script directory and project root
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir

Write-Host "Project root: $ProjectRoot" -ForegroundColor Cyan
Write-Host ""

# Kill any existing servers on our ports (only if -KillOld specified)
if ($KillOld) {
    Write-Host "Checking existing processes..." -ForegroundColor Yellow
    Get-Process -Name "uvicorn" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Get-Process -Name "node" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
}

Write-Host ""
Write-Host "Starting servers..." -ForegroundColor Yellow

# Start Backend in background
Write-Host "Backend: http://localhost:8000" -ForegroundColor Green -NoNewline
Write-Host " (API + WebSocket + SQLite)"

$BackendDir = Join-Path $ProjectRoot "backend"
$BackendScript = Join-Path $BackendDir "main.py"

if (Test-Path $BackendScript) {
    Start-Process -FilePath "python" -ArgumentList $BackendScript -WorkingDirectory $BackendDir -WindowStyle Hidden -PassThru | Out-Null
    Write-Host "Backend process started" -ForegroundColor Gray
} else {
    Write-Host "ERROR: Backend script not found at $BackendScript" -ForegroundColor Red
}

# Wait for backend to start
Write-Host "Waiting for backend to be ready..." -ForegroundColor Yellow
$MaxWait = 10
$WaitCount = 0
do {
    Start-Sleep -Milliseconds 500
    try {
        $HealthResult = curl -s http://localhost:8000/api/health 2>$null
        if ($HealthResult -match "healthy") {
            Write-Host "✅ Backend health: OK" -ForegroundColor Green
            break
        }
    } catch {
        # Continue waiting
    }
    $WaitCount++
} while ($WaitCount -lt ($MaxWait * 2))

if ($WaitCount -ge ($MaxWait * 2)) {
    Write-Host "⚠️  Backend health check: unexpected response or timeout" -ForegroundColor Yellow
}

# Start Frontend in background
Write-Host "Frontend: http://localhost:5173" -ForegroundColor Green -NoNewline
Write-Host " (React Dashboard)"

$FrontendDir = Join-Path $ProjectRoot "frontend"
$FrontendScript = Join-Path $FrontendDir "package.json"

if (Test-Path $FrontendScript) {
    # Start npm dev server from the project root
    Push-Location $FrontendDir
    Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WindowStyle Hidden -PassThru | Out-Null
    Pop-Location
    Write-Host "Frontend process started" -ForegroundColor Gray
} else {
    Write-Host "ERROR: Frontend not found at $FrontendDir" -ForegroundColor Red
}

Start-Sleep -Seconds 3
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Both servers running! 🎉" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Demo actions:" -ForegroundColor White
Write-Host "  1. Open: http://localhost:5173" -ForegroundColor Gray
Write-Host "  2. Click microphone button" -ForegroundColor Gray
Write-Host "  3. Select language from sidebar" -ForegroundColor Gray
Write-Host ""