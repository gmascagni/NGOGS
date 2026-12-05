@echo off
setlocal
cd /d "%~dp0"
title AEGIS // Cryptographic Cold Storage Integrity Verification

echo ===============================================================================
echo             AEGIS ARCHIVE INTEGRITY VERIFICATION (SHA-256)
echo ===============================================================================
echo.

where python >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [!] Python is not installed or not in PATH on this host machine.
    echo     Falling back to PowerShell Get-FileHash verification...
    powershell -NoProfile -ExecutionPolicy Bypass -Command ^
        "$manifest = 'archives\checksums.sha256'; if (Test-Path $manifest) { Get-Content $manifest | ForEach-Object { if ($_ -and -not $_.StartsWith('#')) { $parts = $_ -split '\s+', 2; $exp = $parts[0]; $f = $parts[1].TrimStart('*'); if (Test-Path $f) { $act = (Get-FileHash -Algorithm SHA256 $f).Hash; if ($act -eq $exp) { Write-Host \"[PASSED] $f\" -ForegroundColor Green } else { Write-Host \"[CORRUPTED] $f\" -ForegroundColor Red } } else { Write-Host \"[MISSING] $f\" -ForegroundColor Yellow } } } } else { Write-Host 'No manifest found at archives\\checksums.sha256' -ForegroundColor Red }"
) else (
    python verify_integrity.py
)

echo.
echo Verification complete.
pause
