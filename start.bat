@echo off
echo Starting AeroTwin AI...
start "AeroTwin Backend" cmd /k "cd /d %~dp0backend && python -m venv venv 2>nul && call venv\Scripts\activate && pip install -r requirements.txt -q && uvicorn main:app --reload --host 0.0.0.0 --port 8000"
timeout /t 8 /nobreak >nul
start "AeroTwin Frontend" cmd /k "cd /d %~dp0frontend && npm install && npm run dev"
timeout /t 5 /nobreak >nul
start chrome http://localhost:5173
echo AeroTwin AI launched in Chrome.
