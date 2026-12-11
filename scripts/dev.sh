#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$ROOT_DIR"

if [ ! -d "Sat Escolar Angular/node_modules" ]; then
  echo "Instalando dependencias del frontend Angular..."
  npm --prefix "Sat Escolar Angular" install
fi

echo "Compilando frontend Angular..."
npm --prefix "Sat Escolar Angular" run build

echo "Levantando SAT Escolar (servicio único)..."
echo "App + API: http://127.0.0.1:3100"
echo ""

cleanup() {
  echo ""
  echo "Deteniendo servidor..."
  kill "$BACKEND_PID" 2>/dev/null || true
}

trap cleanup EXIT INT TERM

npm --prefix "Sat Escolar Backend" start &
BACKEND_PID=$!

wait