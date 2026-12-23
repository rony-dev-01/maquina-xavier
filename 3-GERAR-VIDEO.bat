@echo off
cd /d %~dp0
python motor\preparar.py --video
if errorlevel 1 (echo Deu erro. Me manda a tela. & pause & exit /b 1)
pause
