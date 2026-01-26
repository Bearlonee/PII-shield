# PowerShell script to start the backend
Write-Host "Starting PII Shield Backend..." -ForegroundColor Green
Write-Host ""

# Check which venv exists and use python directly
if (Test-Path ".venv\Scripts\python.exe") {
    Write-Host "Using .venv Python..." -ForegroundColor Yellow
    $pythonExe = ".\.venv\Scripts\python.exe"
} elseif (Test-Path "venv\Scripts\python.exe") {
    Write-Host "Using venv Python..." -ForegroundColor Yellow
    $pythonExe = ".\venv\Scripts\python.exe"
} else {
    Write-Host "No virtual environment found!" -ForegroundColor Red
    Write-Host "Please create a virtual environment first." -ForegroundColor Red
    exit 1
}

# Check if app.py exists
if (-not (Test-Path "app.py")) {
    Write-Host "Error: app.py not found!" -ForegroundColor Red
    exit 1
}

# Start Flask server
Write-Host "Starting Flask server on http://127.0.0.1:5000" -ForegroundColor Green
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Yellow
Write-Host ""

& $pythonExe app.py

