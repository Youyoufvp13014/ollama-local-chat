@echo off
setlocal
cd /d "%~dp0"
title Local AI - Ollama

where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Python n'est pas installe.
  echo.
  echo   1^) Va sur https://www.python.org/downloads/ et installe Python
  echo      ^(coche bien "Add Python to PATH" pendant l'installation^)
  echo   2^) Relance ensuite ce fichier.
  echo.
  pause
  exit /b 1
)

echo.
echo   Ouverture de l'interface : http://localhost:3000
echo   Garde cette fenetre ouverte pendant que tu utilises l'IA.
echo   Pour arreter : ferme cette fenetre ^(ou Ctrl+C^).
echo.

start "" "http://localhost:3000"
python -m http.server 3000 --bind 127.0.0.1
pause
