"""Runs the Alembic migrations in backend-api/alembic/ from inside the app.

Databases created before migrations existed (by the old
Base.metadata.create_all call) already have every table from the first
migration but no alembic_version table. Those are stamped with the baseline
revision first, so only the newer migrations are applied to them.
"""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from app.database import engine

BACKEND_DIR = Path(__file__).resolve().parent.parent
BASELINE_REVISION = "0001"


def alembic_config() -> Config:
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    # Leave the app's own logging setup alone when migrating on startup.
    config.attributes["configure_logger"] = False
    return config


def run_migrations() -> None:
    config = alembic_config()
    tables = set(inspect(engine).get_table_names())
    if "users" in tables and "alembic_version" not in tables:
        command.stamp(config, BASELINE_REVISION)
    command.upgrade(config, "head")
