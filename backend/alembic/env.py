"""
alembic/env.py — Alembic migration environment configuration.

Role in architecture:
    Bridges Alembic with the application's SQLAlchemy setup. Imports the
    declarative Base (which has all models registered) and the DATABASE_URL
    so migrations always target the same database the app uses.

What calls this:
    - Alembic CLI: `alembic -c backend/alembic.ini upgrade head`
    - start-crm.command (via the alembic CLI call in the launcher)

What this calls:
    - database.DATABASE_URL, database.Base
    - All models via `import models` (registers tables with Base.metadata)
"""

import sys
from logging.config import fileConfig
from pathlib import Path

from alembic import context
from sqlalchemy import engine_from_config, pool

# Add the backend directory to sys.path so we can import our modules.
# Needed because alembic runs from the project root (~/CRM-app/),
# not from the backend/ directory.
BACKEND_DIR = Path(__file__).parent.parent
sys.path.insert(0, str(BACKEND_DIR))

# Import the declarative base with all models registered.
# The `import models` line causes models/contact.py to be evaluated,
# which registers PipelineStage and Contact with Base.metadata.
from database import Base, DATABASE_URL  # noqa: E402
import models  # noqa: E402, F401 — side-effect: registers all tables

# ---------------------------------------------------------------------------
# Alembic config object — gives access to alembic.ini settings.
# ---------------------------------------------------------------------------

config = context.config

# Inject the dynamic DATABASE_URL, overriding the blank value in alembic.ini.
config.set_main_option("sqlalchemy.url", DATABASE_URL)

# Set up logging from alembic.ini config section (if present).
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Tell Alembic which metadata to compare against when autogenerating migrations.
target_metadata = Base.metadata


# ---------------------------------------------------------------------------
# Migration runners
# ---------------------------------------------------------------------------


def run_migrations_offline() -> None:
    """Run migrations without a live database connection.

    Used when generating SQL scripts for offline review.
    Outputs SQL to stdout rather than executing against the DB.
    """
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations against the live database.

    This is the normal path when the launcher calls `alembic upgrade head`.
    Creates the engine from the resolved DATABASE_URL, connects, and applies
    any pending migrations.
    """
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
