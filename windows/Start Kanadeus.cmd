@echo off
setlocal
cd /d "%~dp0"
title Kanadeus - Local studio
if not exist "kanadeus.exe" (
  echo Extract every file in the ZIP before opening Start Kanadeus.cmd.
  pause
  exit /b 1
)
".\kanadeus.exe" --open
if errorlevel 1 (
  echo.
  echo Check if Kanadeus is already running. See START HERE.txt for help.
  pause
  exit /b 1
)
