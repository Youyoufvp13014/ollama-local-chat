#!/bin/sh
# Lanceur macOS / Linux — Local AI (Ollama)
cd "$(dirname "$0")" || exit 1

if ! command -v python3 >/dev/null 2>&1; then
  echo ""
  echo "  Python 3 n'est pas installé."
  echo "  macOS : installe-le avec  brew install python3"
  echo "  Ubuntu/Debian : sudo apt install python3"
  echo ""
  exit 1
fi

echo ""
echo "  Interface : http://localhost:3000"
  echo "  Garde ce terminal ouvert. Ctrl+C pour arrêter."
echo ""

(
  sleep 1
  if command -v open >/dev/null 2>&1; then open "http://localhost:3000"
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "http://localhost:3000"
  fi
) &

exec python3 -m http.server 3000 --bind 127.0.0.1
