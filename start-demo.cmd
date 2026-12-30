@echo off
rem Opens BidVaLens with the sample tenders and uploads. Keep this window open; close it to stop.
cd /d "%~dp0pipeline"
if not exist "..\app\out\index.html" (echo Run setup.cmd first. & pause & exit /b 1)
uv run -q python -m upload
if errorlevel 1 pause
