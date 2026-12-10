@echo off
title Meo vs Cho 3D - Battle Royale
cd /d "%~dp0"
echo Dang khoi dong server tai http://127.0.0.1:8765 ...
start "" "http://127.0.0.1:8765"
node server.js
pause
