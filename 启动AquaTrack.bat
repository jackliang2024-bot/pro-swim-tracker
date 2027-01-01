@echo off
REM AquaTrack local launcher: serves this folder over HTTP (with Range support) and opens the site.
REM Double-click this file, then open Race Simulator / AI Motion Analysis from the menu.
cd /d "%~dp0"
set PORT=8080
set "PYCMD="
where python >nul 2>nul && set "PYCMD=python"
if not defined PYCMD (
  where py >nul 2>nul && set "PYCMD=py"
)
if not defined PYCMD (
  where node >nul 2>nul && set "PYCMD=node"
)
echo AquaTrack local server: http://127.0.0.1:%PORT%/
echo Keep this window open while using the site. Close it to stop the server.
start "" "http://127.0.0.1:%PORT%/"
if "%PYCMD%"=="python" (
  python serve_pool.py --port %PORT% --host 127.0.0.1
) else if "%PYCMD%"=="py" (
  py serve_pool.py --port %PORT% --host 127.0.0.1
) else if "%PYCMD%"=="node" (
  node server.mjs --port %PORT% --host 127.0.0.1
) else (
  echo Neither Python nor Node.js was found. Please install Python 3 or Node.js first.
)
pause
