import os
import re
from pathlib import Path

from loguru import logger
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker

POSTGRES_URL = os.getenv("POSTGRES_URL", "postgresql+psycopg://user:password@localhost/dbname")
SQL_DIR = Path(__file__).resolve().parents[2] / "sql"
INITIAL_SQL_PATH = SQL_DIR / "initial.sql"
MIGRATIONS_DIR = SQL_DIR / "migrations"
INITIALIZATION_LOCK_ID = 20260326
_MIGRATION_FILE_RE = re.compile(r"^(\d{3})_.*\.sql$")

engine = create_engine(POSTGRES_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def _ensure_schema_version_table(connection):
    connection.exec_driver_sql(
        "CREATE TABLE IF NOT EXISTS schema_version ("
        "    version INTEGER PRIMARY KEY,"
        "    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP"
        ")"
    )


def _get_applied_versions(connection) -> set[int]:
    result = connection.execute(text("SELECT version FROM schema_version ORDER BY version"))
    return {row[0] for row in result}


def _run_migrations(connection):
    _ensure_schema_version_table(connection)
    applied = _get_applied_versions(connection)

    migration_files = sorted(
        f for f in MIGRATIONS_DIR.iterdir()
        if f.is_file() and f.suffix == ".sql" and _MIGRATION_FILE_RE.match(f.name)
    )

    for mf in migration_files:
        version = int(_MIGRATION_FILE_RE.match(mf.name).group(1))
        if version in applied:
            continue

        sql = mf.read_text(encoding="utf-8").strip()
        if not sql:
            continue

        logger.info("Running migration {:03d}: {}", version, mf.name)
        connection.exec_driver_sql(sql)
        connection.execute(
            text("INSERT INTO schema_version (version) VALUES (:ver)"),
            {"ver": version},
        )
        logger.info("Migration {:03d} applied successfully", version)


def initialize_database():
    with engine.begin() as connection:
        connection.exec_driver_sql(f"SELECT pg_advisory_lock({INITIALIZATION_LOCK_ID})")
        try:
            if not inspect(connection).has_table("user"):
                sql_script = INITIAL_SQL_PATH.read_text(encoding="utf-8").strip()
                if sql_script:
                    raw_connection = connection.connection
                    with raw_connection.cursor() as cursor:
                        cursor.execute(sql_script)

            MIGRATIONS_DIR.mkdir(parents=True, exist_ok=True)
            _run_migrations(connection)
        finally:
            connection.exec_driver_sql(f"SELECT pg_advisory_unlock({INITIALIZATION_LOCK_ID})")


def getDb():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
