#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-}"

if [[ "$MODE" != "dev" && "$MODE" != "prod" ]]; then
  echo "Usage: $0 <dev|prod>"
  exit 1
fi

NETWORK_NAME="archai_network"
PROD_ENV_FILE=".env.prod"

if ! docker network inspect "$NETWORK_NAME" >/dev/null 2>&1; then
  docker network create "$NETWORK_NAME"
fi

if [[ "$MODE" == "dev" ]]; then
  COMPOSE_FILES=(-f docker-compose.yml -f docker-compose.dev.yml)
  IMAGE="archai-frontend:dev"
else
  COMPOSE_FILES=(-f docker-compose.yml)
  IMAGE="archai-frontend:latest"
fi

echo "Cleaning old containers..."
docker compose "${COMPOSE_FILES[@]}" down --remove-orphans || true

echo "Removing old image..."
docker rmi "$IMAGE" || true

if [[ "$MODE" == "dev" ]]; then
  echo "Starting DEV..."
  docker compose "${COMPOSE_FILES[@]}" up -d --build --force-recreate
else
  if [[ ! -f "$PROD_ENV_FILE" ]]; then
    echo "Missing $PROD_ENV_FILE"
    exit 1
  fi

  set -a
  # Load production env so public Next.js values are available during build.
  source "$PROD_ENV_FILE"
  set +a

  echo "🔨 Building PROD image..."
  docker build \
    --build-arg NEXT_PUBLIC_API_BASE_URL="${NEXT_PUBLIC_API_BASE_URL:-/api}" \
    -t "$IMAGE" .

  echo "Starting PROD..."
  docker compose --env-file "$PROD_ENV_FILE" "${COMPOSE_FILES[@]}" up -d --force-recreate
fi

echo "Done"
