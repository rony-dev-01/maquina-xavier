@echo off
cd /d %~dp0
if not exist saida mkdir saida
echo Gerando video de ESTUDO (nao postar)...
call npx remotion render src/index.ts EstudoV8 saida/estudo-v8.mp4 --gl=angle
echo Pronto: saida\estudo-v8.mp4
pause
