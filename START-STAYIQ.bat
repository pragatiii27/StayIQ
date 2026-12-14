@echo off
title STAYIQ
cd /d "%~dp0"
echo.
echo   STAYIQ - starting up
echo   --------------------

where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js is not installed. Install the LTS version from https://nodejs.org then run this again.
  pause
  exit /b 1
)
for /f "tokens=1 delims=v." %%a in ('node -v') do set NODEMAJOR=%%a
if %NODEMAJOR% LSS 20 (
  echo   Your Node.js is too old. STAYIQ needs Node 20 or newer. Get the LTS from https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules\next\package.json" (
  echo   Installing packages - first time only, takes a few minutes...
  call npm install
  if errorlevel 1 goto fail
)

echo   Building the site - about a minute...
call npm run build
if errorlevel 1 goto fail

echo.
echo   Ready. Your browser will open at http://localhost:4321
echo   Keep this window open while you use STAYIQ. Close it to stop.
echo.
start "" cmd /c "timeout /t 5 /nobreak >nul & start http://localhost:4321"
call npx next start -p 4321
goto end

:fail
echo.
echo   Something went wrong. Copy the red text above and send it to Claude.
pause
:end
