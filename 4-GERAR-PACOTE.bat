@echo off
cd /d %~dp0
python motor\pacote.py
if errorlevel 1 (echo Deu erro. Me manda a tela. & pause & exit /b 1)
pause
