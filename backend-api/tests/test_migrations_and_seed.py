import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent


def run(code, db_url):
    """Runs code in a fresh interpreter so it gets its own engine for db_url."""
    return subprocess.run(
        [sys.executable, "-c", code],
        cwd=BACKEND,
        env={"DATABASE_URL": db_url, "PATH": "", "PYTHONPATH": str(BACKEND)},
        capture_output=True,
        text=True,
        check=True,
    ).stdout


def test_migrations_build_the_same_schema_as_the_models(tmp_path):
    out = run(
        "from alembic import command\n"
        "from alembic.autogenerate import compare_metadata\n"
        "from alembic.migration import MigrationContext\n"
        "from app.migrations import run_migrations\n"
        "from app.database import engine, Base\n"
        "import app.models\n"
        "run_migrations()\n"
        "with engine.connect() as c:\n"
        "    print(compare_metadata(MigrationContext.configure(c), Base.metadata))\n",
        f"sqlite:///{tmp_path}/fresh.db",
    )
    assert out.strip().splitlines()[-1] == "[]"


def test_old_create_all_database_is_upgraded(tmp_path):
    # A database made by the old create_all() has the baseline (0001) tables
    # and no alembic_version table.
    out = run(
        "from sqlalchemy import inspect, text\n"
        "from alembic import command\n"
        "from app.database import engine\n"
        "from app.migrations import alembic_config, run_migrations\n"
        "command.upgrade(alembic_config(), '0001')\n"
        "with engine.begin() as c:\n"
        "    c.execute(text('DROP TABLE alembic_version'))\n"
        "run_migrations()\n"
        "i = inspect(engine)\n"
        "print([c['name'] for c in i.get_columns('appointments')], i.get_table_names())\n",
        f"sqlite:///{tmp_path}/old.db",
    )
    assert "reminder_sent_at" in out
    assert "service_id" in out
    assert "clinic_settings" in out


def test_seed_is_idempotent(tmp_path):
    url = f"sqlite:///{tmp_path}/seed.db"
    for _ in range(2):
        run("import sys; sys.argv=['seed','--demo']\nfrom app.seed import main; main()", url)
    out = run(
        "from app.database import SessionLocal\n"
        "from app import models\n"
        "db = SessionLocal()\n"
        "print(db.query(models.User).filter_by(role=models.UserRole.admin).count(),"
        " db.query(models.Doctor).count(), db.query(models.Specialty).count(),"
        " db.query(models.Service).count())\n",
        url,
    )
    assert out.split() == ["1", "4", "4", "8"]


def test_seed_emails_are_valid_for_the_api():
    from pydantic import TypeAdapter, EmailStr
    from app import seed

    adapter = TypeAdapter(EmailStr)
    emails = [seed.DEFAULT_ADMIN_EMAIL, seed.DEMO_PATIENT[0]] + [d[0] for d in seed.DEMO_DOCTORS]
    for email in emails:
        adapter.validate_python(email)


def test_seeded_demo_doctors_are_listed(client, db):
    from app import seed

    seed.seed_demo(db)
    response = client.get("/doctors")
    assert response.status_code == 200
    assert len(response.json()) == 4
