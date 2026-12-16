import pytest
from pydantic import ValidationError
from sqlalchemy import select

from accountable import db
from accountable.errors import Conflict, Invalid
from accountable.schemas import ContactIn
from accountable.services import contacts as svc


def test_create_defaults_to_lead(build):
    assert build.contact()["status"] == "lead"


@pytest.mark.parametrize("status", ["lead", "qualified", "customer"])
def test_each_status(build, status):
    assert build.contact(status=status)["status"] == status


def test_bad_status_and_missing_name():
    with pytest.raises(ValidationError, match="Choose a status"):
        ContactIn(name="Ana", status="vip")
    with pytest.raises(ValidationError, match="Enter a name"):
        ContactIn(name="  ")


def test_unknown_organization(conn):
    with pytest.raises(Invalid):
        svc.create_contact(conn, ContactIn(name="Ana", organization_id=99))


def test_update_and_get(conn, build):
    org = build.org(name="Kestrel")
    contact = build.contact(org, name="Ana")
    deal = build.deal(org, contact)
    build.activity(contact=contact, description="first")
    updated = svc.update_contact(
        conn, contact["id"], ContactIn(name="Ana Lee", organization_id=org["id"], status="customer")
    )
    assert (updated["name"], updated["status"], updated["organization_name"]) == (
        "Ana Lee",
        "customer",
        "Kestrel",
    )
    detail = svc.get_contact(conn, contact["id"])
    assert detail["organization"]["name"] == "Kestrel"
    assert [d["id"] for d in detail["deals"]] == [deal["id"]]
    assert [a["description"] for a in detail["timeline"]] == ["first"]


def test_delete_blocked_when_main_contact(conn, build):
    org = build.org()
    contact = build.contact(org)
    deal = build.deal(org, contact, name="Fleet tracking")
    impact = svc.delete_impact(conn, contact["id"])
    assert impact["blocking_deals"] == [{"id": deal["id"], "name": "Fleet tracking"}]
    with pytest.raises(Conflict) as err:
        svc.delete_contact(conn, contact["id"])
    assert "Fleet tracking" in err.value.detail
    assert err.value.extra["blocking_deals"][0]["id"] == deal["id"]


def test_delete_free_contact_keeps_shared_activities(conn, build):
    org = build.org()
    contact = build.contact(org)
    deal = build.deal(org)
    only = build.activity(contact=contact)
    shared = build.activity(contact=contact, deal=deal)
    assert svc.delete_impact(conn, contact["id"]) == {"blocking_deals": [], "activities": 1}
    svc.delete_contact(conn, contact["id"])
    ids = {
        r.id: r.contact_id
        for r in conn.execute(select(db.activities.c.id, db.activities.c.contact_id))
    }
    assert only["id"] not in ids
    assert ids[shared["id"]] is None


def test_organization_change_blocked_when_main_contact(conn, build):
    old, new = build.org(), build.org()
    contact = build.contact(old)
    build.deal(old, contact, name="ERP integration")
    with pytest.raises(Conflict, match="ERP integration"):
        svc.update_contact(conn, contact["id"], ContactIn(name="X", organization_id=new["id"]))
    with pytest.raises(Conflict):
        svc.update_contact(conn, contact["id"], ContactIn(name="X", organization_id=None))


def test_organization_change_allowed_without_deals(conn, build):
    old, new = build.org(), build.org()
    contact = build.contact(old)
    moved = svc.update_contact(conn, contact["id"], ContactIn(name="X", organization_id=new["id"]))
    assert moved["organization_id"] == new["id"]
