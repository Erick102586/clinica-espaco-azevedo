@echo off
setlocal

set "BASE_DIR=%~dp0"
set "VBS_FILE=%BASE_DIR%AUTO_START_SISTEMA.vbs"

if not exist "%VBS_FILE%" (
    echo ERRO: arquivo nao encontrado:
    echo %VBS_FILE%
    echo.
    pause
    exit /b 1
)

powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$startup = [Environment]::GetFolderPath('Startup'); $shortcutPath = Join-Path $startup 'Espaco Azevedo.lnk'; $shell = New-Object -ComObject WScript.Shell; $shortcut = $shell.CreateShortcut($shortcutPath); $shortcut.TargetPath = '%VBS_FILE%'; $shortcut.WorkingDirectory = '%BASE_DIR%'; $shortcut.IconLocation = '%SystemRoot%\System32\SHELL32.dll,220'; $shortcut.Save()"

if errorlevel 1 (
    echo.
    echo Falha ao instalar o inicio automatico.
    echo.
    pause
    exit /b 1
)

echo.
echo Inicio automatico instalado com sucesso.
echo O sistema sera iniciado junto com o Windows.
echo.
pause