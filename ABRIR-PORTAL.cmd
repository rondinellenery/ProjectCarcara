@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Instale Node 24 ou 26. & pause & exit /b 1)
if not exist node_modules\.bin\vite.cmd (
 call bun install
 if errorlevel 1 (pause & exit /b 1)
)
node node_modules\vite\bin\vite.js --host 127.0.0.1 --port 8080 --strictPort --open /meu-jogo
pause
