@echo off
rem Double-click to test your own tender. Keep the window open while you work; close it to stop.
cd /d "%~dp0pipeline"
uv run -q python -m upload
pause
