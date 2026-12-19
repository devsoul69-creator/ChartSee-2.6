@echo off
title ChartSee - One Click Dev Test (No Installer) - v2.6.2
setlocal EnableDelayedExpansion

REM ============================================================
REM ChartSee - ONE CLICK DEV TEST - v2.6.2
REM v2.6.2: Docs + Bat Refresh. Frontend is ES modules in frontend/src/ - 21 canonical files + Index.html + css/Style.css + importmap ?v=RW1-2026-12-12.
REM v2.6.2: Preflight checks ALL 21 src/ files + Index.html + importmap, NOT js/01-08.js. frontend/js/ is EMPTY (Step 8 done) - do NOT fail for js/.
REM v2.6.2: 5173 fallback REMOVED. If backend is up but does not serve UI, FAIL LOUD - do NOT start static 5173 server.
REM The backend serves the whole frontend/ folder, so subfolders need NO backend change.
REM v5: Backend serves frontend, tabs persist per-tab state (symbol/TF/indicators/drawings/view),
REM infinite scroll left fetches older bars via from_time, default count=2000.
REM This removes the old 5173 static server + CORS mismatch that
REM caused "Backend error" / "Failed to fetch" / blank charts.
REM 5173 is still cleaned up if an old dev server is running, and
REM CORS allowlist in server/main.py: Tauri origins + regex localhost / 127.0.0.1 ports 8000, 5173, 5174, 3000, 8080, 5500. Do NOT open to any port.
REM ============================================================

set "BASE=%~dp0"
if "%BASE:~-1%"=="\" set "BASE=%BASE:~0,-1%"
echo [ChartSee] Batch folder: %BASE%
if not exist "%BASE%\server\main.py" (
  if exist "C:\ChartSee\server\main.py" set "BASE=C:\ChartSee"
)
echo [ChartSee] Project: %BASE%
echo.

set "BACKEND_DIR="
set "REQ_FILE="
if exist "%BASE%\server\main.py" (
  set "BACKEND_DIR=%BASE%"
  echo [OK] Found FLAT layout: %BASE%\server\main.py
)
if not defined BACKEND_DIR (
  echo [ERROR] Cannot find server\main.py in %BASE%\server\main.py
  echo Put this .bat in C:\ChartSee\ and double-click again.
  pause
  exit /b 1
)
set "FRONTEND_DIR="
if exist "%BASE%\frontend\index.html" set "FRONTEND_DIR=%BASE%\frontend"
REM P3: tauri-packaging/frontend does not exist. Frontend is frontend/ only. No stale fallback.
if not defined FRONTEND_DIR (
  echo [ERROR] Cannot find frontend\index.html
  pause
  exit /b 1
)

REM --- v2.6.2 preflight: RW1 rewrite. ALL 21 canonical src/ files. js/01-08.js is legacy - WARN only, do NOT fail. ---
set "MISSING="
if not exist "%FRONTEND_DIR%\index.html" if not exist "%FRONTEND_DIR%\Index.html" set "MISSING=%MISSING% Index.html"
if not exist "%FRONTEND_DIR%\css\Style.css" set "MISSING=%MISSING% css\Style.css"
if not exist "%FRONTEND_DIR%\src\shell\init.js" set "MISSING=%MISSING% src\shell\init.js"
if not exist "%FRONTEND_DIR%\src\shell\shell.js" set "MISSING=%MISSING% src\shell\shell.js"
if not exist "%FRONTEND_DIR%\src\chart\geometry.js" set "MISSING=%MISSING% src\chart\geometry.js"
if not exist "%FRONTEND_DIR%\src\chart\render.js" set "MISSING=%MISSING% src\chart\render.js"
if not exist "%FRONTEND_DIR%\src\chart\chart.js" set "MISSING=%MISSING% src\chart\chart.js"
if not exist "%FRONTEND_DIR%\src\chart\drawings.js" set "MISSING=%MISSING% src\chart\drawings.js"
if not exist "%FRONTEND_DIR%\src\state\store.js" set "MISSING=%MISSING% src\state\store.js"
if not exist "%FRONTEND_DIR%\src\state\broker.js" set "MISSING=%MISSING% src\state\broker.js"
if not exist "%FRONTEND_DIR%\src\state\persist.js" set "MISSING=%MISSING% src\state\persist.js"
if not exist "%FRONTEND_DIR%\src\tabs\tabs.js" set "MISSING=%MISSING% src\tabs\tabs.js"
if not exist "%FRONTEND_DIR%\src\tabs\workspaces.js" set "MISSING=%MISSING% src\tabs\workspaces.js"
if not exist "%FRONTEND_DIR%\src\api\api.js" set "MISSING=%MISSING% src\api\api.js"
if not exist "%FRONTEND_DIR%\src\data\data.js" set "MISSING=%MISSING% src\data\data.js"
if not exist "%FRONTEND_DIR%\src\data\live.js" set "MISSING=%MISSING% src\data\live.js"
if not exist "%FRONTEND_DIR%\src\chart\coords.js" set "MISSING=%MISSING% src\chart\coords.js"
if not exist "%FRONTEND_DIR%\src\chart\crosshair.js" set "MISSING=%MISSING% src\chart\crosshair.js"
if not exist "%FRONTEND_DIR%\src\chart\scale.js" set "MISSING=%MISSING% src\chart\scale.js"
if not exist "%FRONTEND_DIR%\src\utils\dom.js" set "MISSING=%MISSING% src\utils\dom.js"
if not exist "%FRONTEND_DIR%\src\utils\format.js" set "MISSING=%MISSING% src\utils\format.js"
if not exist "%FRONTEND_DIR%\src\utils\log.js" set "MISSING=%MISSING% src\utils\log.js"
if not exist "%FRONTEND_DIR%\src\utils\time.js" set "MISSING=%MISSING% src\utils\time.js"
if defined MISSING (
  echo [ERROR] Missing frontend files:%MISSING%
  echo Copy src/... modules into %FRONTEND_DIR%\src\
  pause
  exit /b 1
)
echo [OK] Frontend RW1 src/ present ^(21 src files + Index.html + css\Style.css = 23 files checked^)
REM --- v2.6.2: importmap check - Index.html must load src/ with RW1-2026-12-12, not js/01-08.js ---
findstr /C:"RW1-2026-12-12" "%FRONTEND_DIR%\Index.html" >nul 2>nul
if errorlevel 1 (
  if exist "%FRONTEND_DIR%\index.html" findstr /C:"RW1-2026-12-12" "%FRONTEND_DIR%\index.html" >nul 2>nul
)
if errorlevel 1 (
  echo [ERROR] Index.html has no RW1-2026-12-12 importmap. Step 8 cutover not done - Index.html still loads js/01-08.js.
  echo Run Step 8 cutover on Index.html first, then re-run this bat.
  pause
  exit /b 1
)
echo [OK] Index.html importmap RW1-2026-12-12 present
REM --- v2.6.2: legacy js/ + duplicate Copies - WARN only, do NOT fail. Delete only the Copy after diff. ---
if exist "%FRONTEND_DIR%\js\01-Api.js" echo [WARN] Legacy js/01-08.js still present - should be EMPTY after Step 8. Do NOT run old bat.
if exist "%FRONTEND_DIR%\src\chart\drawings - Copy.js" echo [WARN] Duplicate src\chart\drawings - Copy.js present - diff vs drawings.js, delete ONLY the Copy.
if exist "%FRONTEND_DIR%\src\chart\geometry - Copy.js" echo [WARN] Duplicate src\chart\geometry - Copy.js present - diff vs geometry.js, delete ONLY the Copy.
dir /b /s "%FRONTEND_DIR%\src\*_1.js" >nul 2>nul
if not errorlevel 1 echo [WARN] Duplicate *_1.js sync file(s) present in src\ - diff, delete ONLY the *_1.js copy.
dir /b /s "%FRONTEND_DIR%\src\*_2.js" >nul 2>nul
if not errorlevel 1 echo [WARN] Duplicate *_2.js sync file(s) present in src\ - diff, delete ONLY the *_2.js copy.
if exist "%FRONTEND_DIR%\index-v41-backup.html" echo [WARN] Frontend backup index-v41-backup.html is inside frontend\ and is served - move it to backups\ outside frontend\
if exist "%FRONTEND_DIR%\Index-v42_backup.html" echo [WARN] Frontend backup Index-v42_backup.html is inside frontend\ and is served - move it to backups\ outside frontend\
if exist "%BASE%\ChartSee-Dev-Start-v8-1.bat" echo [WARN] Old launcher ChartSee-Dev-Start-v8-1.bat still present - archive to D:, keep only v2.6.2
if exist "%BASE%\ChartSee-Dev-Start-v2.4.bat" echo [WARN] Old launcher ChartSee-Dev-Start-v2.4.bat still present - archive to D:, keep only v2.6.2
if exist "%BASE%\ChartSee-Dev-Start-v2.5.bat" echo [WARN] Old launcher ChartSee-Dev-Start-v2.5.bat still present - archive to D:, keep only v2.6.2
if exist "%BASE%\ChartSee-Dev-Start-v2.6.bat" echo [WARN] Old launcher ChartSee-Dev-Start-v2.6.bat still present - archive to D:, keep only v2.6.2
if exist "%BASE%\ChartSee-Dev-Start-v2.6.1.bat" echo [WARN] Old launcher ChartSee-Dev-Start-v2.6.1.bat still present - archive to D:, keep only v2.6.2
set "BMISSING="
if not exist "%BACKEND_DIR%\server\main.py" set "BMISSING=%BMISSING% server\main.py"
if not exist "%BACKEND_DIR%\server\db\store.py" set "BMISSING=%BMISSING% server\db\store.py"
if not exist "%BACKEND_DIR%\server\adapters\local_mt5.py" set "BMISSING=%BMISSING% server\adapters\local_mt5.py"
if not exist "%BACKEND_DIR%\server\core\seelang.py" set "BMISSING=%BMISSING% server\core\seelang.py"
if defined BMISSING ( echo [ERROR] Missing backend files:%BMISSING% & pause & exit /b 1 )
echo [OK] Backend files present ^(server\main.py + server\db\store.py + server\adapters\local_mt5.py + server\core\seelang.py^)
REM --- v2.6.2: .see files are optional - WARN only, do NOT fail. Shell must start even if no .see file is present. ---
if not exist "%BACKEND_DIR%\server\seelang_lib\*.see" echo [WARN] No .see files in server\seelang_lib\ - SeeLang library empty, shell still starts. Add .see files later.
if exist "%BACKEND_DIR%\Requirements.txt" set "REQ_FILE=%BACKEND_DIR%\Requirements.txt"
if not defined REQ_FILE if exist "%BACKEND_DIR%\requirements.txt" set "REQ_FILE=%BACKEND_DIR%\requirements.txt"
if not defined REQ_FILE if exist "%BASE%\Requirements.txt" set "REQ_FILE=%BASE%\Requirements.txt"
if not defined REQ_FILE if exist "%BASE%\requirements.txt" set "REQ_FILE=%BASE%\requirements.txt"
echo [OK] Backend:  %BACKEND_DIR%
echo [OK] Frontend: %FRONTEND_DIR%
if defined REQ_FILE ( echo [OK] Requirements: %REQ_FILE% ) else ( echo [ERROR] Missing Requirements.txt - Requirements.txt is the lock, will not guess versions. & pause & exit /b 1 )
echo.

REM --- Check Python (runtime check, NOT %errorlevel% in a block) ---
where python >nul 2>nul
if errorlevel 1 (
  echo [ERROR] python not found. Install Python 3.14 and tick "Add to PATH".
  pause
  exit /b 1
)
python --version
echo.

if not exist "%APPDATA%\ChartSee\accounts.json" (
  echo [INFO] No encrypted accounts.json yet - backend will start with no broker logins.
  echo [INFO] If .env has XM/HFM logins, the backend migrates them once on startup. Otherwise add a login in ChartSee.
) else (
  echo [OK] Encrypted accounts.json found.
)
echo.

REM --- Deps: use labels so the outer else can never bind to the nested if ---
echo [1/4] Checking Python deps...
python -c "import fastapi, uvicorn, pydantic, dotenv" >nul 2>nul
if not errorlevel 1 goto :deps_ok
echo Deps missing - installing... (first time only, 1-2 min)
if defined REQ_FILE (
  echo Installing from %REQ_FILE%
  python -m pip install -r "%REQ_FILE%" --no-warn-script-location
) else (
  python -m pip install fastapi==0.115.0 "uvicorn[standard]==0.30.0" MetaTrader5==5.0.6231 pandas numpy pydantic python-dotenv==1.0.1 --no-warn-script-location
)
if errorlevel 1 (
  echo [ERROR] pip install REALLY failed - see errors above.
  echo Try: python -m pip install -r "%REQ_FILE%"
  pause
  exit /b 1
)
echo [OK] pip install finished.
goto :deps_done
:deps_ok
echo [OK] Deps already installed - skipping pip install.
:deps_done
echo.

echo [2/4] Stopping old servers on 8000 / 5173...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8000 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>nul
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :5173 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>nul
ping -n 3 127.0.0.1 >nul
echo.

echo [3/4] Starting BACKEND: cd /d "%BACKEND_DIR%" ^&^& python -m server.main
start "ChartSee Backend" cmd /k "cd /d "%BACKEND_DIR%" && python -m server.main"
echo Backend window opened - look for: Uvicorn running on http://127.0.0.1:8000
echo.

echo Waiting for backend...
set "READY=0"
for /l %%i in (1,1,30) do (
  powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://127.0.0.1:8000/health).StatusCode } catch { exit 1 }" >nul 2>nul
  if !errorlevel! equ 0 ( set "READY=1" & goto :ready )
  ping -n 2 127.0.0.1 >nul
  echo  ... waiting %%i/30
)
:ready
if "%READY%"=="1" ( echo. & echo [OK] Backend UP: http://127.0.0.1:8000/health ) else ( echo. & echo [WARNING] Backend did not answer in 30s. Check the "ChartSee Backend" window. )
echo.

echo [4/4] Checking UI + candles...
set "UI_URL=http://127.0.0.1:8000/"
if "%READY%"=="1" (
  powershell -NoProfile -Command "try { $r=Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 http://127.0.0.1:8000/; if($r.Content -match 'ChartSee'){ Write-Host '[OK] Backend serves the UI'; exit 0 } else { Write-Host '[WARN] Backend / did not contain ChartSee'; exit 1 } } catch { Write-Host ('[WARN] Backend / failed: ' + $_.Exception.Message); exit 1 }"
  if not errorlevel 1 (
    set "UI_URL=http://127.0.0.1:8000/"
  ) else (
    echo [ERROR] Backend is up but does NOT serve the UI on 8000. FAIL LOUD - NOT starting static 5173 server.
    echo [ERROR] Check server/main.py - it must serve frontend/. Do NOT open 5173, candles will fail.
    pause
    exit /b 1
  )
  powershell -NoProfile -Command "try { $c=Invoke-RestMethod -TimeoutSec 5 'http://127.0.0.1:8000/candles?symbol=XAUUSD&timeframe=M15&count=5'; if($c.Count -gt 0){ Write-Host ('[OK] Candles OK: ' + $c.Count + ' bars') } else { Write-Host '[WARN] Backend up but /candles returned 0 bars. Click Connect MT5 or check .env.' } } catch { Write-Host ('[WARN] /candles failed: ' + $_.Exception.Message) }"
) else (
  echo [WARN] Not opening the browser because the backend is not ready.
)
echo.

if "%READY%"=="1" (
  echo Opening ChartSee: !UI_URL!
  start "" "!UI_URL!"
)
echo.
echo ============================================================
echo  ChartSee DEV RUNNING (no installer) - v2.6.2
echo  UI:      !UI_URL!
echo  Health:  http://127.0.0.1:8000/health
echo  Candles: http://127.0.0.1:8000/candles?symbol=XAUUSD^&timeframe=M15^&count=5
echo  PIN: from your local Settings - never paste it in chat.
echo ============================================================
echo  If the chart is blank:
echo   1. Click "Connect MT5" in the app.
echo   2. Check the "ChartSee Backend" window for MT5/login errors.
echo   3. Try symbol XAUUSD or GOLD# (broker name may differ).
echo   4. Open F12 - Console/Network shows the real /candles response.
echo ============================================================
echo  TO STOP: press any key here.
echo ============================================================
pause >nul
echo Stopping...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8000 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>nul
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :5173 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>nul
taskkill /FI "WINDOWTITLE eq ChartSee Backend*" /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq ChartSee Frontend*" /F >nul 2>nul
echo Stopped.
ping -n 3 127.0.0.1 >nul
exit /b 0
