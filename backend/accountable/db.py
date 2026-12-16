"""Database engine and tables (SQLAlchemy Core)."""

import os
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    CursorResult,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    func,
)
from sqlalchemy.engine import Engine

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = REPO_ROOT / "backend" / "data" / "accountable.db"

metadata = MetaData()


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False, server_default=func.current_timestamp()),
        Column("updated_at", DateTime, nullable=False, server_default=func.current_timestamp()),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(500), nullable=False, default=""),
    Column("industry", String(100), nullable=False, default=""),
    Column("notes", Text, nullable=False, default=""),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(200), nullable=False, default=""),
    Column("phone", String(50), nullable=False, default=""),
    Column("job_title", String(200), nullable=False, default=""),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=True, index=True),
    Column("status", String(20), nullable=False, default="lead"),
    *_timestamps(),
    CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="contact_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False, index=True),
    Column("contact_id", Integer, ForeignKey("contacts.id"), nullable=True, index=True),
    Column("stage", String(20), nullable=False, default="new"),
    Column("value", Integer, nullable=False, default=0),
    Column("probability", Integer, nullable=False, default=10),
    Column("close_date", Date, nullable=False),
    Column("lost_reason", Text, nullable=False, default=""),
    Column("position", Integer, nullable=False, default=0),
    *_timestamps(),
    CheckConstraint(
        "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')", name="deal_stage"
    ),
    CheckConstraint("value >= 0", name="deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id"), nullable=True, index=True),
    Column("deal_id", Integer, ForeignKey("deals.id"), nullable=True, index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date, nullable=True, index=True),
    Column("done", Boolean, nullable=False, default=False),
    Column("from_stage", String(20), nullable=True),
    Column("to_stage", String(20), nullable=True),
    *_timestamps(),
    CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="activity_has_link"),
    CheckConstraint("type IN ('note', 'call', 'email', 'stage_change')", name="activity_type"),
)


def db_path() -> Path:
    """The database file: ACCOUNTABLE_DB if set, otherwise backend/data/accountable.db.

    A relative path starts at the repo root, so every command uses the same file.
    """
    configured = os.environ.get("ACCOUNTABLE_DB")
    return (REPO_ROOT / configured).resolve() if configured else DEFAULT_DB_PATH


_engines: dict[Path, Engine] = {}


def _enable_foreign_keys(dbapi_connection, _record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def get_engine() -> Engine:
    """One engine per database path, so tests can switch ACCOUNTABLE_DB."""
    path = db_path()
    engine = _engines.get(path)
    if engine is None:
        path.parent.mkdir(parents=True, exist_ok=True)
        engine = create_engine(f"sqlite:///{path}")
        event.listen(engine, "connect", _enable_foreign_keys)
        _engines[path] = engine
    return engine


def inserted_id(result: CursorResult) -> int:
    """The id of the one row that an insert added."""
    key = result.inserted_primary_key
    if key is None:
        raise RuntimeError("The insert returned no id")
    return key[0]


def dispose_engines() -> None:
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()


def create_tables(engine: Engine | None = None) -> None:
    metadata.create_all(engine or get_engine())
