@echo off
setlocal

set "SCRIPT_PATH=%~dp0INICIAR_SISTEMA.ps1"

if not exist "%SCRIPT_PATH%" (
    echo ERRO: arquivo nao encontrado:
    echo %SCRIPT_PATH%
    echo.
    pause
    exit /b 1
)

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_PATH%"
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
    echo.
    echo Falha ao iniciar o sistema. Verifique as mensagens acima.
    echo.
    pause
)

exit /b %EXIT_CODE%