@echo off
setlocal
cd /d "%~dp0"
echo Inclui somente os blocos de Chase Jacobs e Lucius Casey e metadados minimos.
echo Os blocos binarios podem conter dados privados do jogo. Nao publique o arquivo.
choice /C SN /N /M "Gerar a amostra local, sem enviar nada? [S/N] "
if errorlevel 2 exit /b
if not errorlevel 1 exit /b
node amostra.mjs
pause
