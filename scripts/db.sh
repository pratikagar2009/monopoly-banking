#!/usr/bin/env bash
# Brings the Postgres for Banker's Table up, down, or back to empty.
# Uses Docker when it's there, otherwise a locally installed Postgres.
set -euo pipefail

DB_NAME="${DB_NAME:-monopoly_banking}"
DB_USER="${DB_USER:-monopoly}"
DB_PASSWORD="${DB_PASSWORD:-monopoly}"
DB_PORT="${DB_PORT:-5432}"
export DB_PORT
ACTION="${1:-up}"

have() { command -v "$1" >/dev/null 2>&1; }

# Postgres.app ships its tools outside the PATH — pick them up if they're there.
for candidate in /Applications/Postgres.app/Contents/Versions/*/bin; do
  [ -d "$candidate" ] && PATH="$PATH:$candidate"
done
export PATH

docker_up() {
  docker compose up -d db
  printf 'Waiting for Postgres'
  for _ in $(seq 1 40); do
    if docker compose exec -T db pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null 2>&1; then
      echo " — ready on localhost:${DB_PORT}"
      return 0
    fi
    printf '.'
    sleep 1
  done
  echo
  echo "Postgres did not come up. Check: docker compose logs db" >&2
  exit 1
}

local_up() {
  if ! pg_isready -q 2>/dev/null; then
    echo "Postgres isn't running. Start it first, e.g.:" >&2
    echo "  brew services start postgresql@16" >&2
    exit 1
  fi
  if ! psql -d postgres -tAc "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'" | grep -q 1; then
    createuser "$DB_USER" 2>/dev/null || true
  fi
  psql -qd postgres -c "ALTER ROLE ${DB_USER} WITH LOGIN PASSWORD '${DB_PASSWORD}'" >/dev/null
  if ! psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
    createdb -O "$DB_USER" "$DB_NAME"
    echo "Created database ${DB_NAME}."
  fi
  echo "Postgres ready on localhost:${DB_PORT} (database ${DB_NAME}, user ${DB_USER})."
}

case "$ACTION" in
  up)
    if have docker && docker info >/dev/null 2>&1; then docker_up; else local_up; fi
    ;;
  down)
    if have docker && docker info >/dev/null 2>&1; then
      docker compose stop db
    else
      echo "Local Postgres left running — stop it with: brew services stop postgresql@16"
    fi
    ;;
  reset)
    if have docker && docker info >/dev/null 2>&1; then
      docker compose down -v
      docker_up
    else
      dropdb --if-exists "$DB_NAME"
      createdb -O "$DB_USER" "$DB_NAME"
      echo "Database ${DB_NAME} recreated — Flyway will rebuild the schema on next start."
    fi
    ;;
  *)
    echo "Usage: bash scripts/db.sh [up|down|reset]" >&2
    exit 1
    ;;
esac
