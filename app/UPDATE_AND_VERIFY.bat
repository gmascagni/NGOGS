@echo off
title AEGIS Update ^& Verify Drive
set "TARGET_ROOT=D:\"
if not exist "D:\archives" set "TARGET_ROOT=%~dp0"
python -B "%~dp0scripts\update_and_verify.py" --root "%TARGET_ROOT%" %*
pause
