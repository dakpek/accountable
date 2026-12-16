"""All the dashboard figures (R37 to R44), computed from the database for a given day."""

from datetime import date, timedelta

from sqlalchemy import Connection, select

from accountable.db import activities, deals
from accountable.services.queries import activity_select, newest_first, rows
from accountable.stages import FUNNEL_STAGES, OPEN_STAGES, funnel_rank

MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def _month_start(day: date, months_back: int = 0) -> date:
    index = day.year * 12 + day.month - 1 - months_back
    return date(index // 12, index % 12 + 1, 1)


def _expected(value: int, probability: int) -> float:
    return value * probability / 100


def last_12_months(all_deals: list[dict], today: date) -> list[dict]:
    months = []
    for back in range(11, -1, -1):
        start = _month_start(today, back)
        key = (start.year, start.month)
        closed = [d for d in all_deals if (d["close_date"].year, d["close_date"].month) == key]
        won = [d for d in closed if d["stage"] == "won"]
        months.append(
            {
                "month": f"{start.year}-{start.month:02d}",
                "label": MONTH_LABELS[start.month - 1],
                "revenue": sum(d["value"] for d in won),
                "won": len(won),
                "lost": sum(1 for d in closed if d["stage"] == "lost"),
                "current": back == 0,
            }
        )
    return months


def funnel(conn: Connection, all_deals: list[dict]) -> list[dict]:
    """Value of the deals that reached each stage at some point (decision 5)."""
    furthest = {d["id"]: funnel_rank(d["stage"]) for d in all_deals}
    history = conn.execute(
        select(activities.c.deal_id, activities.c.to_stage).where(
            activities.c.type == "stage_change"
        )
    )
    for deal_id, to_stage in history:
        if deal_id in furthest and to_stage:
            furthest[deal_id] = max(furthest[deal_id], funnel_rank(to_stage))
    result = []
    for rank, stage in enumerate(FUNNEL_STAGES):
        reached = [d for d in all_deals if furthest[d["id"]] >= rank]
        result.append(
            {"stage": stage, "value": sum(d["value"] for d in reached), "count": len(reached)}
        )
    return result


def follow_ups(conn: Connection, today: date) -> dict:
    pending = rows(
        conn,
        activity_select()
        .where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        .order_by(activities.c.follow_up_date, activities.c.id),
    )
    horizon = today + timedelta(days=14)
    return {
        "overdue": [a for a in pending if a["follow_up_date"] < today],
        "today": [a for a in pending if a["follow_up_date"] == today],
        "upcoming": [a for a in pending if today < a["follow_up_date"] <= horizon],
    }


def get_dashboard(conn: Connection, today: date) -> dict:
    all_deals = rows(
        conn,
        select(deals.c.id, deals.c.stage, deals.c.value, deals.c.probability, deals.c.close_date),
    )
    open_deals = [d for d in all_deals if d["stage"] in OPEN_STAGES]
    months = last_12_months(all_deals, today)
    this_month, last_month = months[-1], months[-2]
    window_start = _month_start(today, 11)
    in_window = [d for d in all_deals if window_start <= d["close_date"] <= today]
    won_12 = sum(1 for d in in_window if d["stage"] == "won")
    lost_12 = sum(1 for d in in_window if d["stage"] == "lost")
    tasks = follow_ups(conn, today)

    change = None
    if last_month["revenue"]:
        change = round(
            (this_month["revenue"] - last_month["revenue"]) / last_month["revenue"] * 100
        )

    return {
        "today": today,
        "summary": {
            "won_count": this_month["won"],
            "won_value": this_month["revenue"],
            "open_count": len(open_deals),
            "open_value": sum(d["value"] for d in open_deals),
            "expected_revenue": round(
                sum(_expected(d["value"], d["probability"]) for d in open_deals)
            ),
            "overdue_follow_ups": len(tasks["overdue"]),
        },
        "facts": {
            "win_rate": round(won_12 / (won_12 + lost_12) * 100) if won_12 + lost_12 else None,
            "won_12_months": won_12,
            "lost_12_months": lost_12,
            "change_on_last_month": change,
            "last_month_label": last_month["label"],
            "late_deals": sum(1 for d in open_deals if d["close_date"] < today),
        },
        "months": months,
        "funnel": funnel(conn, all_deals),
        "pipeline": [
            {
                "stage": stage,
                "count": sum(1 for d in open_deals if d["stage"] == stage),
                "value": sum(d["value"] for d in open_deals if d["stage"] == stage),
                "expected_revenue": round(
                    sum(
                        _expected(d["value"], d["probability"])
                        for d in open_deals
                        if d["stage"] == stage
                    )
                ),
            }
            for stage in OPEN_STAGES
        ],
        "follow_ups": tasks,
        "recent": rows(conn, newest_first(activity_select()).limit(10)),
    }
