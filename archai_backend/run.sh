#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-}"

if [[ "$MODE" != "dev" && "$MODE" != "prod" ]]; then
  echo "Usage: $0 <dev|prod>"
  exit 1
fi

NETWORK_NAME="archai_network"

if ! docker network inspect "$NETWORK_NAME" >/dev/null 2>&1; then
  docker network create "$NETWORK_NAME"
fi

if [[ "$MODE" == "dev" ]]; then
  COMPOSE_FILES=(-f docker-compose.yml -f docker-compose.dev.yml)
  IMAGE="archai-backend:dev"
else
  COMPOSE_FILES=(-f docker-compose.yml)
  IMAGE="archai-backend:latest"
fi

if [[ "$MODE" == "dev" ]]; then
  docker compose "${COMPOSE_FILES[@]}" down --remove-orphans || true
  docker rmi "$IMAGE" || true
  docker compose "${COMPOSE_FILES[@]}" up -d --build --force-recreate
else
  docker compose "${COMPOSE_FILES[@]}" down --remove-orphans || true
  docker rmi "$IMAGE" || true
  docker build -t "$IMAGE" .
  docker compose "${COMPOSE_FILES[@]}" up -d --force-recreate
fi
