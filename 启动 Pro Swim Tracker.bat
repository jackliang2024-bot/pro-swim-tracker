@echo off
cd /d "%~dp0"
netstat -ano | findstr ":8080" | findstr "LISTENING" >nul 2>nul
if errorlevel 1 (
  where python >nul 2>nul
  if not errorlevel 1 (
    start "AquaTrack Server" /min cmd /c "python serve_pool.py 8080"
  ) else (
    start "AquaTrack Server" /min cmd /c "py serve_pool.py 8080"
  )
  timeout /t 2 /nobreak >nul
)
start "" http://127.0.0.1:8080/index.html
exit
