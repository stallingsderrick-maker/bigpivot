#!/usr/bin/env bash
# Production start. With DATA_DIR set (a Render persistent disk), the SQLite database lives on
# the disk so comments, approvals and settings survive restarts and redeploys.
set -e
if [ -n "${DATA_DIR:-}" ]; then
  mkdir -p "$DATA_DIR"
  if [ ! -L prisma/dev.db ]; then
    rm -f prisma/dev.db prisma/dev.db-journal
    ln -s "$DATA_DIR/dev.db" prisma/dev.db
  fi
  echo "[start] Using persistent database at $DATA_DIR/dev.db"
fi
npx tsx scripts/ensure-db.ts
exec npx next start
