@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Green Code Academy - Reset PostgreSQL Administrator
if not exist ".env" (
  echo [ERROR] Run start_local_windows.bat first.
  pause
  exit /b 1
)
if not exist ".venv\Scripts\python.exe" (
  echo [ERROR] Install dependencies via start_local_windows.bat first.
  pause
  exit /b 1
)
echo Reset administrator account in current PostgreSQL database.
echo Enter a strong password twice; it is never written to this BAT file.
".venv\Scripts\python.exe" -m flask --app app set-admin-login admin
if errorlevel 1 (
  echo [ERROR] Could not update administrator. Check PostgreSQL and Docker Desktop.
) else (
  echo [OK] Admin login: admin
  echo http://127.0.0.1:5000/admin/login
)
pause
endlocal
