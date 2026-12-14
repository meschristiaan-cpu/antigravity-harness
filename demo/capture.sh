#!/usr/bin/env bash
# Regenerates demo/screenshots/*.png and demo/demo.webm from a freshly seeded throwaway database.
set -euo pipefail
cd "$(dirname "$0")/.."

export DB_CONNECTION=sqlite
export DB_DATABASE="${TMPDIR:-/tmp}/cleaning-roster-demo.sqlite"
export APP_ENV=local
export SESSION_DRIVER=file
PORT="${PORT:-8099}"

rm -f "$DB_DATABASE" && touch "$DB_DATABASE"
php artisan migrate:fresh --seed --force --no-interaction
npm run build >/dev/null

php artisan serve --host=127.0.0.1 --port="$PORT" >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
for _ in $(seq 1 30); do curl -sf "http://127.0.0.1:$PORT/admin/login" >/dev/null && break; sleep 1; done

BASE_URL="http://127.0.0.1:$PORT" node demo/capture.mjs
