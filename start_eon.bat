@REM  @echo off
@REM  rem Double-click to start EON. No editor needed.
@REM  title EON
@REM  cd /d "%~dp0"
@REM  if not exist ".venv_new\Scripts\python.exe" (
@REM      echo Could not find .venv_new in this folder.
@REM      pause
@REM      exit /b 1
@REM  )
@REM  ".venv_new\Scripts\python.exe" main.py
@REM  pause


@echo off
rem Double-click to start EON. No editor needed.
rem
rem Ollama's server is started here first, because EON cannot answer
rem anything without it and the tray app does not reliably start it
rem on this machine. If a server is already running, this is skipped.
title EON
cd /d "%~dp0"

if not exist ".venv_new\Scripts\python.exe" (
    echo Could not find .venv_new in this folder.
    pause
    exit /b 1
)

rem --- 1. is Ollama already answering? ---
set OLLAMA_EXE=%LOCALAPPDATA%\Programs\Ollama\ollama.exe
curl -s -o nul --max-time 2 http://127.0.0.1:11434/api/tags
if not errorlevel 1 goto ollama_ready

rem --- 2. start it, minimised, in its own window ---
if not exist "%OLLAMA_EXE%" (
    echo Ollama is not installed. Get it from https://ollama.com/download
    pause
    exit /b 1
)
echo Starting Ollama...
start "Ollama" /min "%OLLAMA_EXE%" serve

rem --- 3. wait for it, up to about 30 seconds ---
set /a WAITED=0
:wait_for_ollama
curl -s -o nul --max-time 2 http://127.0.0.1:11434/api/tags
if not errorlevel 1 goto ollama_ready
set /a WAITED+=1
if %WAITED% GEQ 30 (
    echo Ollama did not start. Check the minimised Ollama window for errors.
    pause
    exit /b 1
)
timeout /t 1 /nobreak >nul
goto wait_for_ollama

:ollama_ready
echo Starting EON...
".venv_new\Scripts\python.exe" main.py
pause
