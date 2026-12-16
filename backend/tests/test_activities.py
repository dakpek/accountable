from datetime import date, datetime

import pytest
from pydantic import ValidationError

from accountable.errors import Conflict, Invalid
from accountable.schemas import ActivityIn, DealMove
from accountable.services import activities as svc
from accountable.services import deals
from conftest import NOW


@pytest.mark.parametrize(
    "data, message",
    [
        ({"type": "note", "description": "", "contact_id": 1}, "Enter a description"),
        ({"type": "note", "description": "x"}, "Choose a contact or a deal"),
        ({"type": "note", "description": "x", "contact_id": 1, "done": True}, "Only a follow-up"),
        ({"type": "meeting", "description": "x", "contact_id": 1}, "Choose a type"),
        ({"type": "stage_change", "description": "x", "deal_id": 1}, "Choose a type"),
    ],
)
def test_validation(data, message):
    with pytest.raises(ValidationError, match=message):
        ActivityIn(**data)


def test_create_defaults_to_now(build):
    a = build.activity(contact=build.contact(), type="call")
    assert (a["type"], a["occurred_at"], a["done"], a["follow_up_date"]) == (
        "call",
        NOW,
        False,
        None,
    )


def test_unknown_links(conn):
    with pytest.raises(Invalid):
        svc.create_activity(conn, ActivityIn(type="note", description="x", contact_id=5))


def test_update_and_delete(conn, build):
    contact = build.contact()
    a = build.activity(contact=contact)
    changed = svc.update_activity(
        conn,
        a["id"],
        ActivityIn(
            type="email",
            description="Sent pricing",
            contact_id=contact["id"],
            follow_up_date="2026-12-20",
        ),
    )
    assert (changed["type"], changed["description"], changed["follow_up_date"]) == (
        "email",
        "Sent pricing",
        date(2026, 12, 20),
    )
    svc.delete_activity(conn, a["id"])
    assert svc.list_activities(conn) == []


def test_stage_changes_are_read_only(conn, build):
    deal = build.deal(build.org())
    entry = svc.deal_timeline(conn, deal["id"])[0]
    assert entry["type"] == "stage_change"
    with pytest.raises(Conflict):
        svc.update_activity(
            conn, entry["id"], ActivityIn(type="note", description="x", deal_id=deal["id"])
        )
    with pytest.raises(Conflict):
        svc.delete_activity(conn, entry["id"])


def test_mark_done_and_not_done(conn, build):
    contact = build.contact()
    a = build.activity(contact=contact, follow_up_date="2026-12-18")
    assert svc.set_done(conn, a["id"], True)["done"] is True
    assert svc.set_done(conn, a["id"], False)["done"] is False
    plain = build.activity(contact=contact)
    with pytest.raises(Invalid):
        svc.set_done(conn, plain["id"], True)


def test_removing_follow_up_clears_done(conn, build):
    contact = build.contact()
    a = build.activity(contact=contact, follow_up_date="2026-12-18", done=True)
    changed = svc.update_activity(
        conn, a["id"], ActivityIn(type="note", description="x", contact_id=contact["id"])
    )
    assert changed["done"] is False


def test_timelines_newest_first(conn, build):
    org = build.org()
    contact = build.contact(org, name="Priya")
    deal = build.deal(org, contact, name="Portal")
    build.activity(
        contact=contact, deal=deal, description="old", occurred_at=datetime(2026, 12, 1, 9)
    )
    build.activity(contact=contact, description="new", occurred_at=datetime(2026, 12, 14, 9))
    build.activity(deal=deal, description="mid", occurred_at=datetime(2026, 12, 10, 9))
    deals.move_deal(conn, deal["id"], DealMove(stage="qualified", index=0))
    assert [a["description"] for a in svc.contact_timeline(conn, contact["id"])] == ["new", "old"]
    deal_line = svc.deal_timeline(conn, deal["id"])
    # Stage entries happen "now" (15 Dec), so they come first, newest id first.
    assert [a["description"] for a in deal_line] == [
        "Moved from New to Qualified",
        "Added at New",
        "mid",
        "old",
    ]
    assert deal_line[-1]["contact_name"] == "Priya"
