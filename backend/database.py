"""
database.py — SQLAlchemy engine, session, and Base for the Founder CRM.

Role in architecture:
    Central database configuration. Every model imports Base from here.
    Every API endpoint depends on get_db() to receive a session.

What calls this:
    - models/ (import Base)
    - routers/ (use get_db dependency)
    - seed.py (uses SessionLocal directly)
    - alembic/env.py (imports DATABASE_URL and Base)

What this calls:
    - SQLAlchemy (engine, session factory, declarative base)
    - pathlib (to build the ~/CRM/data.db path portably)
"""

import os
import shutil
from pathlib import Path
from typing import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker, Session

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

def _crm_data_dir() -> Path:
    """Local: ~/CRM/. Vercel: /tmp/crm (ephemeral — see README)."""
    if os.environ.get("VERCEL"):
        return Path("/tmp/crm")
    return Path.home() / "CRM"


# User data lives outside the app folder locally so updates never touch it.
CRM_DATA_DIR = _crm_data_dir()
CRM_DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = CRM_DATA_DIR / "data.db"


def _bootstrap_vercel_db() -> None:
    """On Vercel, copy bundled seed.db on first boot (filesystem is ephemeral)."""
    if not os.environ.get("VERCEL") or DB_PATH.exists():
        return
    seed = Path(__file__).resolve().parent.parent / "data" / "seed.db"
    if seed.is_file():
        shutil.copy2(seed, DB_PATH)


_bootstrap_vercel_db()

# SQLite connection URL — absolute path so alembic and the app agree on location.
DATABASE_URL = f"sqlite:///{DB_PATH}"

# ---------------------------------------------------------------------------
# Engine
# ---------------------------------------------------------------------------

engine = create_engine(
    DATABASE_URL,
    # connect_args required for SQLite to work in a multi-threaded FastAPI context.
    # FastAPI uses a thread pool for sync endpoints; without this, SQLite raises
    # "SQLite objects created in a thread can only be used in that same thread."
    connect_args={"check_same_thread": False},
    echo=False,  # Set True to log all SQL for debugging.
)


@event.listens_for(engine, "connect")
def _set_sqlite_pragmas(dbapi_conn, connection_record):
    """Enable foreign key enforcement and WAL mode on every new connection.

    SQLite disables foreign keys by default for backwards compatibility.
    WAL (Write-Ahead Logging) improves concurrent read performance.
    """
    cursor = dbapi_conn.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.close()


# ---------------------------------------------------------------------------
# Session factory
# ---------------------------------------------------------------------------

SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
)

# ---------------------------------------------------------------------------
# Declarative base — all ORM models inherit from this.
# ---------------------------------------------------------------------------

Base = declarative_base()

# ---------------------------------------------------------------------------
# FastAPI dependency
# ---------------------------------------------------------------------------


def get_db() -> Generator[Session, None, None]:
    """Yield a database session for use in FastAPI route dependencies.

    Usage in a router:
        @router.get("/contacts")
        def list_contacts(db: Session = Depends(get_db)):
            ...

    Guarantees the session is closed even if the request raises an exception.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
