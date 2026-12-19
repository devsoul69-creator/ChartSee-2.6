@echo off
setlocal
title ChartSee 2.6 Public Upload
cd /d "%~dp0"

where git >nul 2>nul
if errorlevel 1 goto :nogit
if not exist "frontend\Index.html" goto :wrongfolder
if not exist "server\main.py" goto :wrongfolder

set "SRC=%CD%"
set "DST=%~dp0..\ChartSee-Public-2.6"

echo Source folder: %SRC%
echo Clean copy folder: %DST%
echo.
echo Close ChartSee before continuing so files are not locked.
echo The clean copy folder is managed by this script. Do not store your own files there.
echo.
set /p "REPO_URL=Paste the new empty repo HTTPS URL: "
if "%REPO_URL%"=="" goto :nourl
echo %REPO_URL% | findstr /I "github.com" >nul
if errorlevel 1 goto :nourl

echo.
echo Copying clean snapshot...
robocopy "%SRC%" "%DST%" /MIR /R:1 /W:1 /XD .git __pycache__ node_modules .venv venv "%SRC%\build" "%SRC%\dist" "%SRC%\src-tauri\target" "%SRC%\server\data" /XF .env .env.local accounts.json credentials.json *.pyc *.pyo *.log *.db *.sqlite *.sqlite3 *.key *.pem >nul
if errorlevel 8 goto :copyfail

cd /d "%DST%"
if exist ".env" goto :secretfound

> ".gitignore" echo .env
>> ".gitignore" echo .env.*
>> ".gitignore" echo !.env.example
>> ".gitignore" echo __pycache__/
>> ".gitignore" echo *.py[cod]
>> ".gitignore" echo /build/
>> ".gitignore" echo /dist/
>> ".gitignore" echo /src-tauri/target/
>> ".gitignore" echo /server/data/
>> ".gitignore" echo node_modules/
>> ".gitignore" echo .venv/
>> ".gitignore" echo venv/
>> ".gitignore" echo *.log
>> ".gitignore" echo *.db
>> ".gitignore" echo *.sqlite*
>> ".gitignore" echo *.key
>> ".gitignore" echo *.pem
>> ".gitignore" echo accounts.json
>> ".gitignore" echo credentials.json

if not exist ".git" git init
git branch -M main
git remote remove origin >nul 2>nul
git remote add origin "%REPO_URL%"
git add .

echo.
echo ===== Files ready to upload =====
git status --short
echo.
echo STOP CHECK: Press Ctrl+C now if you see .env, accounts, credentials, a database, a key, or a PIN file.
echo.
echo Public commit name and email:
git config user.name
git config user.email
echo Press Ctrl+C now if that email must stay private.
pause

git config user.name >nul 2>nul
if errorlevel 1 goto :noidentity
git config user.email >nul 2>nul
if errorlevel 1 goto :noidentity

git commit -m "ChartSee 2.6 WIP snapshot"
git push -u origin main
if errorlevel 1 goto :pushfail

echo.
echo Upload done. Open the repo link and check the file list.
pause
exit /b 0

:nogit
echo Git was not found. Install Git for Windows, then run this file again.
pause
exit /b 1

:wrongfolder
echo This batch file must sit in C:\ChartSee beside the frontend and server folders.
pause
exit /b 1

:nourl
echo No valid repo URL was entered. Nothing was uploaded.
pause
exit /b 1

:copyfail
echo Copy failed. Close ChartSee and any program using its files, then try again.
pause
exit /b 1

:secretfound
echo STOP: .env was found in the clean copy. Nothing was uploaded.
pause
exit /b 1

:noidentity
echo Git name or email is not set in this repo.
echo Set a name and a private noreply email, then run this file again.
pause
exit /b 1

:pushfail
echo Push failed. Check the repo URL, sign in when prompted, and confirm the repo is empty.
pause
exit /b 1
