#!/usr/bin/env bash
# Rebuild a throwaway local DB, apply migrations + seed, then run RLS tests.
# Usage: PGHOST=/tmp PGPORT=5544 bash supabase/tests/run_local.sh
set -euo pipefail
cd "$(dirname "$0")/.."
P="psql -U ${PGUSER:-postgres} -v ON_ERROR_STOP=1 -q -X"
$P -d postgres -c "drop database if exists stayiq_test" -c "create database stayiq_test" >/dev/null
for f in tests/local_stub.sql migrations/*.sql tests/local_users.sql seed.sql; do
  $P -d stayiq_test -f "$f" 2>&1 | grep -vE 'wal_level|HINT' || true
done
$P -d stayiq_test -f tests/rls_test.sql
