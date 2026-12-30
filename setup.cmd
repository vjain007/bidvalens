@echo off
rem Prepares BidVaLens on a new computer. Run once, and again after an update.
setlocal
cd /d "%~dp0"
if exist "%LOCALAPPDATA%\bidvalens\node24\node.exe" set "PATH=%LOCALAPPDATA%\bidvalens\node24;%PATH%"

where uv >nul 2>nul || (echo uv is missing. Get it from https://docs.astral.sh/uv/ and run this again. & goto failed)
where node >nul 2>nul || (echo Node.js is missing. Get version 24 or later from https://nodejs.org and run this again. & goto failed)
node -e "process.exit(+process.versions.node.split('.')[0] < 24 ? 1 : 0)" || (echo Node.js is too old. Get version 24 or later from https://nodejs.org and run this again. & goto failed)

echo 1 of 4: Installing the Python part
uv sync -q --project pipeline || goto failed
echo 2 of 4: Making the sample bids
pushd pipeline
uv run -q python -m generate --tender T1 || (popd & goto failed)
popd
echo 3 of 4: Installing the screens
call npm --prefix app ci --no-audit --no-fund --loglevel=error || goto failed
echo 4 of 4: Building the screens
call npm --prefix app run build || goto failed
echo.
echo Ready. Double-click start-demo.cmd to open BidVaLens.
if not defined CI pause
exit /b 0

:failed
echo.
echo Setup stopped. Fix the problem above, then run setup.cmd again.
if not defined CI pause
exit /b 1
