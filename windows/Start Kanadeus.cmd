@echo off
setlocal
cd /d "%~dp0"
title Kanadeus - Local studio
where bun >nul 2>&1
if errorlevel 1 goto missing
bun -e "process.exit(Bun.semver.satisfies(Bun.version, '>=1.4.2') ? 0 : 1)"
if errorlevel 1 goto missing
if not exist "Studio.html" goto incomplete
if not exist "start.mjs" goto incomplete
bun start.mjs --open
if errorlevel 1 (
  echo.
  echo Check if Kanadeus is already running. See START HERE.txt for help.
  pause
  exit /b 1
)
exit /b 0
:missing
echo Install Bun 1.4.2 or later from https://bun.com/ and reopen this launcher.
echo You can open Studio.html directly to try the studio without Bun.
pause
exit /b 1
:incomplete
echo Extract every file in the ZIP before opening Start Kanadeus.cmd.
pause
exit /b 1
