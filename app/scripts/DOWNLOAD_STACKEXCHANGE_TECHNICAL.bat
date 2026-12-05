@echo off
TITLE AEGIS Technical Suite - Stack Exchange Engineering & Survival Q&A
COLOR 0A
cls
echo ==============================================================================
echo       AEGIS OFFLINE KNOWLEDGE - STACK EXCHANGE TECHNICAL SUITE
echo ==============================================================================
echo.
echo  Domains Included (15 High-Priority Offline Archives, ~20.2 GB Total):
echo    1. Electronics & Microcontrollers (4.0 GB)
echo    2. Super User Hardware & Systems (3.8 GB)
echo    3. Ask Ubuntu & Linux Administration (2.6 GB)
echo    4. GIS, Maps & Topography (2.0 GB)
echo    5. Home Improvement, Framing, Plumbing & Electrical (2.0 GB)
echo    6. Applied Physics & Thermodynamics (1.7 GB)
echo    7. Unix Systems & Shell Automation (1.3 GB)
echo    8. Gardening, Soil Ecology & Crop Nutrition (884 MB)
echo    9. Aviation & Avionics Mechanics (483 MB)
echo   10. Biology & Plant Pathology (403 MB)
echo   11. Chemistry & Substance Synthesis (398 MB)
echo   12. Motor Vehicle & Engine Diagnostics (324 MB)
echo   13. Wilderness Survival & Outdoors (135 MB)
echo   14. Amateur Radio (Ham), Antennas & RF (72 MB)
echo   15. Sustainable Living & Off-Grid Energy (26 MB)
echo.
echo  Engine: aria2c 8x Segmented Streams (Resumable)
echo  Storage Target: D:\archives\zim\
echo ==============================================================================
echo.

python "D:\download_stackexchange.py" --tier=technical

echo.
echo ==============================================================================
echo Execution complete.
echo ==============================================================================
pause
