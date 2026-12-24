#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-}"

if [[ "$MODE" != "dev" && "$MODE" != "prod" ]]; then
  echo "Usage: $0 <dev|prod>"
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/archai_backend"
FRONTEND_DIR="$ROOT_DIR/archai_frontend"
NGINX_DIR="$ROOT_DIR/nginx"
NETWORK_NAME="archai_network"
NGINX_CONTAINER_NAME="archai_nginx"

if ! docker network inspect "$NETWORK_NAME" >/dev/null 2>&1; then
  docker network create "$NETWORK_NAME"
fi

echo "Starting backend ($MODE)..."
(
  cd "$BACKEND_DIR"
  ./run.sh "$MODE"
)

echo "Starting frontend ($MODE)..."
(
  cd "$FRONTEND_DIR"
  ./run.sh "$MODE"
)

if [[ "$MODE" == "prod" ]]; then
  NGINX_RUNNING="$(docker inspect -f '{{.State.Running}}' "$NGINX_CONTAINER_NAME" 2>/dev/null || true)"
  if [[ "$NGINX_RUNNING" != "true" ]]; then
    echo "Starting nginx..."
    (
      cd "$NGINX_DIR"
      docker compose up -d
    )
  else
    echo "Nginx already running."
  fi
else
  echo "Skipping nginx for dev mode."
fi

echo "All services are ready."
