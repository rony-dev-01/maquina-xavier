@echo off
cd /d %~dp0
echo ============================================
echo  Maquina de Historinhas - instalacao
echo ============================================
where node >nul 2>nul
if errorlevel 1 (echo Falta o Node.js. Baixa gratis em https://nodejs.org e clica aqui de novo. & pause & exit /b 1)
where python >nul 2>nul
if errorlevel 1 (echo Falta o Python. Baixa gratis em https://www.python.org marcando "Add to PATH" e clica aqui de novo. & pause & exit /b 1)
echo Instalando as pecas do video (demora uns minutos na primeira vez)...
if exist package-lock.json (call npm ci) else (call npm install)
if errorlevel 1 (echo Deu erro na instalacao do video. Me manda a foto desta tela. & pause & exit /b 1)
echo Instalando as pecas da voz e do som (numpy, pillow, edge-tts)...
python -m pip install --upgrade numpy pillow edge-tts
if errorlevel 1 (echo Deu erro na instalacao da voz. Me manda a foto desta tela. & pause & exit /b 1)
echo.
echo Instalado! Agora clica em 8-VIDEO-DE-TESTE.bat para gerar o primeiro video,
echo ou em 2-TESTE-FOTOS.bat e digita o numero do produto.
pause
