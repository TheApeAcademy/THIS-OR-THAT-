#!/usr/bin/env bash
# Rebuilds a throwaway database from scratch: Supabase stub + every migration
# in order, stopping at the first error. Usage: supabase/tests/run_migrations.sh [dbname]
set -euo pipefail
DB=${1:-tot_test}
DIR="$(cd "$(dirname "$0")/.." && pwd)"
PSQL="psql -X -q -v ON_ERROR_STOP=1"
# Each migration runs in one transaction, as `supabase db push` does.
MIG="$PSQL --single-transaction"
dropdb --if-exists --force "$DB" >/dev/null 2>&1 || true
createdb "$DB"
$PSQL -d "$DB" -f "$DIR/tests/supabase_stub.sql" >/dev/null
for f in "$DIR"/migrations/*.sql; do
  if ! $MIG -d "$DB" -f "$f" >/dev/null 2>/tmp/mig_err; then
    echo "FAILED: $(basename "$f")"; cat /tmp/mig_err; exit 1
  fi
done
echo "OK: $(ls "$DIR"/migrations/*.sql | wc -l) migrations applied to $DB"
