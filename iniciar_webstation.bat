@echo off
cd /d "%~dp0"
start "A01 Broker" cmd /k npm start
timeout /t 2 /nobreak >nul
start "A01 Gemelo" cmd /k npm run sim
start "Rapid SCADA Server" "%~dp0vendor\scada-dist\run\ScadaServer\ScadaServerWkr.exe"
start "Rapid SCADA Communicator" "%~dp0vendor\scada-dist\run\ScadaComm\ScadaCommWkr.exe"
start "Rapid SCADA Webstation" "%~dp0vendor\scada-dist\run\ScadaWeb\ScadaWeb.exe"
timeout /t 6 /nobreak >nul
start http://localhost:5000
