#!/usr/bin/env bash
# Moved to ops/deploy.sh. This stays only until the server's authorized_keys
# points the deploy key at the new path; then it is deleted.
exec "$(cd "$(dirname "$0")/.." && pwd)/ops/deploy.sh" "$@"
