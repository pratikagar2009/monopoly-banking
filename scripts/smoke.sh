#!/usr/bin/env bash
# Builds the production image and checks it against a throwaway Postgres. Needs Docker.
#   CPUS=0.1 bash scripts/smoke.sh    # try it at the size of Render's free plan
set -euo pipefail
cd "$(dirname "$0")/.."

IMAGE=bankers-table-smoke
RUN="bankers-table-smoke-$$"
PORT="${SMOKE_PORT:-18080}"
BASE="http://localhost:$PORT"
SITE=https://bankers-table.example
cleanup() { docker rm -f "$RUN-app" "$RUN-db" >/dev/null 2>&1 || true; docker network rm "$RUN" >/dev/null 2>&1 || true; }
trap cleanup EXIT
fail() { echo "FAIL: $1"; docker logs "$RUN-app" 2>&1 | tail -40; exit 1; }
pass() { echo "ok: $1"; }

docker build -q -t "$IMAGE" . >/dev/null
docker network create "$RUN" >/dev/null
docker run -d --name "$RUN-db" --network "$RUN" -e POSTGRES_USER=app -e POSTGRES_PASSWORD=app -e POSTGRES_DB=app postgres:16-alpine >/dev/null
for _ in $(seq 1 30); do docker exec "$RUN-db" pg_isready -h localhost -U app >/dev/null 2>&1 && break; sleep 1; done

ENVS=(-e PORT=10000 -e "DB_URL=jdbc:postgresql://$RUN-db:5432/app" -e DB_USER=app -e DB_PASSWORD=app -e "RENDER_EXTERNAL_URL=$SITE")
start() {
  docker rm -f "$RUN-app" >/dev/null 2>&1 || true
  docker run -d --name "$RUN-app" --network "$RUN" --memory 512m --cpus "${CPUS:-1}" -p "$PORT:10000" "${ENVS[@]}" "$@" "$IMAGE" >/dev/null
  local t0=$SECONDS
  until curl -fsS "$BASE/api/health" >/dev/null 2>&1; do
    [ "$(docker inspect -f '{{.State.Running}}' "$RUN-app")" = true ] || fail "app stopped during startup"
    [ $((SECONDS - t0)) -lt 300 ] || fail "app did not start in 300s"
    sleep 1
  done
  pass "started in $((SECONDS - t0))s"
}
# Requests as they arrive through the host's HTTPS proxy.
via() { curl -s -H "Host: ${SITE#https://}" -H 'X-Forwarded-Proto: https' "$@"; }
SECRET="smoke-$(date +%s)-0123456789-0123456789"

if docker run --rm --network "$RUN" "${ENVS[@]}" "$IMAGE" >/dev/null 2>&1; then fail "started without JWT_SECRET"; fi
pass "refuses to start without JWT_SECRET"

start -e "JWT_SECRET=$SECRET"
for path in / /lobby /g/ABCD; do curl -fsS "$BASE$path" | grep -q 'id="root"' || fail "$path is not the web app"; done
pass "web app and its routes"
asset=$(curl -fsS "$BASE/" | grep -oE '/assets/[^"]+\.js' | head -1)
curl -fsS -o /dev/null "$BASE$asset" || fail "script $asset"
[ "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/nope")" = 404 ] || fail "unknown API path should be 404"
[ "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/assets/nope.js")" = 404 ] || fail "missing asset should be 404"
pass "assets and 404s"
login() { via -X POST -H "Origin: $1" -H 'Content-Type: application/json' -d '{"name":"Smoke"}' "$BASE/api/auth/dev"; }
login "$SITE" | grep -q 'switched off' || fail "dev sign-in should be off"
login https://evil.example | grep -q 'Invalid CORS' || fail "foreign origin should be refused"
pass "dev sign-in off, foreign origins refused"
ws() { via -m 3 -o /dev/null -w '%{http_code}' -H "Origin: $1" -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: c21va2Utc21va2Utc21vaw==' "$BASE/ws" || true; }
[ "$(ws "$SITE")" = 101 ] || fail "live updates should connect"
[ "$(ws https://evil.example)" = 403 ] || fail "live updates should refuse foreign origins"
pass "live updates connect"

# Dev sign-in on, only to exercise the database without a Google account.
start -e "JWT_SECRET=$SECRET" -e DEV_LOGIN_ENABLED=true
token=$(login "$SITE" | sed -E 's/.*"token":"([^"]+)".*/\1/')
via -f -X POST -H "Authorization: Bearer $token" -H 'Content-Type: application/json' -d '{"name":"Smoke table"}' "$BASE/api/games" | grep -q '"code"' || fail "could not start a table"
via -f -H "Authorization: Bearer $token" "$BASE/api/games" | grep -q 'Smoke table' || fail "table was not saved"
pass "table created and read back"
python3 scripts/abuse_check.py "$BASE" || fail "abuse check"
echo "memory: $(docker stats --no-stream --format '{{.MemUsage}}' "$RUN-app")"
echo "All smoke checks passed."
