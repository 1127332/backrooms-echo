@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launch-public.ps1"
if errorlevel 1 (
  echo.
  echo Startup failed - see the message above.
  pause
)
endlocal
