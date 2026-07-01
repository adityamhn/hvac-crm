#!/bin/bash
# stop-crm.command — Stops the Founder CRM server.
#
# Double-click this in Finder to gracefully stop the CRM.

echo "Stopping Founder CRM..."

# Find and kill the uvicorn process on port 8765.
PID=$(lsof -ti:8765)

if [ -z "$PID" ]; then
  echo "CRM server is not running."
else
  kill "$PID"
  echo "CRM server stopped (PID $PID)."
fi
