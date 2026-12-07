#!/usr/bin/env bash
# The server's one deploy entry point. GitHub Actions runs it over SSH (the
# deploy key can run nothing else), or run it by hand:
#
#   ~/apps/schoolwits/ops/deploy.sh                    the API: newest main ->
#                                                      install -> build -> migrate -> reload -> check
#   ssh ... "site <commit>" < site.tgz                 the site: unpack the built
#                                                      site (next build's out/) as a new release
#
# Over SSH the job comes in SSH_ORIGINAL_COMMAND. The server never holds its
# own code changes, so it is reset to origin/main first either way.
#
# Everything is inside main(), and the script starts itself again after the
# pull: bash reads a script as it runs, so a pull that changes this file would
# otherwise run a mix of the old and the new version.
set -euo pipefail

SITE_ROOT="${SITE_ROOT:-/var/www/schoolwits}"
SITE_KEEP=5

# Where the API lives in the repo. Everything else is found from this file's
# own place, ops/, so the deploy key's path never has to change again.
API_SUBDIR="api"

main() {
  local repo_dir
  repo_dir="$(cd "$(dirname "$0")/.." && pwd)"

  # One deploy at a time: an API push and a site push can arrive together.
  exec 9>"${TMPDIR:-/tmp}/schoolwits-deploy.lock"
  flock 9

  if [ -z "${DEPLOY_PULLED:-}" ]; then
    cd "$repo_dir"
    echo "==> fetching main"
    git fetch --quiet origin main
    git reset --quiet --hard origin/main
    echo "    at $(git log --oneline -1)"
    # The lock is released here and taken again by the new copy.
    DEPLOY_PULLED=1 exec "$repo_dir/ops/deploy.sh" "$@"
  fi

  local job="${SSH_ORIGINAL_COMMAND:-$*}"
  case "$job" in
    "") deploy_api "$repo_dir/$API_SUBDIR" ;;
    site\ *) deploy_site "${job#site }" ;;
    *) echo "Unknown deploy job: $job" >&2; return 2 ;;
  esac
}

deploy_api() {
  cd "$1"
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
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    if curl -fs -m 3 http://127.0.0.1:3000/api/health >/dev/null; then
      echo "    healthy: $(curl -s -m 3 http://127.0.0.1:3000/api/health/db)"
      return 0
    fi
    sleep 1
  done
  echo "API did not come up. Recent logs:" >&2
  pm2 logs schoolwits-api --lines 30 --nostream >&2
  return 1
}

# Reads a .tgz of the built site on stdin. Each release gets its own folder and
# `current` is switched to it in one step, so a visitor never sees half a site.
# The last SITE_KEEP releases stay, to go back by pointing `current` at one.
deploy_site() {
  local commit="$1"
  if ! [[ "$commit" =~ ^[0-9a-f]{7,40}$ ]]; then
    echo "The site job needs a commit id, got: $commit" >&2
    return 2
  fi
  local release="$SITE_ROOT/releases/$commit"

  echo "==> unpacking the site ($commit)"
  rm -rf "$release.part"
  mkdir -p "$release.part"
  tar -xzf - -C "$release.part" --no-same-owner --no-same-permissions --no-overwrite-dir
  if [ ! -f "$release.part/index.html" ]; then
    rm -rf "$release.part"
    echo "The upload has no index.html; nothing changed." >&2
    return 1
  fi
  chmod -R u=rwX,go=rX "$release.part"
  rm -rf "$release"
  mv "$release.part" "$release"

  echo "==> switching"
  ln -sfn "releases/$commit" "$SITE_ROOT/current.next"
  mv -T "$SITE_ROOT/current.next" "$SITE_ROOT/current"

  # Oldest first out; never the one now live.
  ls -1dt "$SITE_ROOT"/releases/*/ | tail -n +"$((SITE_KEEP + 1))" | while read -r old; do
    [ "$(readlink -f "$old")" = "$(readlink -f "$SITE_ROOT/current")" ] || rm -rf "$old"
  done

  echo "==> checking"
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' -m 5 --resolve schoolwits.com:443:127.0.0.1 https://schoolwits.com/ || true)"
  echo "    https://schoolwits.com/ answers $code on this server"
  [ "$code" = 200 ]
}

main "$@"
exit $?
