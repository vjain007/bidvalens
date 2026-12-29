@echo off
rem Opens the demo with both sample tenders. Keep this window open; close it to stop.
cd /d "%~dp0app"
start "" http://localhost:4173
"%LOCALAPPDATA%\bidvalens\node24\node.exe" scripts\serve.mjs
if errorlevel 1 pause
