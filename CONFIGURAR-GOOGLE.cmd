@echo off
cd /d "%~dp0"
echo Retorno autorizado no Google Cloud:
echo http://127.0.0.1:8080/api/conta/google/retorno
echo Selecione o JSON de aplicativo da Web baixado do Google.
powershell.exe -NoProfile -STA -Command "Add-Type -AssemblyName System.Windows.Forms; $d=New-Object System.Windows.Forms.OpenFileDialog; $d.Filter='Credencial do Google (*.json)|*.json'; if($d.ShowDialog() -eq 'OK'){node tools/config.mjs $d.FileName}"
pause
