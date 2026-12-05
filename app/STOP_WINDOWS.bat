@echo off
setlocal
title AEGIS // Shutdown Daemons
echo ===============================================================================
echo                AEGIS: AIR-GAPPED KNOWLEDGE AND AI STATION
echo                          Shutdown Controller
echo ===============================================================================
echo.
echo [*] Terminating AEGIS background daemons...
taskkill /IM kiwix-serve.exe /F >nul 2>&1
taskkill /IM llama-server.exe /F >nul 2>&1
taskkill /IM llamafile.exe /F >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr /C:":8000 " ^| findstr "LISTENING"') do taskkill /PID %%a /F >nul 2>&1
echo [OK] All AEGIS daemons (Kiwix :8080, Vision AI :8081, Web Portal :8000) stopped.
echo.
timeout /t 2 >nul
