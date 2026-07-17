"""
main.py — FastAPI application entry point for the Founder CRM.

Role in architecture:
    Creates the FastAPI app, registers all routers, serves the React frontend
    as static files, and runs startup tasks (migrations check, seeding).

    Single server, single port (8765): both the API (/api/*) and the React
    SPA are served here. No CORS juggling in production.

    During development, Vite runs on its own port and proxies /api/* here.

What calls this:
    - uvicorn (launched by start-crm.command): `uvicorn backend.main:app`

What this calls:
    - routers.contacts, routers.pipeline (API routes)
    - seed.seed_initial_data (on startup)
    - FastAPI StaticFiles (serves frontend/dist)
"""

import logging
import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path

# Vercel's Python runtime imports this file via importlib from an absolute
# path (not `uvicorn --app-dir backend` like locally), so backend/ is never
# added to sys.path automatically. Without this, every bare `import database`,
# `import routers.contacts`, etc. below raises ModuleNotFoundError on Vercel.
sys.path.insert(0, str(Path(__file__).resolve().parent))

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from database import CRM_DATA_DIR  # noqa: E402 — Vercel-aware data dir (~/CRM locally, /tmp/crm on Vercel)

# ---------------------------------------------------------------------------
# Logging setup — logs to stdout, and to a file when not on Vercel's read-only fs
# ---------------------------------------------------------------------------

_log_handlers: list[logging.Handler] = [logging.StreamHandler(sys.stdout)]
if not os.environ.get("VERCEL"):
    LOG_DIR = CRM_DATA_DIR / "logs"
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    _log_handlers.append(logging.FileHandler(LOG_DIR / "server.log"))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=_log_handlers,
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Import routers and services
# ---------------------------------------------------------------------------

from routers.activities import router as activities_router  # noqa: E402
from routers.contacts import router as contacts_router  # noqa: E402
from routers.directions import router as directions_router  # noqa: E402
from routers.import_export import router as import_export_router  # noqa: E402
from routers.linkedin import router as linkedin_router  # noqa: E402
from routers.notes import router as notes_router  # noqa: E402
from routers.pipeline import router as pipeline_router  # noqa: E402
from routers.templates import router as templates_router  # noqa: E402
from seed import seed_initial_data  # noqa: E402

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

# Resolve the frontend dist directory relative to this file.
# Works regardless of where uvicorn is launched from.
APP_DIR = Path(__file__).parent
FRONTEND_DIST = APP_DIR.parent / "frontend" / "dist"

# ---------------------------------------------------------------------------
# Application lifespan — startup + shutdown
# ---------------------------------------------------------------------------


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Run startup tasks before the server accepts requests.

    On startup:
        1. Ensure ~/CRM/ directories exist.
        2. Seed pipeline stages + templates if database is fresh.

    Yields control to the running application, then handles shutdown.
    """
    logger.info("Founder CRM starting up...")

    # Ensure data directories exist (launcher also does this, but belt-and-suspenders).
    # Uses CRM_DATA_DIR (Vercel-aware) — Path.home()/"CRM" is read-only on Vercel.
    for subdir in ["uploads", "exports", "logs"]:
        (CRM_DATA_DIR / subdir).mkdir(parents=True, exist_ok=True)

    # Seed initial data (idempotent — safe to run every startup).
    try:
        seed_initial_data()
    except Exception as exc:
        logger.error("Startup seeding error (non-fatal): %s", exc)

    logger.info("Founder CRM ready at http://localhost:8765")
    yield
    logger.info("Founder CRM shutting down.")


# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------

app = FastAPI(
    title="Founder CRM",
    description="Local-first CRM for early-stage founders doing B2B outreach.",
    version="0.1.0",
    lifespan=lifespan,
    # Only expose docs in development. In production the React app is the UI.
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

# CORS — allow the Vite dev server (port 5173) to call the API during development.
# In production, React is served from the same origin so no CORS is needed,
# but this doesn't hurt.
app.add_middleware(
    CORSMiddleware,
    # Allow all origins — safe because the server only binds to 127.0.0.1 (not exposed to network).
    # This is required so the Chrome extension (running in the LinkedIn page context) can reach the API.
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# API routes — must be registered BEFORE static file mounts so /api/* takes
# precedence over the SPA catch-all.
# ---------------------------------------------------------------------------

# import_export must be registered before contacts so /api/contacts/import
# and /api/contacts/export are not matched as /{contact_id}.
app.include_router(import_export_router, prefix="/api")
# directions must be before contacts so /contacts/{id}/directions/* isn't swallowed by /{contact_id}
app.include_router(directions_router, prefix="/api")
app.include_router(contacts_router, prefix="/api")
app.include_router(pipeline_router, prefix="/api")
app.include_router(activities_router, prefix="/api")
app.include_router(notes_router, prefix="/api")
app.include_router(templates_router, prefix="/api")
app.include_router(linkedin_router, prefix="/api")


@app.get("/api/health", tags=["meta"])
def health_check():
    """Health check endpoint. Returns 200 if the server is running.

    Used by the launcher script (via curl) to confirm startup before opening browser.
    """
    return {"status": "ok", "version": "0.1.0"}


@app.get("/api/config/status", tags=["meta"])
def config_status():
    """Return which optional features are enabled.

    Returns:
        JSON with 'gemini_configured' boolean so the frontend can show/hide
        AI feature buttons without exposing the actual API key.
    """
    from services.gemini_service import is_gemini_configured
    return {"gemini_configured": is_gemini_configured()}


# ---------------------------------------------------------------------------
# Global error handler — ensures all errors return structured JSON.
# ---------------------------------------------------------------------------


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Catch-all exception handler. Never silently swallows errors.

    Returns a structured JSON error so the frontend's global ErrorBoundary
    can display: what failed, what to try, and a 'Copy error' button.
    """
    logger.error("Unhandled exception on %s %s: %s", request.method, request.url, exc, exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "error": "internal_server_error",
            "message": str(exc),
            "path": str(request.url),
            "hint": "Check ~/CRM/logs/server.log for details.",
        },
    )


# ---------------------------------------------------------------------------
# Serve React SPA — MUST come after all API routes.
# ---------------------------------------------------------------------------

if FRONTEND_DIST.exists():
    # Serve hashed asset files (JS/CSS bundles) directly from the assets folder.
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        """Serve the React SPA for all non-API routes.

        For known static files (favicon, robots.txt, etc.) serve the file directly.
        For everything else (React Router paths), serve index.html and let React
        handle routing client-side.
        """
        file_path = FRONTEND_DIST / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(str(file_path))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
else:
    @app.get("/", include_in_schema=False)
    async def dev_mode_root():
        """Shown when frontend/dist doesn't exist (development mode or pre-build)."""
        return JSONResponse({
            "message": "Founder CRM API is running.",
            "hint": "Run 'cd frontend && npm run build' to build the frontend, or run 'npm run dev' for development mode.",
            "api_docs": "http://localhost:8765/api/docs",
        })
