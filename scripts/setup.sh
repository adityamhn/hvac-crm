#!/bin/bash
# setup.sh — First-time setup for Founder CRM.
#
# Installs dependencies, builds the frontend, runs migrations, and seeds
# ~/CRM/data.db from data/seed.db (bundled snapshot of contacts + pipeline).
#
# Usage:
#   ./scripts/setup.sh          # from repo root
#   ./setup.command             # double-click in Finder

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$APP_ROOT"

SEED_DB="$APP_ROOT/data/seed.db"
USER_DB="$HOME/CRM/data.db"

echo "============================================"
echo " Founder CRM — Setup"
echo "============================================"

# --- 1. Data directories ---
mkdir -p "$HOME/CRM/uploads" "$HOME/CRM/exports" "$HOME/CRM/logs"
echo "[1/6] Data directory: ~/CRM/ ✓"

# --- 2. Seed database (only if user has no DB yet) ---
if [ ! -f "$USER_DB" ]; then
  if [ -f "$SEED_DB" ]; then
    cp "$SEED_DB" "$USER_DB"
    SEED_SIZE=$(du -h "$SEED_DB" | cut -f1)
    echo "[2/6] Installed seed database ($SEED_SIZE) → ~/CRM/data.db ✓"
  else
    echo "[2/6] No seed database found — migrations will create an empty DB ✓"
  fi
else
  echo "[2/6] ~/CRM/data.db already exists — keeping your data ✓"
fi

# --- 3. Python virtual environment ---
if [ ! -d "backend/.venv" ]; then
  echo "[3/6] Creating Python environment..."
  python3 -m venv backend/.venv
  backend/.venv/bin/pip install --upgrade pip --quiet
  backend/.venv/bin/pip install -r backend/requirements.txt --quiet
  echo "[3/6] Python environment ready ✓"
else
  echo "[3/6] Python environment exists ✓"
fi

# --- 4. Frontend ---
echo "[4/6] Installing frontend dependencies..."
cd frontend
npm install --quiet
npm run build --quiet
cd "$APP_ROOT"
echo "[4/6] Frontend built ✓"

# --- 5. Database migrations ---
echo "[5/6] Running database migrations..."
backend/.venv/bin/alembic -c backend/alembic.ini upgrade head
echo "[5/6] Database up to date ✓"

# --- 6. Summary ---
echo "[6/6] Setup complete ✓"
echo ""
if [ -f "$USER_DB" ]; then
  DB_SIZE=$(du -h "$USER_DB" | cut -f1)
  CONTACTS=$(backend/.venv/bin/python -c "
import sqlite3
c = sqlite3.connect('$USER_DB')
print(c.execute('SELECT COUNT(*) FROM contacts').fetchone()[0])
c.close()
" 2>/dev/null || echo "?")
  echo "  Database: ~/CRM/data.db ($DB_SIZE, $CONTACTS contacts)"
fi
echo "  Seed snapshot in repo: data/seed.db ($(du -h "$SEED_DB" 2>/dev/null | cut -f1 || echo 'n/a'))"
echo ""
echo "  Run: double-click start-crm.command"
echo "  Or:  open http://localhost:8765 (after starting)"
echo "============================================"
