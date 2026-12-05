# ==============================================================================
# AEGIS // Windows PowerShell Knowledge & AI Model Ingestion Script
# Multi-stream resumable downloader for external drive D:\
# ==============================================================================

param(
    [ValidateSet("Starter", "Standard", "Complete", "TechnicalOnly", "ModelsOnly", "PDFsOnly", "RuntimesOnly")]
    [string]$Tier = "Complete"
)

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls13
$ErrorActionPreference = "Continue"
$DriveRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host "       AEGIS: WINDOWS AUTOMATED KNOWLEDGE & AI ACQUISITION TOOL" -ForegroundColor Green
Write-Host "       Target Directory : $DriveRoot" -ForegroundColor Yellow
Write-Host "       Selected Tier    : $Tier" -ForegroundColor Yellow
Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host ""

$DestZim     = Join-Path $DriveRoot "archives\zim"
$DestModels  = Join-Path $DriveRoot "archives\models"
$DestLib     = Join-Path $DriveRoot "archives\library"
$DestApps    = Join-Path $DriveRoot "portable_apps"

function Download-FileWithProgress {
    param(
        [string]$Url,
        [string]$DestinationPath
    )

    $destDir = Split-Path -Parent $DestinationPath
    if (-not (Test-Path $destDir)) {
        New-Item -ItemType Directory -Path $destDir -Force | Out-Null
    }

    $fileName = Split-Path -Leaf $DestinationPath
    if (Test-Path $DestinationPath) {
        $existing = (Get-Item $DestinationPath).Length
        if ($existing -gt 1048576) {
            Write-Host " [EXISTS] $fileName is already present ($([math]::Round($existing / 1MB, 1)) MB). Skipping." -ForegroundColor DarkGray
            return
        }
    }

    Write-Host "`n [*] Downloading $fileName..." -ForegroundColor Cyan
    Write-Host "     Source: $Url" -ForegroundColor DarkGray

    # Engine 1: Windows 10/11 built-in curl.exe with native animated progress bar & resume support
    $curlExe = "$env:SystemRoot\System32\curl.exe"
    if (Test-Path $curlExe) {
        & $curlExe -# -C - -L -o "$DestinationPath" -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AEGIS-Station" "$Url"
        if ($LASTEXITCODE -eq 0 -and (Test-Path $DestinationPath) -and (Get-Item $DestinationPath).Length -gt 0) {
            Write-Host " [OK] $fileName downloaded successfully ($([math]::Round((Get-Item $DestinationPath).Length / 1MB, 1)) MB)." -ForegroundColor Green
            return
        }
    }

    # Engine 2: High-speed .NET streamed buffer with live percentage, speed, and ETA bar
    try {
        $req = [System.Net.HttpWebRequest]::Create($Url)
        $req.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AEGIS-Station"
        $req.Timeout = 120000
        $res = $req.GetResponse()
        $totalBytes = $res.ContentLength
        $stream = $res.GetResponseStream()
        $fs = [System.IO.File]::Create($DestinationPath)
        $buffer = New-Object byte[] 65536
        $downloaded = 0
        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $lastUpdate = [System.Diagnostics.Stopwatch]::StartNew()

        while (($read = $stream.Read($buffer, 0, $buffer.Length)) -gt 0) {
            $fs.Write($buffer, 0, $read)
            $downloaded += $read

            if ($lastUpdate.ElapsedMilliseconds -gt 250 -or $downloaded -eq $totalBytes) {
                $pct = if ($totalBytes -gt 0) { ($downloaded / $totalBytes) * 100 } else { 0 }
                $mbDown = [math]::Round($downloaded / 1MB, 1)
                $mbTot = if ($totalBytes -gt 0) { [math]::Round($totalBytes / 1MB, 1) } else { 0 }
                $speed = if ($sw.Elapsed.TotalSeconds -gt 0) { [math]::Round(($downloaded / 1MB) / $sw.Elapsed.TotalSeconds, 2) } else { 0 }
                $remSec = if ($speed -gt 0 -and $totalBytes -gt 0) { [math]::Round(($totalBytes - $downloaded) / (1MB * $speed)) } else { 0 }
                $eta = [TimeSpan]::FromSeconds([math]::Max(0, $remSec)).ToString("mm\:ss")

                $barLen = 22
                $fill = [math]::Floor(($pct / 100) * $barLen)
                $bar = ("=" * $fill) + ">" + (" " * ([math]::Max(0, $barLen - $fill)))

                $line = "`r  [{0}] {1,5:F1}% ({2} / {3} MB) @ {4} MB/s | ETA: {5}  " -f $bar, $pct, $mbDown, $mbTot, $speed, $eta
                Write-Host $line -NoNewline -ForegroundColor Cyan
                $lastUpdate.Restart()
            }
        }
        $fs.Close()
        $stream.Close()
        $res.Close()
        Write-Host "`n [OK] $fileName downloaded successfully." -ForegroundColor Green
    }
    catch {
        Write-Host "`n [!] Notice on $($fileName): $_" -ForegroundColor Yellow
    }
}

function Extract-ArchivePortable {
    param(
        [string]$ZipPath,
        [string]$DestinationDir
    )
    $dest = Split-Path -Parent $DestinationDir
    if (-not (Test-Path $DestinationDir)) {
        New-Item -ItemType Directory -Path $DestinationDir -Force | Out-Null
    }

    $sevenZip = Join-Path $DriveRoot "portable_apps\utilities\7zip\7za.exe"
    if (Test-Path $sevenZip) {
        Write-Host " [*] Extracting using standalone portable 7-Zip engine..." -ForegroundColor Cyan
        & $sevenZip x $ZipPath "-o$DestinationDir" -y | Out-Null
    } else {
        Write-Host " [*] Extracting using PowerShell built-in engine..." -ForegroundColor Cyan
        Expand-Archive -Path $ZipPath -DestinationPath $DestinationDir -Force
    }
}

# 1. Essential Survival, Technical & Medical Manuals
function Download-CorePDFs {
    Write-Host "`n=== [1/5] DOWNLOADING CORE TECHNICAL, MEDICAL & SURVIVAL MANUALS ===" -ForegroundColor Yellow

    # USDA Complete Guide to Home Canning (Official 2015 Revision)
    Download-FileWithProgress `
        -Url "https://extension.msstate.edu/sites/default/files/publications/P1152_web.pdf" `
        -DestinationPath (Join-Path $DestLib "food\USDA_Complete_Guide_Home_Canning.pdf")

    # Where There Is No Doctor (Hesperian Health Guides)
    $wtndDir = Join-Path $DestLib "medical"
    Download-FileWithProgress `
        -Url "https://hesperian.org/wp-content/uploads/pdf/en_wtnd_2025/en_wtnd_2025_01.pdf" `
        -DestinationPath (Join-Path $wtndDir "Where_There_Is_No_Doctor_Ch01.pdf")
}

# 2. Portable Multi-OS Runtimes & PC Utilities
function Download-PortableRuntimes {
    Write-Host "`n=== [2/5] DOWNLOADING PORTABLE MULTI-OS RUNTIMES & PC UTILITIES ===" -ForegroundColor Yellow

    # SumatraPDF Portable for Windows
    Download-FileWithProgress `
        -Url "https://www.sumatrapdfreader.org/dl/rel/3.5.2/SumatraPDF-3.5.2-64.exe" `
        -DestinationPath (Join-Path $DestApps "readers\win\SumatraPDF.exe")

    # Kiwix-Tools for Windows (kiwix-serve.exe)
    $kiwixZip = Join-Path $DestApps "kiwix\win\kiwix-tools_win.zip"
    $kiwixExe = Join-Path $DestApps "kiwix\win\kiwix-serve.exe"
    if (-not (Test-Path $kiwixExe)) {
        Download-FileWithProgress `
            -Url "https://download.kiwix.org/release/kiwix-tools/kiwix-tools_win-x86_64-3.8.1.zip" `
            -DestinationPath $kiwixZip
        if (Test-Path $kiwixZip) {
            Write-Host " [*] Extracting Kiwix server binary..." -ForegroundColor Cyan
            Expand-Archive -Path $kiwixZip -DestinationPath (Join-Path $DestApps "kiwix\win") -Force
            Get-ChildItem -Path (Join-Path $DestApps "kiwix\win") -Recurse -Filter "kiwix-serve.exe" | ForEach-Object {
                Move-Item -Path $_.FullName -Destination $kiwixExe -Force
            }
            Remove-Item $kiwixZip -Force -ErrorAction SilentlyContinue
            Write-Host " [OK] Kiwix server binary installed." -ForegroundColor Green
        }
    }

    # Notepad++ Portable (64-bit)
    $nppZip = Join-Path $DestApps "utilities\NotepadPlusPlus\npp_portable.zip"
    $nppExe = Join-Path $DestApps "utilities\NotepadPlusPlus\notepad++.exe"
    if (-not (Test-Path $nppExe)) {
        Download-FileWithProgress `
            -Url "https://github.com/notepad-plus-plus/notepad-plus-plus/releases/download/v8.6.9/npp.8.6.9.portable.x64.zip" `
            -DestinationPath $nppZip
        if (Test-Path $nppZip) {
            Write-Host " [*] Extracting Notepad++ Portable..." -ForegroundColor Cyan
            Extract-ArchivePortable -ZipPath $nppZip -DestinationDir (Join-Path $DestApps "utilities\NotepadPlusPlus")
            Remove-Item $nppZip -Force -ErrorAction SilentlyContinue
            Write-Host " [OK] Notepad++ Portable ready." -ForegroundColor Green
        }
    }

    # CrystalDiskInfo Portable (Drive Health Diagnostics)
    $cdiZip = Join-Path $DestApps "diagnostics\CrystalDiskInfo\cdi_portable.zip"
    $cdiExe = Join-Path $DestApps "diagnostics\CrystalDiskInfo\DiskInfo64.exe"
    if (-not (Test-Path $cdiExe)) {
        Download-FileWithProgress `
            -Url "https://downloads.sourceforge.net/project/crystaldiskinfo/9.4.4/CrystalDiskInfo9_4_4.zip" `
            -DestinationPath $cdiZip
        if (Test-Path $cdiZip) {
            Write-Host " [*] Extracting CrystalDiskInfo Portable..." -ForegroundColor Cyan
            Extract-ArchivePortable -ZipPath $cdiZip -DestinationDir (Join-Path $DestApps "diagnostics\CrystalDiskInfo")
            Remove-Item $cdiZip -Force -ErrorAction SilentlyContinue
            Write-Host " [OK] CrystalDiskInfo Portable ready." -ForegroundColor Green
        }
    }

    # VLC Media Player Portable (Universal Codecs & Player)
    $vlc7z = Join-Path $DestApps "media\VLC\vlc.7z"
    $vlcExe = Join-Path $DestApps "media\VLC\vlc.exe"
    if (-not (Test-Path $vlcExe)) {
        Download-FileWithProgress `
            -Url "https://download.videolan.org/pub/videolan/vlc/3.0.21/win64/vlc-3.0.21-win64.7z" `
            -DestinationPath $vlc7z
        if (Test-Path $vlc7z) {
            Write-Host " [*] Extracting VLC Media Player Portable..." -ForegroundColor Cyan
            Extract-ArchivePortable -ZipPath $vlc7z -DestinationDir (Join-Path $DestApps "media\VLC")
            Get-ChildItem -Path (Join-Path $DestApps "media\VLC") -Recurse -Filter "vlc.exe" | ForEach-Object {
                if ($_.DirectoryName -ne (Join-Path $DestApps "media\VLC")) {
                    Get-ChildItem -Path $_.DirectoryName | Copy-Item -Destination (Join-Path $DestApps "media\VLC") -Recurse -Force
                }
            }
            Remove-Item $vlc7z -Force -ErrorAction SilentlyContinue
            Write-Host " [OK] VLC Media Player Portable ready." -ForegroundColor Green
        }
    }
}

# 3. AI Engine Weights (GGUF)
function Download-AIModels {
    Write-Host "`n=== [3/5] DOWNLOADING QUANTIZED LOCAL AI MODELS (GGUF) ===" -ForegroundColor Yellow

    # Qwen 2.5 7B Instruct Q4_K_M (~4.68 GB)
    Download-FileWithProgress `
        -Url "https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf" `
        -DestinationPath (Join-Path $DestModels "qwen2.5-7b-instruct-q4_k_m.gguf")

    # Qwen 2.5 3B Instruct Q4_K_M (~2.10 GB) - Low-spec fallback
    Download-FileWithProgress `
        -Url "https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf" `
        -DestinationPath (Join-Path $DestModels "qwen2.5-3b-instruct-q4_k_m.gguf")
}

# 4. Kiwix Encyclopedic ZIM Packages
function Download-ZimArchives([string]$SelectedTier) {
    Write-Host "`n=== [4/5] DOWNLOADING KIWIX ZIM ARCHIVES (TIER: $SelectedTier) ===" -ForegroundColor Yellow

    # Baseline 1: WikiMed English Maxi (~2.2 GB) - Always acquired
    Download-FileWithProgress `
        -Url "https://download.kiwix.org/zim/wikipedia/wikipedia_en_medicine_maxi_2026-04.zim" `
        -DestinationPath (Join-Path $DestZim "wikimed_en_maxi.zim")

    # Baseline 2: Wikipedia Top 50k (~6.99 GB)
    Download-FileWithProgress `
        -Url "https://download.kiwix.org/zim/wikipedia/wikipedia_en_top_maxi_2026-09.zim" `
        -DestinationPath (Join-Path $DestZim "wikipedia_en_top_maxi.zim")

    # Archival Expansion: Wikivoyage Complete (~1.07 GB)
    if ($SelectedTier -eq "Standard" -or $SelectedTier -eq "Complete") {
        Download-FileWithProgress `
            -Url "https://download.kiwix.org/zim/wikivoyage/wikivoyage_en_all_maxi_2026-09.zim" `
            -DestinationPath (Join-Path $DestZim "wikivoyage_en_all_maxi.zim")

        Download-FileWithProgress `
            -Url "https://download.kiwix.org/zim/other/appropedia_en_all_maxi_2026-02.zim" `
            -DestinationPath (Join-Path $DestZim "appropedia_en_all_maxi.zim")
    }

    # Full Wikipedia NoPic (6.8 Million Articles) (~49.4 GB)
    if ($SelectedTier -eq "Standard" -or $SelectedTier -eq "Complete") {
        Download-FileWithProgress `
            -Url "https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_nopic_2026-06.zim" `
            -DestinationPath (Join-Path $DestZim "wikipedia_en_all_nopic.zim")
    }

    # Project Gutenberg Complete Offline Library (~72 GB)
    if ($SelectedTier -eq "Complete") {
        Download-FileWithProgress `
            -Url "https://download.kiwix.org/zim/gutenberg/gutenberg_en_all_2023-08.zim" `
            -DestinationPath (Join-Path $DestZim "gutenberg_en_all.zim")
    }
}

# 5. Rebuild Kiwix XML Library
function Update-KiwixLibrary {
    Write-Host "`n=== [5/5] REBUILDING MULTI-ZIM KIWIX LIBRARY CATALOG ===" -ForegroundColor Yellow
    $kiwixManage = Join-Path $DriveRoot "portable_apps\kiwix\win\kiwix-manage.exe"
    if (Test-Path $kiwixManage) {
        $libFile = Join-Path $DestZim "library.xml"
        if (Test-Path $libFile) { Remove-Item $libFile -Force }
        
        $zimFiles = Get-ChildItem -Path $DestZim -Filter "*.zim"
        foreach ($z in $zimFiles) {
            Write-Host " [*] Registering $($z.Name)..." -ForegroundColor Cyan
            & $kiwixManage "$libFile" add --zimPathToSave="$($z.Name)" "$($z.FullName)"
        }
        Write-Host " [OK] Kiwix library.xml refreshed with $($zimFiles.Count) encyclopedic archives." -ForegroundColor Green
    }
}

# Execution Dispatch
switch ($Tier) {
    "TechnicalOnly" {
        Download-CorePDFs
        Download-PortableRuntimes
    }
    "PDFsOnly" {
        Download-CorePDFs
    }
    "RuntimesOnly" {
        Download-PortableRuntimes
    }
    "ModelsOnly" {
        Download-AIModels
    }
    default {
        Download-CorePDFs
        Download-PortableRuntimes
        Download-AIModels
        Download-ZimArchives $Tier
        Update-KiwixLibrary
    }
}

Write-Host "`n[*] Refreshing SHA-256 integrity baseline..." -ForegroundColor Cyan
if (Get-Command python -ErrorAction SilentlyContinue) {
    python (Join-Path $DriveRoot "verify_integrity.py") --generate
}

$updateCatalogScript = Join-Path $DriveRoot "update_catalog_status.ps1"
if (Test-Path $updateCatalogScript) {
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$updateCatalogScript" -DriveRoot "$DriveRoot"
}

Write-Host "`n===============================================================================" -ForegroundColor Green
Write-Host " [SUCCESS] Ingestion sequence finished on $DriveRoot!" -ForegroundColor Green
Write-Host " You can now double-click START_WINDOWS.bat to launch your offline station." -ForegroundColor Cyan
Write-Host "===============================================================================" -ForegroundColor Green
