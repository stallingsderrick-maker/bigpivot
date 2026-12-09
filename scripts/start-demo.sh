#!/usr/bin/env bash
# Production start. With DATA_DIR set (a Render persistent disk), the SQLite database lives on
# the disk so comments, approvals and settings survive restarts and redeploys.
set -e
# Self-heal: if the Render disk is mounted at /var/data but the variables weren't set, use it anyway.
if [ -z "${DATA_DIR:-}" ] && [ -d /var/data ] && [ -w /var/data ]; then
  export DATA_DIR=/var/data
  export KEEP_DATA="${KEEP_DATA:-true}"
  echo "[start] Found persistent disk at /var/data"
fi
if [ -n "${DATA_DIR:-}" ] && ! mkdir -p "$DATA_DIR" 2>/dev/null; then
  echo "[start] DATA_DIR $DATA_DIR not writable (no disk?) — using the built-in database"
  unset DATA_DIR
fi
if [ -n "${DATA_DIR:-}" ]; then
  export KEEP_DATA="${KEEP_DATA:-true}"
  if [ ! -L prisma/dev.db ]; then
    rm -f prisma/dev.db prisma/dev.db-journal
    ln -s "$DATA_DIR/dev.db" prisma/dev.db
  fi
  echo "[start] Using persistent database at $DATA_DIR/dev.db"
fi
npx tsx scripts/ensure-db.ts
exec npx next start
