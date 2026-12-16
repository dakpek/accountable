from datetime import date

import pytest
from pydantic import ValidationError
from sqlalchemy import select

from accountable import db
from accountable.errors import Invalid
from accountable.schemas import DealIn, DealMove
from accountable.services import deals as svc
from accountable.services.queries import get_deal_row
from conftest import TODAY


def payload(deal: dict, **changes) -> DealIn:
    base = {
        k: deal[k]
        for k in (
            "name",
            "organization_id",
            "contact_id",
            "stage",
            "value",
            "probability",
            "close_date",
            "lost_reason",
        )
    }
    return DealIn(**(base | changes))


def stage_entries(conn, deal_id):
    q = (
        select(db.activities.c.description)
        .where(db.activities.c.deal_id == deal_id, db.activities.c.type == "stage_change")
        .order_by(db.activities.c.id)
    )
    return list(conn.scalars(q))


# Validation ------------------------------------------------------------------


@pytest.mark.parametrize(
    "changes, message",
    [
        ({"value": -1}, "whole dollars, 0 or more"),
        ({"value": 10.5}, "whole dollars, 0 or more"),
        ({"value": "abc"}, "whole dollars, 0 or more"),
        ({"value": float("inf")}, "whole dollars, 0 or more"),
        ({"value": float("nan")}, "whole dollars, 0 or more"),
        ({"value": 10**20}, "USD or less"),
        ({"probability": 101}, "from 0 to 100"),
        ({"probability": -5}, "from 0 to 100"),
        ({"organization_id": None}, "Choose an organization"),
        ({"name": ""}, "Enter a name"),
        ({"close_date": None}, "Choose a close date"),
    ],
)
def test_validation(changes, message):
    data = {"name": "D", "organization_id": 1, "value": 100, "close_date": "2027-01-01"} | changes
    with pytest.raises(ValidationError, match=message):
        DealIn(**data)


def test_value_zero_is_fine():
    assert DealIn(name="D", organization_id=1, value=0, close_date="2027-01-01").value == 0


def test_contact_must_belong_to_organization(conn, build):
    org, other = build.org(), build.org()
    outsider = build.contact(other)
    with pytest.raises(Invalid, match="works at"):
        build.deal(org, outsider)


# Create and probability --------------------------------------------------------


def test_create_defaults(build):
    org = build.org()
    deal = build.deal(org)
    assert (deal["stage"], deal["probability"], deal["position"]) == ("new", 10, 0)
    assert build.deal(org, stage="proposal")["probability"] == 40
    assert build.deal(org, stage="proposal", probability=55)["probability"] == 55


def test_create_writes_history(conn, build):
    deal = build.deal(build.org(), stage="qualified")
    assert stage_entries(conn, deal["id"]) == ["Added at Qualified"]


def test_stage_change_sets_default_probability(conn, build):
    deal = build.deal(build.org(), probability=15)
    updated = svc.update_deal(conn, deal["id"], payload(deal, stage="negotiation"))
    assert updated["probability"] == 60


def test_stage_and_probability_changed_keeps_typed_value(conn, build):
    deal = build.deal(build.org())
    updated = svc.update_deal(conn, deal["id"], payload(deal, stage="proposal", probability=33))
    assert updated["probability"] == 33


def test_probability_edited_flag(conn, build):
    deal = build.deal(build.org())
    # Typed the same number as before, but the client says it was edited.
    kept = svc.update_deal(
        conn, deal["id"], payload(deal, stage="proposal", probability=10, probability_edited=True)
    )
    assert kept["probability"] == 10
    reset = svc.update_deal(
        conn, deal["id"], payload(kept, stage="negotiation", probability_edited=False)
    )
    assert reset["probability"] == 60


def test_manual_probability_kept_until_next_stage_change(conn, build):
    deal = build.deal(build.org())
    manual = svc.update_deal(conn, deal["id"], payload(deal, probability=25))
    assert manual["probability"] == 25
    renamed = svc.update_deal(conn, deal["id"], payload(manual, name="Renamed"))
    assert renamed["probability"] == 25
    moved = svc.move_deal(conn, deal["id"], DealMove(stage="qualified", index=0))
    assert moved["probability"] == 20


def test_nothing_changed_keeps_everything(conn, build):
    deal = build.deal(build.org(), probability=12)
    same = svc.update_deal(conn, deal["id"], payload(deal))
    assert same["probability"] == 12
    assert stage_entries(conn, deal["id"]) == ["Added at New"]


# Stage-change entries and close dates ----------------------------------------------


def test_stage_change_entry_from_edit_form_and_move(conn, build):
    deal = build.deal(build.org(), stage="proposal")
    svc.update_deal(conn, deal["id"], payload(deal, stage="negotiation"))
    svc.move_deal(conn, deal["id"], DealMove(stage="won", index=0))
    assert stage_entries(conn, deal["id"]) == [
        "Added at Proposal",
        "Moved from Proposal to Negotiation",
        "Moved from Negotiation to Won",
    ]
    row = conn.execute(
        select(db.activities).where(db.activities.c.description == "Moved from Negotiation to Won")
    ).one()
    assert (row.from_stage, row.to_stage, row.contact_id) == ("negotiation", "won", None)


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_and_lost_set_close_date_to_today(conn, build, stage):
    deal = build.deal(build.org(), close_date=date(2027, 3, 1))
    moved = svc.move_deal(conn, deal["id"], DealMove(stage=stage, index=0))
    assert moved["close_date"] == TODAY
    edited = build.deal(build.org(), close_date=date(2027, 3, 1))
    via_form = svc.update_deal(conn, edited["id"], payload(edited, stage=stage))
    assert via_form["close_date"] == TODAY


def test_moving_back_leaves_close_date(conn, build):
    deal = build.deal(build.org(), stage="won", close_date=date(2026, 10, 1))
    back = svc.move_deal(conn, deal["id"], DealMove(stage="negotiation", index=0))
    assert back["close_date"] == date(2026, 10, 1)
    assert back["probability"] == 60


def test_close_date_typed_with_stage_change_is_kept(conn, build):
    deal = build.deal(build.org())
    won = svc.update_deal(
        conn, deal["id"], payload(deal, stage="won", close_date=date(2026, 12, 1))
    )
    assert won["close_date"] == date(2026, 12, 1)


def test_unchanged_close_date_is_kept_when_typed(conn, build):
    deal = build.deal(build.org(), close_date=date(2026, 12, 14))
    won = svc.update_deal(conn, deal["id"], payload(deal, stage="won", close_date_edited=True))
    assert won["close_date"] == date(2026, 12, 14)


def test_lost_reason_only_for_lost(conn, build):
    deal = build.deal(build.org(), stage="lost", lost_reason="Price")
    assert deal["lost_reason"] == "Price"
    reopened = svc.update_deal(conn, deal["id"], payload(deal, stage="new"))
    assert reopened["lost_reason"] == ""
    assert build.deal(build.org(), lost_reason="ignored")["lost_reason"] == ""


# Organization change (decision 7) ------------------------------------------------


def test_organization_change_clears_contact_who_does_not_work_there(conn, build):
    old, new = build.org(), build.org()
    contact = build.contact(old)
    deal = build.deal(old, contact)
    moved = svc.update_deal(conn, deal["id"], payload(deal, organization_id=new["id"]))
    assert moved["organization_id"] == new["id"]
    assert moved["contact_id"] is None


def test_organization_change_with_new_contact(conn, build):
    old, new = build.org(), build.org()
    deal = build.deal(old, build.contact(old))
    there = build.contact(new)
    moved = svc.update_deal(
        conn, deal["id"], payload(deal, organization_id=new["id"], contact_id=there["id"])
    )
    assert moved["contact_id"] == there["id"]


# Delete (R24) ---------------------------------------------------------------


def test_delete_removes_own_activities_and_keeps_shared(conn, build):
    org = build.org()
    contact = build.contact(org)
    deal = build.deal(org)
    keep_deal = build.deal(org)
    only = build.activity(deal=deal)
    shared = build.activity(deal=deal, contact=contact)
    svc.move_deal(conn, deal["id"], DealMove(stage="qualified", index=0))
    svc.delete_deal(conn, deal["id"])
    left = {r.id: r for r in conn.execute(select(db.activities))}
    assert only["id"] not in left
    assert left[shared["id"]].deal_id is None
    assert left[shared["id"]].contact_id == contact["id"]
    assert all(r.deal_id in (None, keep_deal["id"]) for r in left.values())
    assert stage_entries(conn, deal["id"]) == []
    assert get_deal_row(conn, keep_deal["id"])["position"] == 0
