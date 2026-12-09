#!/usr/bin/env bash
# Runs every time the codespace starts (fresh or resumed): keeps it on the latest version
# with no manual steps. Never fails the start — worst case it keeps the current version.
cd "$(dirname "$0")/.." || exit 0
echo "[big-pivot] Checking for updates…"
if git diff --quiet && git diff --cached --quiet; then
  git pull --ff-only --quiet 2>/dev/null && echo "[big-pivot] Code is up to date." || echo "[big-pivot] Could not update; using the current version."
else
  echo "[big-pivot] Local edits found; skipping update."
fi
HASH="$(sha256sum package-lock.json | cut -d' ' -f1)"
if [ ! -d node_modules ] || [ "$(cat node_modules/.bp-lock-hash 2>/dev/null)" != "$HASH" ]; then
  echo "[big-pivot] Installing dependencies…"
  npm ci --no-audit --no-fund && echo "$HASH" > node_modules/.bp-lock-hash
fi
exit 0
