@echo off
setlocal
title Carcara - Coletor de Homologacao
pushd "%~dp0" || (
  echo Nao foi possivel abrir a pasta do projeto.
  pause
  exit /b 1
)
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\iniciar-carcara.ps1"
set "RESULTADO=%ERRORLEVEL%"
popd
if not "%RESULTADO%"=="0" echo O coletor foi encerrado com erro. Confira a mensagem acima.
pause
exit /b %RESULTADO%
