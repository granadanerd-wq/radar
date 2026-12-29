@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Atualizando os dados da bolsa, aguarde alguns segundos...
node atualizar.mjs
if errorlevel 1 echo Nao consegui atualizar agora. Abrindo com os ultimos dados salvos. & timeout /t 4 >nul
start "" "site\index.html"
