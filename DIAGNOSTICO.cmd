@echo off
cd /d "%~dp0"
node tools/diagnose.mjs
node tools/probe.mjs
pause
