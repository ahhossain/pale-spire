@echo off
cd /d "%~dp0"
echo Pulling latest Pale Spire from main...
git pull --ff-only origin main
if not exist node_modules (
  echo Installing dependencies...
  call npm install
)
echo Starting Pale Spire 3D...
call npm run dev -- --open
