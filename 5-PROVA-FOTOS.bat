@echo off
cd /d %~dp0
if not exist fotos mkdir fotos
echo Gerando fotos da PROVA (personagem original do template Dumont, cenario fundo)...
call npx remotion still src/index.ts ProvaDumont fotos/prova-1.png --frame=30 --scale=0.5 --gl=angle
call npx remotion still src/index.ts ProvaDumont fotos/prova-2.png --frame=90 --scale=0.5 --gl=angle
call npx remotion still src/index.ts ProvaDumont fotos/prova-3.png --frame=150 --scale=0.5 --gl=angle
echo Pronto: fotos\prova-1.png, prova-2.png e prova-3.png. Me manda as tres.
pause
