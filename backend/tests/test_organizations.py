import pytest
from sqlalchemy import func, select

from accountable import db
from accountable.errors import NotFound
from accountable.schemas import OrganizationIn
from accountable.services import organizations as svc


def test_create_read_update(conn, build):
    org = build.org(
        name="Northgate Logistics",
        website="northgate.example.com",
        industry="Logistics",
        notes="Big",
    )
    assert org["name"] == "Northgate Logistics"
    assert org["contact_count"] == 0
    updated = svc.update_organization(
        conn, org["id"], OrganizationIn(name="Northgate Ltd", industry="Logistics")
    )
    assert updated["name"] == "Northgate Ltd"
    assert updated["website"] == ""
    assert [o["name"] for o in svc.list_organizations(conn)] == ["Northgate Ltd"]


def test_list_counts_contacts_and_open_deals(conn, build):
    org = build.org()
    build.contact(org)
    build.contact(org)
    build.deal(org, value=500)
    build.deal(org, value=700, stage="proposal")
    build.deal(org, value=9000, stage="won")
    row = svc.list_organizations(conn)[0]
    assert (row["contact_count"], row["open_deal_count"], row["open_value"]) == (2, 2, 1200)


def test_get_includes_contacts_and_deals(conn, build):
    org = build.org()
    other = build.org()
    contact = build.contact(org, name="Ana")
    build.contact(other)
    deal = build.deal(org, contact)
    detail = svc.get_organization(conn, org["id"])
    assert [c["id"] for c in detail["contacts"]] == [contact["id"]]
    assert [d["id"] for d in detail["deals"]] == [deal["id"]]
    assert detail["deals"][0]["contact_name"] == "Ana"


def test_missing_organization(conn):
    with pytest.raises(NotFound):
        svc.get_organization(conn, 42)


def _count(conn, table):
    return conn.scalar(select(func.count()).select_from(table))


def test_delete_impact_and_cascade(conn, build):
    org = build.org()
    keep = build.org()
    a, b, c = build.contact(org), build.contact(org), build.contact(org)
    d1 = build.deal(org, a)
    d2 = build.deal(org)
    build.activity(contact=a)
    build.activity(contact=b, deal=d2)
    build.activity(deal=d1)
    kept_contact = build.contact(keep)
    kept_deal = build.deal(keep, kept_contact)
    build.activity(contact=kept_contact)

    # 2 notes on contacts/deals, 1 deal note, 1 shared, plus 2 "added" stage entries.
    assert svc.delete_impact(conn, org["id"]) == {"contacts": 3, "deals": 2, "activities": 5}

    svc.delete_organization(conn, org["id"])
    assert _count(conn, db.organizations) == 1
    assert _count(conn, db.contacts) == 1
    assert _count(conn, db.deals) == 1
    remaining = conn.execute(select(db.activities.c.contact_id, db.activities.c.deal_id)).all()
    assert all(
        r.contact_id in (None, kept_contact["id"]) and r.deal_id in (None, kept_deal["id"])
        for r in remaining
    )
    assert len(remaining) == 2
    del c
