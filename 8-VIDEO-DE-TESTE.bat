@echo off
cd /d %~dp0
echo Gerando o video de teste (inventor, produto 3)...
python motor\preparar.py --video 3
if errorlevel 1 (echo Deu erro. Me manda a foto desta tela. & pause & exit /b 1)
echo Video de teste pronto na pasta saida. Assiste e me fala o que achou.
pause
