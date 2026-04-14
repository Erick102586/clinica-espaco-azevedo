@echo off
setlocal

:: Verifica se ja esta rodando como administrador
net session >nul 2>&1
if not errorlevel 1 goto :ja_admin

:: Solicita elevacao automatica, passando o mesmo arquivo
echo Solicitando permissao de administrador...
powershell -NoProfile -Command "Start-Process cmd.exe -ArgumentList '/c \"%~f0\"' -Verb RunAs -Wait"
exit /b 0

:ja_admin
set "BASE_DIR=%~dp0"
set "PS1=%BASE_DIR%REGISTRAR_AUTO_INICIO.ps1"

if not exist "%PS1%" (
    echo ERRO: arquivo nao encontrado:
    echo %PS1%
    echo.
    pause
    exit /b 1
)

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%PS1%"

if errorlevel 1 (
    echo.
    echo Falha ao registrar a tarefa. Verifique as mensagens acima.
)

echo.
pause
exit /b 0
