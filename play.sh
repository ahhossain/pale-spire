#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "Pulling latest Pale Spire from main..."
git pull --ff-only origin main || true

if [ ! -d node_modules ]; then
  echo "Installing dependencies (first run)..."
  npm install
fi

echo "Starting Pale Spire 3D (Vite dev server)..."
npm run dev -- --open
