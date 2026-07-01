#!/bin/bash
# setup.command — Double-click to run first-time Founder CRM setup.

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
exec "$SCRIPT_DIR/scripts/setup.sh"
