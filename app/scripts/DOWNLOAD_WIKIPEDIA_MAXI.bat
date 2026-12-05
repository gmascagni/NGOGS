@echo off
TITLE AEGIS Knowledge Engine - Wikipedia Maxi Downloader (118 GB)
COLOR 0B
cls
echo ==============================================================================
echo        AEGIS OFFLINE SURVIVAL ARCHIVE - WIKIPEDIA MAXI DOWNLOADER
echo ==============================================================================
echo.
echo  Target:  English Wikipedia Complete with ALL High-Resolution Images
echo  Size:    ~118.67 GB (Compressed Kiwix ZIM Format)
echo  Engine:  aria2c Multithreaded Resumable Ingestion Engine (8x Parallel Streams)
echo.
echo  Storage Target: D:\archives\zim\wikipedia_en_all_maxi_2026-08.zim
echo.
echo  NOTE: This download is 100%% fully resumable.
echo  You can close this window or hit Ctrl+C at any time without losing progress.
echo ==============================================================================
echo.

python "D:\download_wikipedia_maxi.py"

echo.
echo ==============================================================================
echo Execution complete.
echo ==============================================================================
pause
