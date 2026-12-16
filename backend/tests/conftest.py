"""Every test gets its own database file, a frozen "today" and small data builders."""

from datetime import date, datetime
from typing import Any

import pytest

from accountable import clock, db
from accountable.schemas import ActivityIn, ContactIn, DealIn, OrganizationIn
from accountable.services import activities, contacts, deals, organizations

TODAY = date(2026, 12, 15)
NOW = datetime(2026, 12, 15, 10, 0, 0)


@pytest.fixture(autouse=True)
def test_db(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    if db.db_path() == db.DEFAULT_DB_PATH:
        raise RuntimeError("Tests must never use the real database")
    db.dispose_engines()
    engine = db.get_engine()
    db.create_tables(engine)
    yield engine
    db.dispose_engines()


@pytest.fixture(autouse=True)
def frozen_clock(monkeypatch):
    monkeypatch.setattr(clock, "today", lambda: TODAY)
    monkeypatch.setattr(clock, "now", lambda: NOW)


@pytest.fixture
def conn(test_db):
    with test_db.begin() as connection:
        yield connection


class Build:
    """Builders that go through the services, so they follow every rule."""

    def __init__(self, conn):
        self.conn = conn
        self.n = 0

    def _next(self) -> int:
        self.n += 1
        return self.n

    def org(self, **kw) -> dict:
        data: dict[str, Any] = {"name": f"Org {self._next()}", "industry": "Software"} | kw
        return organizations.create_organization(self.conn, OrganizationIn(**data))

    def contact(self, org=None, **kw) -> dict:
        data: dict[str, Any] = {
            "name": f"Contact {self._next()}",
            "organization_id": org["id"] if org else None,
        } | kw
        return contacts.create_contact(self.conn, ContactIn(**data))

    def deal(self, org, contact=None, **kw) -> dict:
        data: dict[str, Any] = {
            "name": f"Deal {self._next()}",
            "organization_id": org["id"],
            "contact_id": contact["id"] if contact else None,
            "value": 1000,
            "close_date": date(2027, 1, 31),
        } | kw
        return deals.create_deal(self.conn, DealIn(**data))

    def activity(self, contact=None, deal=None, **kw) -> dict:
        data: dict[str, Any] = {
            "type": "note",
            "description": f"Activity {self._next()}",
            "contact_id": contact["id"] if contact else None,
            "deal_id": deal["id"] if deal else None,
        } | kw
        return activities.create_activity(self.conn, ActivityIn(**data))


@pytest.fixture
def build(conn):
    return Build(conn)


@pytest.fixture
def client(test_db):
    from fastapi.testclient import TestClient

    from accountable.main import app

    return TestClient(app)


@pytest.fixture
def api(client):
    """Small helpers that create records over HTTP and fail loudly on errors."""

    class Api:
        def post(self, path, body, status=201):
            r = client.post(f"/api{path}", json=body)
            assert r.status_code == status, r.text
            return r.json()

        def org(self, **kw):
            return self.post(
                "/organizations", {"name": "Kestrel Capital", "industry": "Finance"} | kw
            )

        def contact(self, org=None, **kw):
            return self.post(
                "/contacts",
                {"name": "Priya Raman", "organization_id": org["id"] if org else None} | kw,
            )

        def deal(self, org, contact=None, **kw):
            body = {
                "name": "Risk reports",
                "organization_id": org["id"],
                "contact_id": contact["id"] if contact else None,
                "value": 47000,
                "close_date": "2027-02-19",
            }
            return self.post("/deals", body | kw)

        def activity(self, **kw):
            return self.post(
                "/activities", {"type": "note", "description": "Spoke about pricing"} | kw
            )

    return Api()
