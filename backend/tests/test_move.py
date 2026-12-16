import pytest
from sqlalchemy import select

from accountable import db
from accountable.schemas import DealMove
from accountable.services import deals as svc


@pytest.fixture
def board(build):
    """Three deals in New (a, b, c) and three in Proposal (p, q, r)."""
    org = build.org()
    names = {}
    for name in "abc":
        names[name] = build.deal(org, name=name)["id"]
    for name in "pqr":
        names[name] = build.deal(org, name=name, stage="proposal")["id"]
    return names


def column(conn, stage):
    q = (
        select(db.deals.c.name, db.deals.c.position)
        .where(db.deals.c.stage == stage)
        .order_by(db.deals.c.position)
    )
    result = conn.execute(q).all()
    assert [r.position for r in result] == list(range(len(result))), "positions must run 0..n-1"
    return "".join(r.name for r in result)


def move(conn, board, name, stage, index, **kw):
    return svc.move_deal(conn, board[name], DealMove(stage=stage, index=index, **kw))


def test_new_deals_go_to_the_bottom(conn, board):
    assert column(conn, "new") == "abc"
    assert column(conn, "proposal") == "pqr"


@pytest.mark.parametrize("index, expected", [(0, "cab"), (1, "acb"), (2, "abc"), (99, "abc")])
def test_within_a_column(conn, board, index, expected):
    move(conn, board, "c", "new", index)
    assert column(conn, "new") == expected


def test_within_a_column_downwards(conn, board):
    move(conn, board, "a", "new", 2)
    assert column(conn, "new") == "bca"
    move(conn, board, "b", "new", 1)
    assert column(conn, "new") == "cba"


@pytest.mark.parametrize("index, expected", [(0, "bpqr"), (1, "pbqr"), (3, "pqrb"), (50, "pqrb")])
def test_across_columns(conn, board, index, expected):
    moved = move(conn, board, "b", "proposal", index)
    assert column(conn, "proposal") == expected
    assert column(conn, "new") == "ac"
    assert (moved["stage"], moved["probability"]) == ("proposal", 40)


def test_into_an_empty_column(conn, board):
    move(conn, board, "a", "negotiation", 5)
    assert column(conn, "negotiation") == "a"


def test_lost_reason_saved(conn, board):
    moved = move(conn, board, "q", "lost", 0, lost_reason=" Chose a cheaper vendor ")
    assert moved["lost_reason"] == "Chose a cheaper vendor"
    skipped = move(conn, board, "r", "lost", 0)
    assert skipped["lost_reason"] == ""


def test_moving_within_a_column_adds_no_entry(conn, board):
    move(conn, board, "c", "new", 0)
    count = conn.scalar(
        select(db.activities.c.id).where(
            db.activities.c.deal_id == board["c"], db.activities.c.from_stage.is_not(None)
        )
    )
    assert count is None


def test_one_transaction(test_db, monkeypatch):
    from conftest import Build

    with test_db.begin() as conn:
        b = Build(conn)
        org = b.org()
        ids = [b.deal(org, name=n)["id"] for n in "abc"]

    def boom(*_args, **_kwargs):
        raise RuntimeError("disk full")

    monkeypatch.setattr(svc, "_record_stage_change", boom)
    with pytest.raises(RuntimeError), test_db.begin() as conn:
        svc.move_deal(conn, ids[0], DealMove(stage="won", index=0))

    with test_db.connect() as conn:
        assert column(conn, "new") == "abc"
        assert column(conn, "won") == ""
