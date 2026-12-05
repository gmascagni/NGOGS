@echo off
setlocal
title AEGIS // Master Module Updater
color 0A

:: Ensure working directory is drive root
cd /d "%~dp0"

echo ===============================================================================
echo        AEGIS COLD STORAGE // AUTONOMOUS KNOWLEDGE AND AI UPDATER
echo ===============================================================================
echo  Target Drive : %~dp0
echo.
echo  Choose Update Scope:
echo.
echo   [1] QUICK UPDATE (Recommended)
echo       - Downloads open-source technical manuals and OpenStax textbooks
echo       - Completes in 2-3 minutes.
echo.
echo   [2] COMPLETE ARCHIVAL EXPANSION (~120 GB+)
echo       - Downloads Full English Wikipedia (NoPic, 6.8M articles, ~49 GB)
echo       - Downloads Project Gutenberg Complete (~72 GB)
echo       - Downloads Khan Academy STEM (~25 GB)
echo       - Resumable multi-stream download with progress bars.
echo.
echo   [3] AUDIT INVENTORY ONLY
echo       - Verifies existing files without downloading anything.
echo.
echo ===============================================================================

set "CHOICE=1"
set /p CHOICE="Enter option [1-3] (Default: 1): "

if "%CHOICE%"=="2" goto DO_COMPLETE
if "%CHOICE%"=="3" goto DO_AUDIT
goto DO_QUICK

:DO_QUICK
echo.
echo [*] Starting Quick Update for Manuals and Textbooks...
python update_all_modules.py --tier quick
goto FINISHED

:DO_COMPLETE
echo.
echo [*] Starting Complete Archival Download...
python update_all_modules.py --tier complete
goto FINISHED

:DO_AUDIT
echo.
echo [*] Running Inventory Audit...
python update_all_modules.py --check-only
goto FINISHED

:FINISHED
echo.
pause
