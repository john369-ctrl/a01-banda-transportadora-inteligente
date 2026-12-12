@echo off
cd /d "%~dp0"
echo Iniciando plataforma IoT A01 en http://127.0.0.1:8080
start "A01 Plataforma" cmd /k "npm start"
timeout /t 2 /nobreak >nul
start "A01 Simulador" cmd /k "npm run sim"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8080"
