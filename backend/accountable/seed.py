"""Sample data (R45 to R49) and the reset command (decisions 2 and 3).

    npm run seed            back up the database, then load the sample data
    npm run seed -- --empty back up the database, then empty it

The generator uses a fixed random seed and dates relative to today, so each reset
gives the same data shifted to the day it runs.
"""

import argparse
import random
import shutil
import sys
from datetime import date, datetime, time, timedelta
from pathlib import Path
from typing import Any

from sqlalchemy import Connection, insert

from accountable import clock
from accountable.db import (
    activities,
    contacts,
    create_tables,
    db_path,
    deals,
    dispose_engines,
    get_engine,
    metadata,
    organizations,
)
from accountable.stages import (
    CLOSED_STAGES,
    DEFAULT_PROBABILITY,
    FUNNEL_STAGES,
    OPEN_STAGES,
    stage_change_text,
)

RANDOM_SEED = 20261215

Row = dict[str, Any]
Lifetime = tuple[datetime, datetime]  # when a deal was created, and its last stage change

ORGANIZATIONS = [
    ("Northgate Logistics", "Logistics", "northgate"),
    ("Brightwater Health", "Healthcare", "brightwater"),
    ("Juniper & Pine", "Retail", "juniperpine"),
    ("Kestrel Capital", "Finance", "kestrel"),
    ("Ferrous Works", "Manufacturing", "ferrous"),
    ("Marlowe Retail", "Retail", "marlowe"),
    ("Tidewater Freight", "Logistics", "tidewater"),
    ("Cedar Lane Clinics", "Healthcare", "cedarlane"),
    ("Atlas Fabrication", "Manufacturing", "atlasfab"),
    ("Lumen Software", "Software", "lumen"),
    ("Ridgeview Bank", "Finance", "ridgeview"),
    ("Halcyon Studios", "Media", "halcyon"),
    ("Orchard Foods", "Food and drink", "orchardfoods"),
    ("Quarry Labs", "Software", "quarrylabs"),
    ("Saltmarsh Energy", "Energy", "saltmarsh"),
]

NOTES = [
    "Family-owned, growing fast. Prefers calls to email.",
    "Long buying cycle. Finance signs off on anything over $50,000 USD.",
    "Met at the regional trade show in spring.",
    "Two sites, planning a third next year.",
    "Procurement runs a yearly review in March.",
    "",
]

FIRST = [
    "Priya",
    "Marcus",
    "Dana",
    "Tom",
    "Helen",
    "Amir",
    "Sofia",
    "Liam",
    "Grace",
    "Ken",
    "Ruth",
    "Jonas",
    "Mei",
    "Owen",
    "Clara",
    "Ravi",
    "Nina",
    "Paul",
    "Ines",
    "Sam",
    "Leah",
    "Hugo",
    "Asha",
    "Ben",
    "Yara",
    "Felix",
    "Joan",
    "Theo",
    "Maya",
    "Victor",
    "Elena",
    "Kofi",
    "Rosa",
    "Dmitri",
    "Alice",
    "Tariq",
    "Hana",
    "Luke",
    "Zoe",
    "Arjun",
]
LAST = [
    "Raman",
    "Ohene",
    "Whitfield",
    "Lindqvist",
    "Brooks",
    "Khan",
    "Moreau",
    "Carter",
    "Okafor",
    "Tanaka",
    "Ellis",
    "Berg",
    "Chen",
    "Davies",
    "Novak",
    "Iyer",
    "Petrova",
    "Hughes",
    "Silva",
    "Baker",
    "Stein",
    "Laurent",
    "Mensah",
    "Clarke",
    "Haddad",
    "Wagner",
    "Price",
    "Sato",
    "Fischer",
    "Reyes",
    "Costa",
    "Asante",
    "Murphy",
    "Volkov",
    "Grant",
    "Aziz",
    "Kimura",
    "Webb",
    "Hart",
    "Nair",
]
TITLES = [
    "Operations Director",
    "Head of IT",
    "Finance Manager",
    "Chief Executive",
    "Procurement Lead",
    "Practice Manager",
    "Store Operations Manager",
    "Plant Manager",
    "Head of Sales",
    "Chief Technology Officer",
    "Office Manager",
    "Logistics Coordinator",
    "Project Manager",
    "Chief Financial Officer",
]

DEAL_NAMES = [
    "Analytics rollout",
    "Clinic scheduling pilot",
    "Point of sale upgrade",
    "Data warehouse",
    "Line sensors",
    "Loyalty app",
    "Fleet tracking",
    "Patient portal",
    "ERP integration",
    "Risk reports",
    "Store analytics",
    "Warehouse automation",
    "Billing migration",
    "Supplier portal",
    "Compliance suite",
    "Enterprise licence",
    "Route planning",
    "Support renewal",
    "Inventory sync",
    "Support plan",
    "Training package",
    "Kiosk rollout",
    "Mobile app",
    "Security review",
    "Cloud backup",
    "Payroll integration",
    "Customer portal",
    "Quality dashboards",
    "Network refresh",
    "Reporting pack",
    "Field service app",
    "Asset tracking",
    "Recipe costing",
    "Media library",
    "Energy monitoring",
    "Help desk setup",
]

LOST_REASONS = [
    "Chose a cheaper vendor",
    "Budget moved to next year",
    "Went with their current supplier",
    "Project cancelled",
    "No decision made",
    "",
]

DESCRIPTIONS = {
    "note": [
        "Budget approved for Q1, wants a phased start",
        "Prefers a short pilot before signing",
        "New finance lead starts next month",
        "Asked for references from a similar company",
        "Legal review takes about two weeks there",
        "Interested in the reporting add-on",
        "Decision moved to the next board meeting",
        "Current contract with their supplier ends in March",
    ],
    "call": [
        "Talked through the rollout timeline",
        "Call back about the security review",
        "Walked through pricing options",
        "Confirm demo time",
        "Check in after the trial",
        "Discussed the support terms",
        "Intro call with the operations team",
        "Agreed next steps for the pilot",
    ],
    "email": [
        "Sent the revised statement of work",
        "Send revised pricing",
        "Send contract draft",
        "Shared the case study they asked for",
        "Sent the onboarding plan",
        "Followed up on the open questions",
        "Sent the meeting notes",
        "Sent the renewal quote",
    ],
}


def _slug(name: str) -> str:
    return name.lower()


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute))


def _month_start(today: date, months_back: int) -> date:
    year, month = today.year, today.month - months_back
    while month < 1:
        month += 12
        year -= 1
    return date(year, month, 1)


def _random_day_in_month(rng: random.Random, start: date, today: date) -> date:
    next_month = date(start.year + (start.month == 12), start.month % 12 + 1, 1)
    last = min(next_month - timedelta(days=1), today)
    return start + timedelta(days=rng.randint(0, (last - start).days))


def _not_future(rng: random.Random, now: datetime, moment: datetime) -> datetime:
    return moment if moment <= now else now - timedelta(minutes=rng.randint(20, 240))


def _organization_rows() -> list[Row]:
    return [
        {
            "id": i,
            "name": name,
            "industry": industry,
            "website": f"https://{domain}.example.com",
            "notes": NOTES[i % len(NOTES)],
        }
        for i, (name, industry, domain) in enumerate(ORGANIZATIONS, start=1)
    ]


def _contact_rows(rng: random.Random) -> list[Row]:
    """40 contacts, two of them freelancers with no organization."""
    statuses = ["lead"] * 14 + ["qualified"] * 13 + ["customer"] * 13
    rng.shuffle(statuses)
    people = []
    for i in range(40):
        first, last = FIRST[i], LAST[(i * 7) % len(LAST)]
        organization_id, domain, job_title = None, "example.com", "Independent consultant"
        if i < 38:
            index = i % len(ORGANIZATIONS)
            organization_id = index + 1
            domain = f"{ORGANIZATIONS[index][2]}.example.com"
            job_title = TITLES[i % len(TITLES)]
        people.append(
            {
                "id": i + 1,
                "name": f"{first} {last}",
                "email": f"{first.lower()}.{last.lower()}@{domain}",
                "phone": f"+1 555 {rng.randint(100, 999)} {rng.randint(1000, 9999)}",
                "job_title": job_title,
                "organization_id": organization_id,
                "status": statuses[i],
            }
        )
    return people


def _deal_plans(rng: random.Random, today: date) -> list[tuple[str, date]]:
    """Stages and close dates: won and lost in each of the last 12 months (more won), the
    rest open."""
    plans = []
    for back in range(12):
        start = _month_start(today, back)
        won_count = 2 if back == 0 else 1
        for stage in ["won"] * won_count + ["lost"]:
            plans.append((stage, _random_day_in_month(rng, start, today)))
    open_stages = ["new"] * 3 + ["qualified"] * 3 + ["proposal"] * 3 + ["negotiation"] * 2
    late_slots = {1, 5, 8}
    for i, stage in enumerate(open_stages):
        close = (
            today - timedelta(days=rng.randint(3, 20))
            if i in late_slots
            else today + timedelta(days=rng.randint(6, 88))
        )
        plans.append((stage, close))
    return plans


def _deal_path(
    rng: random.Random, today: date, stage: str, close: date
) -> tuple[Lifetime, list[str]]:
    """When the deal was created and last changed stage, and the stages it went through."""
    if stage in CLOSED_STAGES:
        end = _at(close, rng.randint(9, 17), rng.choice([0, 15, 30, 45]))
        created = end - timedelta(days=rng.randint(30, 100))
        furthest = "won" if stage == "won" else rng.choice(OPEN_STAGES)
    else:
        created = _at(today - timedelta(days=rng.randint(12, 90)), 9)
        end = _at(today - timedelta(days=rng.randint(0, 6)), rng.randint(9, 16))
        furthest = stage
    path = list(FUNNEL_STAGES[: FUNNEL_STAGES.index(furthest) + 1])
    if stage == "lost":
        path.append("lost")
    return (created, end), path


def _stage_change_rows(
    rng: random.Random, now: datetime, deal_id: int, lifetime: Lifetime, path: list[str]
) -> list[Row]:
    created, end = lifetime
    span = (end - created) / max(len(path) - 1, 1)
    changes = []
    for step, to_stage in enumerate(path):
        from_stage = path[step - 1] if step else None
        moment = created + span * step if step < len(path) - 1 else end
        changes.append(
            {
                "type": "stage_change",
                "contact_id": None,
                "deal_id": deal_id,
                "description": stage_change_text(from_stage, to_stage),
                "occurred_at": _not_future(rng, now, moment),
                "follow_up_date": None,
                "done": False,
                "from_stage": from_stage,
                "to_stage": to_stage,
            }
        )
    return changes


def _probability(rng: random.Random, stage: str) -> int:
    """The stage's default, raised by hand on a few open deals."""
    probability = DEFAULT_PROBABILITY[stage]
    if stage in OPEN_STAGES and rng.random() < 0.15:
        probability = min(95, probability + rng.choice([5, 10, 15]))
    return probability


def _deal_rows(
    rng: random.Random, today: date, now: datetime, people: list[Row]
) -> tuple[list[Row], list[Row], dict[int, Lifetime]]:
    """The deals, their stage changes, and when each deal was open."""
    plans = _deal_plans(rng, today)
    names = DEAL_NAMES[:]
    rng.shuffle(names)
    deal_rows, stage_changes, lifetimes = [], [], {}
    for deal_id, (stage, close) in enumerate(plans, start=1):
        organization_id = rng.randrange(len(ORGANIZATIONS)) + 1
        candidates = [p["id"] for p in people if p["organization_id"] == organization_id]
        contact_id = rng.choice(candidates) if candidates and rng.random() < 0.85 else None
        value = rng.randrange(40, 300) * 500
        lifetimes[deal_id], path = _deal_path(rng, today, stage, close)
        stage_changes += _stage_change_rows(rng, now, deal_id, lifetimes[deal_id], path)
        deal_rows.append(
            {
                "id": deal_id,
                "name": names[(deal_id - 1) % len(names)],
                "organization_id": organization_id,
                "contact_id": contact_id,
                "stage": stage,
                "value": value,
                "probability": _probability(rng, stage),
                "close_date": close,
                "lost_reason": rng.choice(LOST_REASONS) if stage == "lost" else "",
                "position": 0,
                "created_at": lifetimes[deal_id][0],
            }
        )
    _set_positions(deal_rows)
    return deal_rows, stage_changes, lifetimes


def _set_positions(deal_rows: list[Row]) -> None:
    for stage in {d["stage"] for d in deal_rows}:
        column = sorted(
            (d for d in deal_rows if d["stage"] == stage), key=lambda d: (d["close_date"], d["id"])
        )
        if stage not in OPEN_STAGES:
            column.reverse()  # newest closed deals at the top
        for position, d in enumerate(column):
            d["position"] = position


def _past_moment(
    rng: random.Random, today: date, deal: Row, lifetime: Lifetime, recent: bool
) -> datetime:
    """When an activity without a follow-up happened."""
    days_back = rng.choice([0, 0, 1, 1, 2]) if recent else rng.randint(2, 75)
    occurred = _at(
        today - timedelta(days=days_back),
        rng.randint(8, 18),
        rng.choice([0, 10, 20, 30, 40, 50]),
    )
    if deal["stage"] in OPEN_STAGES:
        return occurred
    # Work on a closed deal happened while it was open.
    created, end = lifetime
    moment = created + (end - created) * rng.uniform(0.1, 0.95)
    return moment.replace(minute=moment.minute // 10 * 10, second=0, microsecond=0)


def _activity_link(rng: random.Random, deal: Row) -> Row:
    """Most activities link to the deal and its contact, and some to only one of them."""
    contact_id = deal["contact_id"]
    roll = rng.random()
    if contact_id is None or roll < 0.15:
        return {"deal_id": deal["id"], "contact_id": None}
    if roll < 0.35:
        return {"deal_id": None, "contact_id": contact_id}
    return {"deal_id": deal["id"], "contact_id": contact_id}


def _activity_rows(
    rng: random.Random,
    today: date,
    now: datetime,
    deal_rows: list[Row],
    lifetimes: dict[int, Lifetime],
) -> list[Row]:
    """80 notes, calls and emails, with follow-ups in every state."""
    # Days from today, and whether it's done: overdue, today, upcoming, later, then done.
    follow_ups = [(days, False) for days in (-1, -3, -6, 0, 0, 1, 3, 5, 8, 12, 21)]
    follow_ups += [(days, True) for days in (-2, -5, -9, -15)]
    open_deals = [d for d in deal_rows if d["stage"] in OPEN_STAGES]
    types = ["note"] * 26 + ["call"] * 27 + ["email"] * 27
    rng.shuffle(types)
    activity_rows = []
    for i, kind in enumerate(types):
        if i < len(follow_ups):
            offset, done = follow_ups[i]
            follow_up_date = today + timedelta(days=offset)
            deal = open_deals[i % len(open_deals)]
            occurred = _at(
                min(follow_up_date, today) - timedelta(days=rng.randint(2, 10)), rng.randint(9, 17)
            )
        else:
            follow_up_date, done = None, False
            recent = i < 26
            deal = rng.choice(open_deals if recent else deal_rows)
            occurred = _past_moment(rng, today, deal, lifetimes[deal["id"]], recent)
        occurred = _not_future(rng, now, occurred)
        activity_rows.append(
            {
                "type": kind,
                **_activity_link(rng, deal),
                "description": rng.choice(DESCRIPTIONS[kind]),
                "occurred_at": occurred,
                "follow_up_date": follow_up_date,
                "done": done,
                "from_stage": None,
                "to_stage": None,
            }
        )
    return activity_rows


def generate(today: date | None = None, now: datetime | None = None) -> dict[str, list[Row]]:
    """Build the sample data as plain rows, with ids, ready to insert."""
    today = today or clock.today()
    now = now or clock.now()
    # One generator for everything, so the order of these calls decides the data.
    rng = random.Random(RANDOM_SEED)
    people = _contact_rows(rng)
    deal_rows, stage_changes, lifetimes = _deal_rows(rng, today, now, people)
    activity_rows = _activity_rows(rng, today, now, deal_rows, lifetimes)
    # A few activities with freelancers, who have no deals.
    for p in people[38:]:
        activity = activity_rows[-1 - p["id"] % 5]
        activity["contact_id"] = p["id"]
        activity["deal_id"] = None
    return {
        "organizations": _organization_rows(),
        "contacts": people,
        "deals": deal_rows,
        "activities": activity_rows + stage_changes,
    }


def load_sample_data(
    conn: Connection, today: date | None = None, now: datetime | None = None
) -> dict[str, int]:
    data = generate(today, now)
    stamp = now or clock.now()
    for table, rows in (
        (organizations, data["organizations"]),
        (contacts, data["contacts"]),
        (deals, data["deals"]),
        (activities, data["activities"]),
    ):
        filled = [{"created_at": stamp, "updated_at": stamp} | row for row in rows]
        conn.execute(insert(table), filled)
    return {name: len(rows) for name, rows in data.items()}


def reset(conn: Connection, empty: bool = False) -> dict[str, int] | None:
    metadata.drop_all(conn)
    metadata.create_all(conn)
    return None if empty else load_sample_data(conn)


def backup(path: Path) -> Path | None:
    """Copy the database file to backups/ next to it, with a timestamp in the name."""
    if not path.exists():
        return None
    folder = path.parent / "backups"
    folder.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    target = folder / f"{path.stem}-{stamp}{path.suffix}"
    counter = 1
    while target.exists():
        counter += 1
        target = folder / f"{path.stem}-{stamp}-{counter}{path.suffix}"
    shutil.copy2(path, target)
    return target


def prepare_database() -> None:
    """On startup: create the tables, and load the sample data into a new database (R45)."""
    is_new = not db_path().exists()
    engine = get_engine()
    if is_new:
        with engine.begin() as conn:
            reset(conn)
    else:
        create_tables(engine)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Reset the Accountable database.")
    parser.add_argument(
        "--empty", action="store_true", help="reset to an empty database instead of the sample data"
    )
    args = parser.parse_args(argv)

    path = db_path()
    dispose_engines()
    saved = backup(path)
    if saved:
        print(f"Backed up the current database to {saved}")
    with get_engine().begin() as conn:
        counts = reset(conn, empty=args.empty)
    dispose_engines()
    if counts is None:
        print(f"Reset {path} to an empty database.")
    else:
        print(
            f"Loaded the sample data into {path}: {counts['organizations']} organizations, "
            f"{counts['contacts']} contacts, {counts['deals']} deals and {counts['activities']} activities "
            "(including stage changes)."
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
