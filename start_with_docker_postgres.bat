@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Green Code Academy - Isolated PostgreSQL 17 / Flask
echo ====================================================
echo   GREEN CODE ACADEMY - ISOLATED POSTGRESQL 17
echo ====================================================
if not exist "app.py" (
  echo [ERROR] app.py is missing. Extract the full ZIP first.
  goto failure
)
where py >nul 2>nul
if not errorlevel 1 (
  set "PYCMD=py -3"
) else (
  where python >nul 2>nul
  if errorlevel 1 (
    echo [ERROR] Install Python 3.11+ from python.org
    goto failure
  )
  set "PYCMD=python"
)
echo [1/6] Preparing private database settings...
%PYCMD% scripts\windows_bootstrap.py
if errorlevel 1 goto failure
where docker >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Docker Desktop is required for local PostgreSQL.
  echo Install Docker Desktop, start its engine, then retry.
  goto failure
)
docker info >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Docker Desktop engine is stopped. Launch Docker Desktop first.
  goto failure
)
echo [2/6] Starting persistent PostgreSQL database...
docker compose -f compose.yaml up -d --wait postgres
if errorlevel 1 (
  echo [ERROR] PostgreSQL did not start. Check Docker Desktop and port 5440.
  goto failure
)
if not exist ".venv\Scripts\python.exe" (
  echo [3/6] Creating Python environment...
  %PYCMD% -m venv .venv
  if errorlevel 1 goto failure
)
echo [4/6] Installing Flask and PostgreSQL libraries...
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -r requirements.txt
if errorlevel 1 goto failure
echo [5/6] Preparing PostgreSQL tables and administrator...
".venv\Scripts\python.exe" scripts\check_pg_connection.py
if errorlevel 1 goto failure
".venv\Scripts\python.exe" -m flask --app app routes >nul
if errorlevel 1 goto failure
".venv\Scripts\python.exe" -m flask --app app admin-exists >nul 2>nul
if errorlevel 1 (
  echo.
  echo FIRST LAUNCH: CREATE A REAL ADMIN ACCOUNT IN POSTGRESQL.
  echo Login will be: admin
  echo Enter your own password twice. Password is not stored in this BAT file.
  ".venv\Scripts\python.exe" -m flask --app app set-admin-login admin
  if errorlevel 1 goto failure
)
if exist "material to site" (
  echo Importing curated Russian course documents into isolated Studio PostgreSQL...
  ".venv\Scripts\python.exe" -m flask --app app import-materials "material to site" --apply
  if errorlevel 1 goto failure
)
echo Importing existing Green Code Academy MP4 files into PostgreSQL catalogue...
".venv\Scripts\python.exe" -m flask --app app import-bundled-videos
if errorlevel 1 goto failure
echo [6/6] Starting the website...
echo Website: http://127.0.0.1:5000/
echo Admin:   http://127.0.0.1:5000/admin/login
echo Teacher: http://127.0.0.1:5000/teacher/login
echo Close Flask with Ctrl+C. PostgreSQL data will persist.
start "" "http://127.0.0.1:5000/"
".venv\Scripts\python.exe" -m flask --app app run --host 127.0.0.1 --port 5000 --no-debugger --no-reload
goto done
:failure
echo.
echo [ERROR] Startup failed. Do not delete Docker volumes or .env.
pause
:done
endlocal
