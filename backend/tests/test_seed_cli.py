from sqlalchemy import func, select

from accountable import db, seed


def count(table):
    with db.get_engine().connect() as conn:
        return conn.scalar(select(func.count()).select_from(table))


def test_reset_backs_up_and_loads_sample_data(test_db, capsys):
    with test_db.begin() as conn:
        conn.execute(db.organizations.insert().values(name="My real customer"))
    assert seed.main([]) == 0
    out = capsys.readouterr().out
    backups = list((db.db_path().parent / "backups").glob("test-*.db"))
    assert len(backups) == 1
    assert str(backups[0]) in out
    assert count(db.organizations) == 15
    # The backup still holds the old data.
    from sqlalchemy import create_engine

    with create_engine(f"sqlite:///{backups[0]}").connect() as conn:
        assert conn.scalar(select(db.organizations.c.name)) == "My real customer"


def test_two_resets_keep_both_backups(test_db):
    seed.main([])
    seed.main([])
    assert len(list((db.db_path().parent / "backups").glob("*.db"))) == 2


def test_empty_reset(test_db, capsys):
    seed.main([])
    seed.main(["--empty"])
    assert "empty" in capsys.readouterr().out
    for table in (db.organizations, db.contacts, db.deals, db.activities):
        assert count(table) == 0


def test_new_database_is_seeded_on_startup(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    from accountable.main import app

    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "fresh" / "new.db"))
    db.dispose_engines()
    with TestClient(app) as client:
        assert len(client.get("/api/organizations").json()) == 15


def test_existing_database_is_not_reseeded(test_db):
    from fastapi.testclient import TestClient

    from accountable.main import app

    with TestClient(app) as client:
        assert client.get("/api/organizations").json() == []
