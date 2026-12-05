@echo off
TITLE AEGIS Industrial Reboot - Open Source Ecology GVCS & CD3WD Core
COLOR 0C
cls
echo ==============================================================================
echo       AEGIS CIVILIZATIONAL REBOOT - STEP 3: INDUSTRIAL FABRICATION & CD3WD
echo ==============================================================================
echo.
echo  Archives Included (~26.4 GB Total):
echo    1. Open Source Ecology: Global Village Construction Set (GVCS 50 Machines)
echo       - LifeTrac Tractor, Liberator CEB Earth Press, Hydraulic PowerCube,
echo         Sawmill, Well-Drilling Rig, CNC Torch Table, Ironworker, Induction Furnace
echo       - Includes 3D CAD models, fabrication blueprints, BOMs & wiring schematics
echo.
echo    2. CD3WD 2012 Foundation Collection (6 Core DVDs / 25.9 GB ISO Images):
echo       - Disc 1: Agriculture, Forestry & Fisheries
echo       - Disc 2: Applied Construction, Building & Woodworking
echo       - Disc 3: Metalworking, Blacksmithing, Foundry & Machine Tools
echo       - Disc 4: Water Supply, Sanitation, Boreholes & Irrigation
echo       - Disc 5: Renewable Energy, Gasifiers, Wind & Micro-Hydro
echo       - Disc 6: Health, Veterinary Medicine & Food Processing
echo.
echo  Engine: aria2c 8x Segmented Streams (Resumable)
echo  Storage Target: D:\archives\library\industrial_reboot\
echo ==============================================================================
echo.

python "D:\download_industrial_reboot.py" --component=all

echo.
echo ==============================================================================
echo Execution complete.
echo ==============================================================================
pause
