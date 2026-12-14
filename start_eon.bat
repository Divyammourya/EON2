@echo off
rem Double-click to start EON. No editor needed.
title EON
cd /d "%~dp0"
if not exist ".venv_new\Scripts\python.exe" (
    echo Could not find .venv_new in this folder.
    pause
    exit /b 1
)
".venv_new\Scripts\python.exe" main.py
pause
