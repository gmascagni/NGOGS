@echo off
TITLE AEGIS Geospatial - Offline OpenStreetMap Ingestion Engine
COLOR 0B
cls
echo ==============================================================================
echo       AEGIS OFFLINE GEOSPATIAL - STEP 4: OPENSTREETMAP VECTOR TILES
echo ==============================================================================
echo.
echo  Available Offline Map Packages:
echo    [1] North America Complete (21.1 GB) - USA, Canada, Mexico down to street level
echo    [2] United States of America Complete (15.5 GB) - 50 States, trails, rivers, topo
echo    [3] Entire Planet Earth (72.4 GB) - Complete world vector maps
echo    [4] Europe Complete (24.9 GB)
echo    [5] All Available Continents
echo.
echo  Engine: aria2c 8x Segmented Streams (Resumable)
echo  Viewer: Integrates directly into Kiwix Server (http://localhost:8080/)
echo ==============================================================================
echo.

set /p CHOICE="Select map package to download [1-5] (Default: 1): "
if "%CHOICE%"=="" set CHOICE=1

if "%CHOICE%"=="1" python "D:\download_maps.py" --region=north-america
if "%CHOICE%"=="2" python "D:\download_maps.py" --region=usa
if "%CHOICE%"=="3" python "D:\download_maps.py" --region=world
if "%CHOICE%"=="4" python "D:\download_maps.py" --region=europe
if "%CHOICE%"=="5" python "D:\download_maps.py" --region=all

echo.
echo ==============================================================================
echo Execution complete.
echo ==============================================================================
pause
