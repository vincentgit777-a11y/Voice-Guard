# VoiceGrade Development Startup Script

param(
    [switch]$KillOld = $true,
    [switch]$Verbose = $false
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

    # Only kill processes using our specific ports
    $portsToCheck = @(8000, 5173)
    foreach ($port in $portsToCheck) {
        $process = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess
        if ($process) {
            try {
                Stop-Process -Id $process -Force -ErrorAction SilentlyContinue
                Write-Host "  Stopped process $process on port $port" -ForegroundColor Gray
            } catch {
                Write-Host "  Could not stop process $process on port $port" -ForegroundColor Yellow
            }
        }
    }
}

Write-Host ""
Write-Host "Starting servers..." -ForegroundColor Yellow

# Start Backend in background
Write-Host "Backend: http://localhost:8000" -ForegroundColor Green -NoNewline
Write-Host " (API + WebSocket + SQLite)"

$BackendDir = Join-Path $ProjectRoot "backend"
$BackendScript = Join-Path $BackendDir "main.py"

if (Test-Path $BackendScript) {
    # Check if virtual environment exists
    $VenvDir = Join-Path $BackendDir "venv"
    $PythonExe = if (Test-Path (Join-Path $VenvDir "Scripts\python.exe")) {
        Join-Path $VenvDir "Scripts\python.exe"
    } else {
        "python"
    }

    $BackendProcess = Start-Process -FilePath $PythonExe -ArgumentList $BackendScript -WorkingDirectory $BackendDir -WindowStyle Hidden -PassThru
    Write-Host "Backend process started (PID: $($BackendProcess.Id))" -ForegroundColor Gray
} else {
    Write-Host "ERROR: Backend script not found at $BackendScript" -ForegroundColor Red
    exit 1
}

# Wait for backend to start
Write-Host "Waiting for backend to be ready..." -ForegroundColor Yellow
$MaxWait = 15
$WaitCount = 0
$BackendReady = $false
do {
    Start-Sleep -Milliseconds 500
    try {
        $HealthResult = Invoke-RestMethod -Uri "http://localhost:8000/api/health" -Method Get -ErrorAction SilentlyContinue -TimeoutSec 2
        if ($HealthResult -and $HealthResult.status -eq "healthy") {
            Write-Host "✅ Backend health: OK" -ForegroundColor Green
            $BackendReady = $true
            break
        }
    } catch {
        # Continue waiting
    }
    $WaitCount++
} while ($WaitCount -lt ($MaxWait * 2))

if (-not $BackendReady) {
    Write-Host "❌ Backend health check timed out after $MaxWait seconds" -ForegroundColor Red
    Write-Host "Check backend logs for errors" -ForegroundColor Yellow
}

# Start Frontend in background
Write-Host "Frontend: http://localhost:5173" -ForegroundColor Green -NoNewline
Write-Host " (React Dashboard)"

$FrontendDir = Join-Path $ProjectRoot "frontend"
$FrontendScript = Join-Path $FrontendDir "package.json"

if (Test-Path $FrontendScript) {
    # Start npm dev server from the frontend directory
    Push-Location $FrontendDir
    $FrontendProcess = Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory $FrontendDir -WindowStyle Hidden -PassThru
    Pop-Location
    Write-Host "Frontend process started (PID: $($FrontendProcess.Id))" -ForegroundColor Gray
} else {
    Write-Host "ERROR: Frontend not found at $FrontendDir" -ForegroundColor Red
    exit 1
}

# Wait for frontend
Write-Host "Waiting for frontend to compile..." -ForegroundColor Yellow
Start-Sleep -Seconds 5

# Final health check
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
if ($BackendReady) {
    Write-Host "Both servers running! 🎉" -ForegroundColor Green
} else {
    Write-Host "Frontend running, backend may need attention ⚠️" -ForegroundColor Yellow
}
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Demo actions:" -ForegroundColor White
Write-Host "  1. Open: http://localhost:5173" -ForegroundColor Gray
Write-Host "  2. Click microphone button" -ForegroundColor Gray
Write-Host "  3. Select language from sidebar (English, Hindi, Kannada)" -ForegroundColor Gray
Write-Host "  4. Speak and see live transcription" -ForegroundColor Gray
Write-Host "  5. Check Confidence Lab for quality metrics" -ForegroundColor Gray
Write-Host "  6. Review Conversation History" -ForegroundColor Gray
Write-Host ""
Write-Host "To stop servers, close this window or press Ctrl+C" -ForegroundColor Yellow
Write-Host ""

# Keep script running to show output
Write-Host "Press any key to exit..." -ForegroundColor Cyan
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")