@echo off
rem Rode uma vez so: deixa o Auto RDO ligar o bot pelo botao da aba safetyApp.
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
    echo O bot ainda nao foi instalado neste PC. Rode o instalar.bat primeiro.
    pause
    exit /b 1
)
.venv\Scripts\python.exe -m agente.instalar
pause
