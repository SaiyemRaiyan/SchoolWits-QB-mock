#!/usr/bin/env bash
# Deploy the API on the server: newest main -> install -> build -> reload -> check.
# Run by GitHub Actions over SSH, or by hand: ~/apps/schoolwits/api/deploy.sh
# The server never holds its own code changes, so it is reset to origin/main.
set -euo pipefail

API_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$API_DIR/.."

echo "==> fetching main"
git fetch --quiet origin main
git reset --quiet --hard origin/main
echo "    at $(git log --oneline -1)"

cd "$API_DIR"
echo "==> installing"
npm ci --no-audit --no-fund --loglevel=error
echo "==> building"
npm run --silent build

echo "==> migrating"
npm run --silent migrate

echo "==> reloading"
pm2 startOrReload ecosystem.config.cjs --update-env >/dev/null
pm2 save --force >/dev/null

echo "==> checking"
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fs -m 3 http://127.0.0.1:3000/api/health >/dev/null; then
    echo "    healthy: $(curl -s -m 3 http://127.0.0.1:3000/api/health/db)"
    exit 0
  fi
  sleep 1
done
echo "API did not come up. Recent logs:" >&2
pm2 logs schoolwits-api --lines 30 --nostream >&2
exit 1
