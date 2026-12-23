@echo off
cd /d %~dp0
if not exist fotos mkdir fotos
echo Gerando fotos do ESTUDO V8 (mecanica da referencia, historia nossa)...
for %%F in (45 165 255 315 375 450 510 570 660 765 795 900 1010 1095 1185 1300 1550 1755 1800 1860) do call npx remotion still src/index.ts EstudoV8 fotos/estudo-%%F.png --frame=%%F --scale=0.5 --gl=angle
echo Pronto: fotos\estudo-*.png (20 fotos, uma por plano). Me manda as fotos.
pause
