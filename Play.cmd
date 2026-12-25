@echo off
rem The game in a window of its own.
cd /d "%~dp0"
set "PATH=%PATH%;%USERPROFILE%\.bun\bin"
where bun >nul 2>nul
if errorlevel 1 (
  echo The program 'bun' is missing. It can be had at https://bun.sh
  pause
  exit /b 1
)
if not exist node_modules call bun install
bun tools\window.ts %*
if errorlevel 1 pause
