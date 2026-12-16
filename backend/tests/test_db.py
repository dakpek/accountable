from datetime import datetime

import pytest
from sqlalchemy import insert, text
from sqlalchemy.exc import IntegrityError

from accountable import db


def test_foreign_keys_are_on(conn):
    assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_contact_with_unknown_organization_is_refused(conn):
    with pytest.raises(IntegrityError):
        conn.execute(insert(db.contacts).values(name="Ana", organization_id=999, status="lead"))


def test_activity_without_contact_or_deal_is_refused(conn):
    with pytest.raises(IntegrityError):
        conn.execute(
            insert(db.activities).values(
                type="note", description="x", occurred_at=datetime(2026, 1, 1)
            )
        )


def test_path_comes_from_environment(tmp_path, monkeypatch):
    target = tmp_path / "elsewhere.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(target))
    db.create_tables(db.get_engine())
    assert db.db_path() == target.resolve()
    assert target.exists()


def test_relative_path_is_the_same_from_any_folder(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", "my.db")
    monkeypatch.chdir(tmp_path)
    assert db.db_path() == db.REPO_ROOT / "my.db"


def test_default_path_is_backend_data(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_DB")
    assert db.db_path() == db.DEFAULT_DB_PATH
    assert db.DEFAULT_DB_PATH.parts[-3:] == ("backend", "data", "accountable.db")
