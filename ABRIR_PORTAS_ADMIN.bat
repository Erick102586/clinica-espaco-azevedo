@echo off
setlocal

set "BASE_DIR=%~dp0"

echo Liberando portas para acesso via celular/tablet na rede local...
echo.

netsh advfirewall firewall delete rule name="Espaco Azevedo - Frontend (8000)" >nul 2>&1
netsh advfirewall firewall delete rule name="Espaco Azevedo - Backend API (3001)" >nul 2>&1
netsh advfirewall firewall add rule name="Espaco Azevedo - Frontend (8000)" protocol=TCP dir=in localport=8000 action=allow
netsh advfirewall firewall add rule name="Espaco Azevedo - Backend API (3001)" protocol=TCP dir=in localport=3001 action=allow

echo.
echo Portas 8000 e 3001 liberadas com sucesso!
echo.
echo ATENCAO: este arquivo libera o firewall, mas nao inicia o sistema.
echo Para acessar http://localhost:8000 sem erro, o frontend e o backend precisam estar rodando.
echo.
if exist "%BASE_DIR%INICIAR_SISTEMA.bat" (
    choice /c SN /n /m "Deseja iniciar o sistema agora? [S/N]: "
    if errorlevel 2 goto skip_start
    call "%BASE_DIR%INICIAR_SISTEMA.bat"
)

:skip_start
echo.
echo Agora acesse o site pelo celular usando o endereco abaixo:
echo.
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4" ^| findstr /v "127.0.0.1"') do (
    set ip=%%a
    goto :found
)
:found
echo    http://%ip: =:%:8000
echo.
pause
