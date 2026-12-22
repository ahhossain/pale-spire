#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

echo "Pulling latest Pale Spire from GitHub (main)..."
git pull --ff-only origin main || echo "Warning: git pull skipped (offline or local edits); launching local build."

if [[ "$1" == "--serve" ]]; then
  PORT="${2:-8080}"
  echo "Serving modular dev build at http://localhost:${PORT}"
  (sleep 1 && (open "http://localhost:${PORT}" 2>/dev/null || xdg-open "http://localhost:${PORT}" 2>/dev/null || true)) &
  python3 -m http.server "${PORT}"
  exit 0
fi

TARGET="$(pwd)/pale_spire_standalone.html"
echo "Launching Pale Spire in your browser..."
if command -v open >/dev/null 2>&1; then
  open "${TARGET}"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "${TARGET}"
else
  echo "Open this file in your browser: ${TARGET}"
fi
