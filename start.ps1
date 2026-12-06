# Start OutreachIQ Backend & Frontend locally (Windows PowerShell)
$ErrorActionPreference = "Stop"

Write-Host "Seeding OutreachIQ database..." -ForegroundColor Cyan
& "D:\OutreachIQ\backend\.venv\Scripts\python.exe" "D:\OutreachIQ\scripts\seed_database.py"

Write-Host "Starting FastAPI backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'D:\OutreachIQ\backend'; & '.\.venv\Scripts\uvicorn.exe' app.main:app --reload --port 8000"

Write-Host "Starting Vite frontend on http://localhost:5173 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'D:\OutreachIQ\frontend'; npm run dev"
