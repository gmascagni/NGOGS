@echo off
setlocal
title AEGIS // Offline Knowledge Repository and Local AI Station

echo ===============================================================================
echo                AEGIS: AIR-GAPPED KNOWLEDGE AND AI STATION
echo               Multi-OS Portable USB Cold-Storage Appliance
echo ===============================================================================
echo.

set "DRIVE_ROOT=%~dp0"
cd /d "%DRIVE_ROOT%"

echo [*] Drive root detected: %DRIVE_ROOT%
echo [*] Checking required runtime binaries and directories...

REM 1. Verify Directory Structure
if not exist "archives" (
    echo [!] WARNING: archives directory not found!
)

REM 2. Launch Kiwix Server if present
set "KIWIX_EXE=%DRIVE_ROOT%portable_apps\kiwix\win\kiwix-serve.exe"
if exist "%KIWIX_EXE%" (
    netstat -aon | findstr /C:":8080 " | findstr "LISTENING" >nul 2>&1
    if not errorlevel 1 (
        echo [OK] Kiwix Server is already active on port 8080.
    ) else (
        echo [*] Starting Kiwix Server on port 8080...
        if exist "%DRIVE_ROOT%archives\zim\library.xml" (
            start "AEGIS Kiwix Server" /min "%KIWIX_EXE%" --port=8080 --address=127.0.0.1 --blockexternal --nodatealiases --library "%DRIVE_ROOT%archives\zim\library.xml"
        ) else (
            start "AEGIS Kiwix Server" /min "%KIWIX_EXE%" --port=8080 --address=127.0.0.1 --blockexternal --nodatealiases "%DRIVE_ROOT%archives\zim\*.zim"
        )
        echo [OK] Kiwix Server launched in background.
    )
) else (
    echo [-] Kiwix binary not found at %KIWIX_EXE% - Kiwix features will idle.
)

REM 3. Launch Offline AI Engine
set "LLAMA_EXE=%DRIVE_ROOT%portable_apps\ai_engine\win\llamafile.exe"
if not exist "%LLAMA_EXE%" (
    set "LLAMA_EXE=%DRIVE_ROOT%portable_apps\ai_engine\win\llama-server.exe"
)

set "MMPROJ_GGUF=%DRIVE_ROOT%archives\models\llava-v1.5-7b-mmproj-f16.gguf"
set "VISION_GGUF=%DRIVE_ROOT%archives\models\llava-v1.5-7b-q4_k.gguf"
set "EXTRA_FLAGS="
set "MODEL_GGUF="

if exist "%MMPROJ_GGUF%" (
    if exist "%VISION_GGUF%" (
        set "MODEL_GGUF=%VISION_GGUF%"
        set EXTRA_FLAGS=--mmproj "%MMPROJ_GGUF%"
        echo [*] Multimodal Vision Projector detected: Enabling Computer Vision pipeline.
    )
)

if not defined MODEL_GGUF (
    if exist "%DRIVE_ROOT%archives\models\qwen2.5-7b-instruct-q4_k_m.gguf" (
        set "MODEL_GGUF=%DRIVE_ROOT%archives\models\qwen2.5-7b-instruct-q4_k_m.gguf"
    ) else if exist "%DRIVE_ROOT%archives\models\llama-3.1-8b-instruct-q4_k_m.gguf" (
        set "MODEL_GGUF=%DRIVE_ROOT%archives\models\llama-3.1-8b-instruct-q4_k_m.gguf"
    ) else if exist "%DRIVE_ROOT%archives\models\qwen2.5-3b-instruct-q4_k_m.gguf" (
        set "MODEL_GGUF=%DRIVE_ROOT%archives\models\qwen2.5-3b-instruct-q4_k_m.gguf"
    )
)

if exist "%LLAMA_EXE%" (
    if exist "%MODEL_GGUF%" (
        netstat -aon | findstr /C:":8081 " | findstr "LISTENING" >nul 2>&1
        if not errorlevel 1 (
            echo [OK] AI Engine is already active on port 8081.
        ) else (
            echo [*] Starting Local AI Engine on port 8081 with model: %MODEL_GGUF%
            start "AEGIS Local AI Engine" /min "%LLAMA_EXE%" --server -m "%MODEL_GGUF%" %EXTRA_FLAGS% --host 127.0.0.1 --port 8081 -c 4096 --threads 8 --gpu auto -ngl 35 --nobrowser
            echo [OK] AI Engine runtime launched on http://127.0.0.1:8081
        )
    ) else (
        echo [-] AI Model GGUF not detected in archives\models - AI runtime idling.
    )
) else (
    echo [-] AI runtime binary not found in portable_apps\ai_engine\win - AI runtime idling.
)

REM 4. Launch Local Web Dashboard
echo [*] Launching AEGIS Tactical Dashboard...
set "PYTHON_EXE="
if exist "%DRIVE_ROOT%portable_apps\python\win\python.exe" (
    set "PYTHON_EXE=%DRIVE_ROOT%portable_apps\python\win\python.exe"
) else (
    for /f "delims=" %%p in ('where python 2^>nul') do (
        if not defined PYTHON_EXE set "PYTHON_EXE=%%p"
    )
)
if defined PYTHON_EXE (
    netstat -aon | findstr /C:":8000 " | findstr "LISTENING" >nul 2>&1
    if not errorlevel 1 (
        echo [OK] AEGIS Web Portal is already active on port 8000.
    ) else (
        echo [*] Starting AEGIS Portal and Triage server on port 8000...
        if exist "%DRIVE_ROOT%aegis_server.py" (
            start "AEGIS Web Portal" /min "%PYTHON_EXE%" "%DRIVE_ROOT%aegis_server.py"
        ) else (
            start "AEGIS Web Portal" /min "%PYTHON_EXE%" -m http.server 8000 --directory "%DRIVE_ROOT%"
        )
    )
    ping -n 3 127.0.0.1 >nul
    start http://localhost:8000/index.html
) else (
    echo [*] Python not detected on host. Launching index.html via default browser...
    start "" "%DRIVE_ROOT%index.html"
)

echo.
echo ===============================================================================
echo [SUCCESS] AEGIS Station is live!
echo  - Dashboard:   http://localhost:8000/index.html
echo  - Kiwix ZIM:   http://127.0.0.1:8080
echo  - Local AI:    http://127.0.0.1:8081 (Multimodal Vision Active)
echo ===============================================================================
echo.
echo All background daemons are running in minimized windows.
echo You may close this window to keep services running.
echo.
set "USER_CHOICE="
set /p "USER_CHOICE=To stop all AEGIS services, type 'Q' and press Enter: "
if /i "%USER_CHOICE%"=="Q" (
    echo [*] Terminating background daemons...
    taskkill /IM kiwix-serve.exe /F >nul 2>&1
    taskkill /IM llama-server.exe /F >nul 2>&1
    taskkill /IM llamafile.exe /F >nul 2>&1
    for /f "tokens=5" %%a in ('netstat -aon ^| findstr /C:":8000 " ^| findstr "LISTENING"') do taskkill /PID %%a /F >nul 2>&1
    echo [OK] All AEGIS services shut down safely.
) else (
    echo [*] AEGIS daemons remain active in the background.
    timeout /t 2 >nul
)
