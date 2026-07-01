#!/bin/bash
# start-crm.command — One-click launcher for Founder CRM.
#
# Double-click this file in Finder to start (or re-open) the CRM.
# Behaviour:
#   1. Create ~/CRM/ data directories if they don't exist.
#   2. On first run: create Python venv and install dependencies.
#   3. On first run: install Node dependencies and build the React frontend.
#   4. Run Alembic database migrations (safe to run every time — idempotent).
#   5. If server already running on port 8765, just open the browser.
#   6. Otherwise: start the FastAPI server in the background, then open browser.

set -e

# Resolve the directory this script lives in (the app root), regardless of
# where macOS runs it from when double-clicked.
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo "============================================"
echo " Founder CRM"
echo "============================================"

# --- 1. Ensure ~/CRM data directories exist + seed DB on first run ---
mkdir -p ~/CRM/uploads ~/CRM/exports ~/CRM/logs
if [ ! -f ~/CRM/data.db ] && [ -f "$SCRIPT_DIR/data/seed.db" ]; then
  cp "$SCRIPT_DIR/data/seed.db" ~/CRM/data.db
  echo "[1/5] Installed seed database → ~/CRM/data.db ✓"
else
  echo "[1/5] Data directory: ~/CRM/ ✓"
fi

# --- 2. Python virtual environment ---
if [ ! -d "backend/.venv" ]; then
  echo "[2/5] First-time setup: creating Python environment..."
  python3 -m venv backend/.venv
  backend/.venv/bin/pip install --upgrade pip --quiet
  backend/.venv/bin/pip install -r backend/requirements.txt --quiet
  echo "[2/5] Python environment ready ✓"
else
  echo "[2/5] Python environment exists ✓"
fi

# --- 3. Frontend build ---
if [ ! -d "frontend/dist" ]; then
  echo "[3/5] First-time setup: building frontend..."
  cd frontend
  npm install --quiet
  npm run build --quiet
  cd "$SCRIPT_DIR"
  echo "[3/5] Frontend built ✓"
else
  echo "[3/5] Frontend build exists ✓"
fi

# --- 4. Run database migrations ---
echo "[4/5] Running database migrations..."
backend/.venv/bin/alembic -c backend/alembic.ini upgrade head
echo "[4/5] Database up to date ✓"

# --- 5. Check if server already running ---
if lsof -i:8765 >/dev/null 2>&1; then
  echo "[5/5] Server already running. Opening browser..."
  open http://localhost:8765
  echo ""
  echo "CRM is open at http://localhost:8765"
  exit 0
fi

# --- 6. Start server and open browser ---
echo "[5/5] Starting CRM server..."

# Run uvicorn from the app root so that `backend.main:app` resolves correctly.
# --app-dir backend adds backend/ to Python's sys.path so that bare imports
# like `from routers.contacts import ...` resolve correctly.
nohup backend/.venv/bin/uvicorn main:app \
  --app-dir backend \
  --host 127.0.0.1 \
  --port 8765 \
  > ~/CRM/logs/server.log 2>&1 &

SERVER_PID=$!
echo "Server PID: $SERVER_PID"

# Wait up to 10 seconds for the server to be ready.
echo "Waiting for server to start..."
for i in $(seq 1 10); do
  if curl -s http://localhost:8765/api/health >/dev/null 2>&1; then
    echo "Server ready ✓"
    break
  fi
  sleep 1
done

open http://localhost:8765

echo ""
echo "============================================"
echo " CRM is running at http://localhost:8765"
echo " Logs: ~/CRM/logs/server.log"
echo " To stop: double-click stop-crm.command"
echo "============================================"
