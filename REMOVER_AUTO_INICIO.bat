@echo off
setlocal

powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$startup = [Environment]::GetFolderPath('Startup'); $shortcutPath = Join-Path $startup 'Espaco Azevedo.lnk'; if (Test-Path $shortcutPath) { Remove-Item $shortcutPath -Force }"

if errorlevel 1 (
    echo.
    echo Falha ao remover o inicio automatico.
    echo.
    pause
    exit /b 1
)

echo.
echo Inicio automatico removido.
echo.
pause