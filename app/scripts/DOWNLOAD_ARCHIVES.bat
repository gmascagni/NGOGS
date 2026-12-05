@echo off
setlocal
title AEGIS // Download Offline Knowledge Archives and AI Models

echo ===============================================================================
echo            AEGIS: AUTOMATED KNOWLEDGE AND AI INGESTION TOOL
echo ===============================================================================
echo.
echo Select the ingestion tier to download onto this drive:
echo.
echo  [1] Complete Archival Tier (RECOMMENDED)
echo      - Full English Wikipedia (6.8M Articles NoPic ~49GB)
echo      - Project Gutenberg Offline Classic Library (~72GB)
echo      - Wikivoyage Complete Illustrated and Topography (~1.07GB)
echo      - Appropedia Appropriate Technology and Permaculture (~1.8GB)
echo      - Wikibooks Technical Library (5.89GB)
echo      - Core Technical and Survival Manuals (USDA Canning, OpenStax)
echo      - Full PC Utility Armory (VLC Portable, Notepad++ Portable, CrystalDiskInfo)
echo.
echo  [2] Technical Manuals and PC Utilities Only (Fast, ~300MB total, under 2 minutes)
echo      - USDA Complete Guide to Home Canning
echo      - OpenStax University STEM Textbooks (Physics, Biology, Chem, Calc, Anatomy)
echo      - Where There Is No Doctor / Medical and Survival Manuals
echo      - Notepad++ Portable, VLC Portable, CrystalDiskInfo Drive Health
echo.
echo  [3] Standard Encyclopedia Tier (~52GB)
echo      - Full English Wikipedia NoPic (6.8M Articles)
echo      - Wikivoyage Complete Illustrated
echo      - Appropedia Appropriate Technology
echo      - All PC Utilities and Manuals
echo.
echo  [4] Starter Baseline (Already Installed ~16GB)
echo      - Wikipedia Top 50k Illustrated, WikiMed, Qwen 2.5 AI Models
echo.
echo ===============================================================================
set "TIER_CHOICE=1"
set /p TIER_CHOICE="Enter selection [1-4, Default=1]: "

if "%TIER_CHOICE%"=="2" (
    set "TIER_PARAM=TechnicalOnly"
) else if "%TIER_CHOICE%"=="3" (
    set "TIER_PARAM=Standard"
) else if "%TIER_CHOICE%"=="4" (
    set "TIER_PARAM=Starter"
) else (
    set "TIER_PARAM=Complete"
)

echo.
echo [*] Launching PowerShell acquisition engine with Bypass execution policy...
echo [*] Selected Tier: %TIER_PARAM%
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0download_curated_archives.ps1" -Tier %TIER_PARAM%

echo.
echo ===============================================================================
echo Ingestion script finished.
echo ===============================================================================
pause
