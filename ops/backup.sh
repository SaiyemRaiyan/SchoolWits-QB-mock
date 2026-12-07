#!/usr/bin/env bash
# Nightly backup of the question bank: the database and the figure files.
#
#   ~/backups/db/schoolwits-YYYY-MM-DD.dump   pg_dump, custom format (pg_restore reads it)
#   ~/backups/files/YYYY-MM-DD/                the figure folder as it was that night
#
# Each night's files folder is a full copy to look at or restore, but a file
# that did not change is a hard link to the night before, so a night costs only
# what changed. The newest KEEP (14) of each are kept.
#
# Run by cron as mosabbir_dev (crontab -l):
#   17 3 * * * $HOME/apps/schoolwits/ops/backup.sh >> $HOME/backups/backup.log 2>&1
#
# Restore (see docs/migration-plan.md, phase 8):
#   pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" ~/backups/db/schoolwits-<date>.dump
#   rsync -a --delete ~/backups/files/<date>/ /var/lib/schoolwits/files/
#
# These copies sit on the same disk as the data, so they undo mistakes, not a
# lost server.
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/apps/schoolwits}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups}"
KEEP="${KEEP:-14}"
ENV_FILE="$APP_DIR/apps/api/.env"
[ -f "$ENV_FILE" ] || ENV_FILE="$APP_DIR/api/.env"   # before the monorepo move

env_value() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- || true; }

DATABASE_URL="$(env_value DATABASE_URL)"
FILES_DIR="$(env_value FILES_DIR)"
FILES_DIR="${FILES_DIR:-/var/lib/schoolwits/files}"
[ -n "$DATABASE_URL" ] || { echo "backup: no DATABASE_URL in $ENV_FILE" >&2; exit 1; }
[ -d "$FILES_DIR" ] || { echo "backup: $FILES_DIR is missing" >&2; exit 1; }

# The connection goes through PG* variables, not the command line, so the
# password never shows in the process list.
eval "$(python3 - "$DATABASE_URL" <<'PY'
import shlex, sys
from urllib.parse import unquote, urlsplit
u = urlsplit(sys.argv[1])
for k, v in (("PGHOST", u.hostname or "localhost"), ("PGPORT", str(u.port or 5432)),
             ("PGUSER", unquote(u.username or "")), ("PGPASSWORD", unquote(u.password or "")),
             ("PGDATABASE", u.path.lstrip("/"))):
    print(f"export {k}={shlex.quote(v)}")
PY
)"

umask 077
stamp="$(date +%F)"
mkdir -p "$BACKUP_DIR/db" "$BACKUP_DIR/files"

# Database. Written beside, checked readable, then put in place, so a failed
# night never leaves a broken file under a good name.
dump="$BACKUP_DIR/db/schoolwits-$stamp.dump"
pg_dump --format=custom --no-owner --file="$dump.part"
pg_restore --list "$dump.part" > /dev/null
mv -f "$dump.part" "$dump"

# Files. Hard-linked against the newest earlier night.
latest="$(find "$BACKUP_DIR/files" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??' ! -name "$stamp" | sort | tail -1)"
rm -rf "$BACKUP_DIR/files/.$stamp.part"
rsync -a --delete ${latest:+--link-dest="$latest"} "$FILES_DIR/" "$BACKUP_DIR/files/.$stamp.part/"
rm -rf "$BACKUP_DIR/files/$stamp"
mv "$BACKUP_DIR/files/.$stamp.part" "$BACKUP_DIR/files/$stamp"

# Keep the newest $KEEP of each.
find "$BACKUP_DIR/db" -maxdepth 1 -name 'schoolwits-????-??-??.dump' | sort | head -n -"$KEEP" | xargs -r rm -f --
find "$BACKUP_DIR/files" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??' | sort | head -n -"$KEEP" | xargs -r rm -rf --

echo "$(date -Is) backup ok: $(du -h "$dump" | cut -f1) database, $(find "$BACKUP_DIR/files/$stamp" -type f | wc -l) files; $(du -sh "$BACKUP_DIR" | cut -f1) kept in all"
