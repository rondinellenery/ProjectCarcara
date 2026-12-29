@echo off
setlocal
cd /d "%~dp0"
node --disable-warning=ExperimentalWarning examinar.mjs
if errorlevel 1 echo Verifique se voce esta usando o Node 24 ou 26 e se extraiu a pasta inteira.
pause
