@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0"
where node >nul 2>&1
if errorlevel 1 goto install
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 goto install
node server.cjs --open
if errorlevel 1 pause
popd
exit /b
:install
echo Healthcool needs Node.js 24 or newer.
echo Install Node.js from https://nodejs.org/en/download and run START.cmd again.
pause
popd
exit /b 1
