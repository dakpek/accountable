from collections import Counter
from datetime import date, timedelta
from itertools import pairwise

import pytest
from sqlalchemy import select

from accountable import db
from accountable.seed import generate, load_sample_data
from accountable.stages import FUNNEL_STAGES, OPEN_STAGES
from conftest import NOW, TODAY


@pytest.fixture
def data():
    return generate(TODAY, NOW)


def notes_calls_emails(data):
    return [a for a in data["activities"] if a["type"] != "stage_change"]


def test_counts_near_targets(data):
    assert len(data["organizations"]) == 15
    assert len(data["contacts"]) == 40
    assert 28 <= len(data["deals"]) <= 38
    assert len(notes_calls_emails(data)) == 80


def test_coverage(data):
    assert len({o["industry"] for o in data["organizations"]}) >= 6
    assert {c["status"] for c in data["contacts"]} == {"lead", "qualified", "customer"}
    assert {d["stage"] for d in data["deals"]} == {
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    }
    assert {a["type"] for a in data["activities"]} == {"note", "call", "email", "stage_change"}
    assert any(c["organization_id"] is None for c in data["contacts"])


def _month(d: date) -> tuple[int, int]:
    return d.year, d.month


def test_won_and_lost_every_month(data):
    months = []
    y, m = TODAY.year, TODAY.month
    for _ in range(12):
        months.append((y, m))
        y, m = (y, m - 1) if m > 1 else (y - 1, 12)
    won = Counter(_month(d["close_date"]) for d in data["deals"] if d["stage"] == "won")
    lost = Counter(_month(d["close_date"]) for d in data["deals"] if d["stage"] == "lost")
    for month in months:
        assert won[month] >= 1 and lost[month] >= 1, month
    assert sum(won.values()) > sum(lost.values())
    assert all(d["close_date"] <= TODAY for d in data["deals"] if d["stage"] in ("won", "lost"))


def test_open_deals_close_within_three_months_with_a_few_late(data):
    open_deals = [d for d in data["deals"] if d["stage"] in OPEN_STAGES]
    late = [d for d in open_deals if d["close_date"] < TODAY]
    assert 3 <= len(late) <= 4
    assert all(d["close_date"] <= TODAY + timedelta(days=92) for d in open_deals)


def test_follow_ups_in_every_state(data):
    follow = [a for a in data["activities"] if a["follow_up_date"]]
    pending = [a for a in follow if not a["done"]]
    assert any(a["follow_up_date"] < TODAY for a in pending)
    assert any(a["follow_up_date"] == TODAY for a in pending)
    assert any(TODAY < a["follow_up_date"] <= TODAY + timedelta(days=14) for a in pending)
    assert any(a["done"] for a in follow)


def test_every_history_ends_at_the_deal_stage(data):
    history: dict[int, list[dict]] = {}
    for a in data["activities"]:
        if a["type"] == "stage_change":
            history.setdefault(a["deal_id"], []).append(a)
    for deal in data["deals"]:
        entries = sorted(history[deal["id"]], key=lambda a: a["occurred_at"])
        assert entries[0]["from_stage"] is None and entries[0]["to_stage"] == "new"
        assert entries[-1]["to_stage"] == deal["stage"]
        for before, after in pairwise(entries):
            assert after["from_stage"] == before["to_stage"]
        if deal["stage"] == "lost":
            assert entries[-2]["to_stage"] in FUNNEL_STAGES


def test_nothing_in_the_future(data):
    assert all(a["occurred_at"] <= NOW for a in data["activities"])


def test_same_seed_same_data(data):
    assert generate(TODAY, NOW) == data


def test_dates_shift_with_today(data):
    later = generate(TODAY + timedelta(days=30), NOW + timedelta(days=30))
    assert [d["name"] for d in later["deals"]] == [d["name"] for d in data["deals"]]


def test_emails_at_example_domains(data):
    for c in data["contacts"]:
        assert c["email"].endswith("example.com"), c["email"]
    for o in data["organizations"]:
        assert ".example.com" in o["website"]


def test_deal_contacts_work_at_the_deal_organization(data):
    org_of = {c["id"]: c["organization_id"] for c in data["contacts"]}
    for d in data["deals"]:
        if d["contact_id"]:
            assert org_of[d["contact_id"]] == d["organization_id"]


def test_loads_into_the_database(conn):
    counts = load_sample_data(conn, TODAY, NOW)
    assert counts["organizations"] == 15
    positions = conn.execute(select(db.deals.c.stage, db.deals.c.position)).all()
    for stage in {p.stage for p in positions}:
        assert sorted(p.position for p in positions if p.stage == stage) == list(
            range(sum(p.stage == stage for p in positions))
        )


def test_no_work_on_a_closed_deal_after_it_closed(data):
    closed_at = {}
    for a in data["activities"]:
        if a["type"] == "stage_change" and a["to_stage"] in ("won", "lost"):
            closed_at[a["deal_id"]] = a["occurred_at"]
    assert len(closed_at) >= 20
    for a in notes_calls_emails(data):
        if a["deal_id"] in closed_at:
            assert a["occurred_at"] <= closed_at[a["deal_id"]]
