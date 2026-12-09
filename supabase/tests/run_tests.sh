#!/usr/bin/env bash
# Builds a fresh database from every migration, then runs each *_test.sql
# against it as the real API roles. Needs a local Postgres (psql, createdb).
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
DB=${1:-tot_test}
"$DIR/run_migrations.sh" "$DB"
for t in "$DIR"/*_test.sql; do
  psql -X -q -t -v ON_ERROR_STOP=1 -d "$DB" -f "$t" | grep -vE "^ *[0-9a-f-]{36}$|^ *$" || exit 1
done
