"""Dashboard figures against small hand-built data. Today is 15 Dec 2026."""

from datetime import date, datetime

import pytest

from accountable.schemas import DealMove
from accountable.services import deals as deal_svc
from accountable.services.dashboard import get_dashboard
from conftest import TODAY


@pytest.fixture
def org(build):
    return build.org()


def dash(conn, today=TODAY):
    return get_dashboard(conn, today)


def test_empty_database(conn):
    d = dash(conn)
    assert d["summary"] == {
        "won_count": 0,
        "won_value": 0,
        "open_count": 0,
        "open_value": 0,
        "expected_revenue": 0,
        "overdue_follow_ups": 0,
    }
    assert d["facts"]["win_rate"] is None
    assert d["facts"]["change_on_last_month"] is None
    assert len(d["months"]) == 12
    assert all(m["revenue"] == 0 and m["won"] == 0 and m["lost"] == 0 for m in d["months"])
    assert d["recent"] == []


def test_won_this_month(conn, build, org):
    build.deal(org, stage="won", value=40000, close_date=date(2026, 12, 2))
    build.deal(org, stage="won", value=10000, close_date=date(2026, 12, 15))
    build.deal(org, stage="won", value=99999, close_date=date(2026, 11, 30))
    build.deal(org, stage="lost", value=5000, close_date=date(2026, 12, 3))
    s = dash(conn)["summary"]
    assert (s["won_count"], s["won_value"]) == (2, 50000)


def test_open_count_value_and_expected_only_open(conn, build, org):
    build.deal(org, stage="new", value=10000)  # 10% -> 1,000
    build.deal(org, stage="proposal", value=50000, probability=45)  # 22,500
    build.deal(org, stage="negotiation", value=1001)  # 600.6
    build.deal(org, stage="won", value=70000, close_date=date(2026, 12, 1))
    build.deal(org, stage="lost", value=80000, close_date=date(2026, 12, 1))
    s = dash(conn)["summary"]
    assert (s["open_count"], s["open_value"], s["expected_revenue"]) == (3, 61001, 24101)


def test_overdue_count_and_follow_up_buckets(conn, build):
    c = build.contact()
    build.activity(contact=c, description="late 1", follow_up_date="2026-12-01")
    build.activity(contact=c, description="late 2", follow_up_date="2026-12-14")
    build.activity(contact=c, description="done late", follow_up_date="2026-12-10", done=True)
    build.activity(contact=c, description="today", follow_up_date="2026-12-15")
    build.activity(contact=c, description="soon", follow_up_date="2026-12-16")
    build.activity(contact=c, description="edge", follow_up_date="2026-12-29")
    build.activity(contact=c, description="too far", follow_up_date="2026-12-30")
    build.activity(contact=c, description="no follow-up")
    d = dash(conn)
    f = d["follow_ups"]
    assert [a["description"] for a in f["overdue"]] == ["late 1", "late 2"]
    assert [a["description"] for a in f["today"]] == ["today"]
    assert [a["description"] for a in f["upcoming"]] == ["soon", "edge"]
    assert d["summary"]["overdue_follow_ups"] == 2
    # Another day, other buckets: the client's date decides.
    assert dash(conn, date(2026, 12, 20))["summary"]["overdue_follow_ups"] == 4


def test_win_rate_over_12_months(conn, build, org):
    for month in (1, 6, 12):
        build.deal(org, stage="won", close_date=date(2026, month, 5))
    build.deal(org, stage="lost", close_date=date(2026, 3, 5))
    build.deal(org, stage="won", close_date=date(2025, 12, 31))  # before the window
    build.deal(org, stage="lost", close_date=date(2025, 11, 1))  # before the window
    facts = dash(conn)["facts"]
    assert facts["win_rate"] == 75
    assert (facts["won_12_months"], facts["lost_12_months"]) == (3, 1)


def test_change_on_last_month(conn, build, org):
    build.deal(org, stage="won", value=50000, close_date=date(2026, 11, 10))
    build.deal(org, stage="won", value=59000, close_date=date(2026, 12, 1))
    facts = dash(conn)["facts"]
    assert facts["change_on_last_month"] == 18
    assert facts["last_month_label"] == "Nov"


def test_late_deals(conn, build, org):
    build.deal(org, stage="proposal", close_date=date(2026, 12, 14))
    build.deal(org, stage="new", close_date=date(2026, 12, 15))  # due today: not late
    build.deal(org, stage="won", close_date=date(2026, 12, 1))  # closed: never late
    assert dash(conn)["facts"]["late_deals"] == 1


def test_months_revenue_and_counts_with_edges(conn, build, org):
    build.deal(org, stage="won", value=1000, close_date=date(2026, 1, 1))  # first day of window
    build.deal(org, stage="won", value=2000, close_date=date(2025, 12, 31))  # just outside
    build.deal(org, stage="won", value=3000, close_date=date(2026, 5, 31))
    build.deal(org, stage="won", value=4000, close_date=date(2026, 6, 1))
    build.deal(org, stage="lost", value=9000, close_date=date(2026, 5, 15))
    build.deal(org, stage="won", value=5000, close_date=date(2026, 12, 15))
    months = dash(conn)["months"]
    assert months[0]["month"] == "2026-01"
    assert months[-1]["label"] == "Dec"
    by = {m["month"]: m for m in months}
    assert (by["2026-01"]["revenue"], by["2026-01"]["won"]) == (1000, 1)
    assert (by["2026-05"]["revenue"], by["2026-05"]["won"], by["2026-05"]["lost"]) == (3000, 1, 1)
    assert by["2026-06"]["revenue"] == 4000
    assert by["2026-03"] == {
        "month": "2026-03",
        "label": "Mar",
        "revenue": 0,
        "won": 0,
        "lost": 0,
        "current": False,
    }
    assert by["2026-12"]["current"] is True
    assert sum(m["current"] for m in months) == 1


def test_months_cross_the_year(conn, build, org):
    build.deal(org, stage="won", value=700, close_date=date(2026, 3, 4))
    months = dash(conn, date(2027, 2, 10))["months"]
    assert [m["month"] for m in months][:2] == ["2026-03", "2026-04"]
    assert months[0]["revenue"] == 700
    assert months[-1]["month"] == "2027-02"


def test_funnel_from_history(conn, build, org):
    a = build.deal(org, value=100)  # stays at New
    b = build.deal(org, value=200)
    c = build.deal(org, value=400)
    d = build.deal(org, value=800, stage="negotiation")  # created at Negotiation
    for stage in ("qualified", "proposal", "lost"):
        deal_svc.move_deal(conn, b["id"], DealMove(stage=stage, index=0))
    for stage in ("proposal", "negotiation", "won"):
        deal_svc.move_deal(conn, c["id"], DealMove(stage=stage, index=0))
    f = {s["stage"]: s["value"] for s in dash(conn)["funnel"]}
    del a
    assert f == {
        "new": 1500,
        "qualified": 1400,  # b reached Proposal before Lost, c and d reached further
        "proposal": 1400,
        "negotiation": 1200,
        "won": 400,
    }
    assert d["stage"] == "negotiation"


def test_lost_deal_counts_up_to_its_furthest_stage(conn, build, org):
    deal = build.deal(org, value=1000)
    deal_svc.move_deal(conn, deal["id"], DealMove(stage="negotiation", index=0))
    deal_svc.move_deal(conn, deal["id"], DealMove(stage="qualified", index=0))
    deal_svc.move_deal(conn, deal["id"], DealMove(stage="lost", index=0))
    f = {s["stage"]: s["value"] for s in dash(conn)["funnel"]}
    assert f == {"new": 1000, "qualified": 1000, "proposal": 1000, "negotiation": 1000, "won": 0}


def test_pipeline_by_stage(conn, build, org):
    build.deal(org, stage="new", value=1000)
    build.deal(org, stage="new", value=3000)
    build.deal(org, stage="negotiation", value=10000, probability=70)
    build.deal(org, stage="won", value=99999, close_date=date(2026, 12, 1))
    p = {s["stage"]: s for s in dash(conn)["pipeline"]}
    assert list(p) == ["new", "qualified", "proposal", "negotiation"]
    assert (p["new"]["count"], p["new"]["value"], p["new"]["expected_revenue"]) == (2, 4000, 400)
    assert p["qualified"]["count"] == 0
    assert p["negotiation"]["expected_revenue"] == 7000


def test_recent_activity_newest_ten_with_stage_changes(conn, build, org):
    c = build.contact(org, name="Priya")
    for day in range(1, 13):
        build.activity(contact=c, description=f"day {day}", occurred_at=datetime(2026, 12, day, 9))
    deal = build.deal(org)  # "Added at New" now: the newest
    recent = dash(conn)["recent"]
    assert len(recent) == 10
    assert recent[0]["type"] == "stage_change" and recent[0]["deal_id"] == deal["id"]
    assert [a["description"] for a in recent[1:4]] == ["day 12", "day 11", "day 10"]
    assert recent[1]["contact_name"] == "Priya"


def test_endpoint_takes_the_client_date(client, api):
    org = api.org()
    contact = api.contact(org)
    api.activity(contact_id=contact["id"], follow_up_date="2026-12-20")
    assert (
        client.get("/api/dashboard?today=2026-12-19").json()["summary"]["overdue_follow_ups"] == 0
    )
    body = client.get("/api/dashboard?today=2026-12-21").json()
    assert body["summary"]["overdue_follow_ups"] == 1
    assert body["today"] == "2026-12-21"
    assert client.get("/api/dashboard").json()["today"] == "2026-12-15"
    assert client.get("/api/dashboard?today=nope").status_code == 422
