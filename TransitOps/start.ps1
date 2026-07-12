# Launches backend + frontend in two new terminals.
Start-Process powershell -ArgumentList '-NoExit', '-Command',
  "cd '$PSScriptRoot\backend'; venv\Scripts\python.exe -m uvicorn app.main:app --port 8000"
Start-Process powershell -ArgumentList '-NoExit', '-Command',
  "cd '$PSScriptRoot\frontend'; npm run dev"
Write-Host "Backend -> http://127.0.0.1:8000/docs   Frontend -> http://localhost:5173"
