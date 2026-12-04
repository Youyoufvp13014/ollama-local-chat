@echo off
setlocal
cd /d "%~dp0"
title Local AI - Ollama

if not exist "%~dp0serveur.ps1" (
  echo.
  echo   Le fichier serveur.ps1 est introuvable.
  echo   Les deux fichiers doivent rester dans le meme dossier.
  echo.
  pause
  exit /b 1
)

echo.
echo   Demarrage de l'interface locale...
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serveur.ps1"

if errorlevel 1 (
  echo.
  echo   Le lanceur s'est arrete. Le message ci-dessus indique pourquoi.
  echo.
  pause
)
