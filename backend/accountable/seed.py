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
from accountable.stages import DEFAULT_PROBABILITY, FUNNEL_STAGES, OPEN_STAGES, stage_change_text

RANDOM_SEED = 20261215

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
    "Priya", "Marcus", "Dana", "Tom", "Helen", "Amir", "Sofia", "Liam", "Grace", "Ken",
    "Ruth", "Jonas", "Mei", "Owen", "Clara", "Ravi", "Nina", "Paul", "Ines", "Sam",
    "Leah", "Hugo", "Asha", "Ben", "Yara", "Felix", "Joan", "Theo", "Maya", "Victor",
    "Elena", "Kofi", "Rosa", "Dmitri", "Alice", "Tariq", "Hana", "Luke", "Zoe", "Arjun",
]
LAST = [
    "Raman", "Ohene", "Whitfield", "Lindqvist", "Brooks", "Khan", "Moreau", "Carter", "Okafor", "Tanaka",
    "Ellis", "Berg", "Chen", "Davies", "Novak", "Iyer", "Petrova", "Hughes", "Silva", "Baker",
    "Stein", "Laurent", "Mensah", "Clarke", "Haddad", "Wagner", "Price", "Sato", "Fischer", "Reyes",
    "Costa", "Asante", "Murphy", "Volkov", "Grant", "Aziz", "Kimura", "Webb", "Hart", "Nair",
]
TITLES = [
    "Operations Director", "Head of IT", "Finance Manager", "Chief Executive", "Procurement Lead",
    "Practice Manager", "Store Operations Manager", "Plant Manager", "Head of Sales", "Chief Technology Officer",
    "Office Manager", "Logistics Coordinator", "Project Manager", "Chief Financial Officer",
]

DEAL_NAMES = [
    "Analytics rollout", "Clinic scheduling pilot", "Point of sale upgrade", "Data warehouse", "Line sensors",
    "Loyalty app", "Fleet tracking", "Patient portal", "ERP integration", "Risk reports",
    "Store analytics", "Warehouse automation", "Billing migration", "Supplier portal", "Compliance suite",
    "Enterprise licence", "Route planning", "Support renewal", "Inventory sync", "Support plan",
    "Training package", "Kiosk rollout", "Mobile app", "Security review", "Cloud backup",
    "Payroll integration", "Customer portal", "Quality dashboards", "Network refresh", "Reporting pack",
    "Field service app", "Asset tracking", "Recipe costing", "Media library", "Energy monitoring",
    "Help desk setup",
]

LOST_REASONS = [
    "Chose a cheaper vendor", "Budget moved to next year", "Went with their current supplier",
    "Project cancelled", "No decision made", "",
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


def generate(today: date | None = None, now: datetime | None = None) -> dict[str, list[dict]]:
    """Build the sample data as plain rows, with ids, ready to insert."""
    today = today or clock.today()
    now = now or clock.now()
    rng = random.Random(RANDOM_SEED)

    def not_future(moment: datetime) -> datetime:
        return moment if moment <= now else now - timedelta(minutes=rng.randint(20, 240))

    # Organizations
    orgs = []
    for i, (name, industry, domain) in enumerate(ORGANIZATIONS, start=1):
        orgs.append(
            {
                "id": i,
                "name": name,
                "industry": industry,
                "website": f"https://{domain}.example.com",
                "notes": NOTES[i % len(NOTES)],
                "domain": domain,
            }
        )

    # Contacts: 40, two of them freelancers with no organization.
    statuses = ["lead"] * 14 + ["qualified"] * 13 + ["customer"] * 13
    rng.shuffle(statuses)
    people = []
    for i in range(40):
        first, last = FIRST[i], LAST[(i * 7) % len(LAST)]
        org = orgs[i % len(orgs)] if i < 38 else None
        domain = f"{org['domain']}.example.com" if org else "example.com"
        people.append(
            {
                "id": i + 1,
                "name": f"{first} {last}",
                "email": f"{first.lower()}.{last.lower()}@{domain}",
                "phone": f"+1 555 {rng.randint(100, 999)} {rng.randint(1000, 9999)}",
                "job_title": TITLES[i % len(TITLES)] if org else "Independent consultant",
                "organization_id": org["id"] if org else None,
                "status": statuses[i],
            }
        )
    by_org: dict[int, list[dict]] = {}
    for p in people:
        if p["organization_id"]:
            by_org.setdefault(p["organization_id"], []).append(p)

    # Deals: won and lost in each of the last 12 months (more won), the rest open.
    plans: list[dict] = []
    for back in range(12):
        start = _month_start(today, back)
        won_count = 2 if back == 0 else 1
        for _ in range(won_count):
            plans.append({"stage": "won", "close": _random_day_in_month(rng, start, today)})
        plans.append({"stage": "lost", "close": _random_day_in_month(rng, start, today)})
    open_stages = ["new"] * 3 + ["qualified"] * 3 + ["proposal"] * 3 + ["negotiation"] * 2
    late_slots = {1, 5, 8}
    for i, stage in enumerate(open_stages):
        close = today - timedelta(days=rng.randint(3, 20)) if i in late_slots else today + timedelta(days=rng.randint(6, 88))
        plans.append({"stage": stage, "close": close})

    names = DEAL_NAMES[:]
    rng.shuffle(names)
    deal_rows, history, lifetimes = [], [], {}
    for i, plan in enumerate(plans):
        org = orgs[rng.randrange(len(orgs))]
        candidates = by_org.get(org["id"], [])
        contact = rng.choice(candidates) if candidates and rng.random() < 0.85 else None
        stage = plan["stage"]
        value = rng.randrange(40, 300) * 500
        if stage in ("won", "lost"):
            end = _at(plan["close"], rng.randint(9, 17), rng.choice([0, 15, 30, 45]))
            created = end - timedelta(days=rng.randint(30, 100))
            furthest = "won" if stage == "won" else rng.choice(OPEN_STAGES)
        else:
            created = _at(today - timedelta(days=rng.randint(12, 90)), 9)
            end = _at(today - timedelta(days=rng.randint(0, 6)), rng.randint(9, 16))
            furthest = stage
        path = FUNNEL_STAGES[: FUNNEL_STAGES.index(furthest) + 1]
        if stage == "lost":
            path = path + ["lost"]
        span = (end - created) / max(len(path) - 1, 1)
        deal_id = i + 1
        lifetimes[deal_id] = (created, end)
        for step, to_stage in enumerate(path):
            moment = not_future(created + span * step if step < len(path) - 1 else end)
            history.append(
                {
                    "deal_id": deal_id,
                    "from_stage": path[step - 1] if step else None,
                    "to_stage": to_stage,
                    "occurred_at": moment,
                }
            )
        probability = DEFAULT_PROBABILITY[stage]
        if stage in OPEN_STAGES and rng.random() < 0.15:
            probability = min(95, probability + rng.choice([5, 10, 15]))
        deal_rows.append(
            {
                "id": deal_id,
                "name": names[i % len(names)],
                "organization_id": org["id"],
                "contact_id": contact["id"] if contact else None,
                "stage": stage,
                "value": value,
                "probability": probability,
                "close_date": plan["close"],
                "lost_reason": rng.choice(LOST_REASONS) if stage == "lost" else "",
                "position": 0,
                "created_at": created,
            }
        )
    for stage in set(d["stage"] for d in deal_rows):
        column = sorted((d for d in deal_rows if d["stage"] == stage), key=lambda d: (d["close_date"], d["id"]))
        if stage not in OPEN_STAGES:
            column.reverse()  # newest closed deals at the top
        for position, d in enumerate(column):
            d["position"] = position

    # Activities: 80 notes, calls and emails, with follow-ups in every state.
    follow_ups = (
        [("overdue", -d) for d in (1, 3, 6)]
        + [("today", 0)] * 2
        + [("upcoming", d) for d in (1, 3, 5, 8, 12)]
        + [("later", 21)]
        + [("done", -d) for d in (2, 5, 9, 15)]
    )
    open_deals = [d for d in deal_rows if d["stage"] in OPEN_STAGES]
    activity_rows = []
    types = ["note"] * 26 + ["call"] * 27 + ["email"] * 27
    rng.shuffle(types)
    for i, kind in enumerate(types):
        if i < len(follow_ups):
            state, offset = follow_ups[i]
            follow = today + timedelta(days=offset)
            deal = open_deals[i % len(open_deals)]
            occurred = _at(min(follow, today) - timedelta(days=rng.randint(2, 10)), rng.randint(9, 17))
            done = state == "done"
        else:
            follow, done = None, False
            recent = i < 26
            deal = rng.choice(open_deals if recent else deal_rows)
            days_back = rng.choice([0, 0, 1, 1, 2]) if recent else rng.randint(2, 75)
            occurred = _at(today - timedelta(days=days_back), rng.randint(8, 18), rng.choice([0, 10, 20, 30, 40, 50]))
            if deal["stage"] not in OPEN_STAGES:
                # Work on a closed deal happened while it was open.
                created, end = lifetimes[deal["id"]]
                moment = created + (end - created) * rng.uniform(0.1, 0.95)
                occurred = moment.replace(minute=moment.minute // 10 * 10, second=0, microsecond=0)
        occurred = not_future(occurred)
        contact_id = deal["contact_id"]
        roll = rng.random()
        if contact_id is None or roll < 0.15:
            link = {"deal_id": deal["id"], "contact_id": contact_id if roll >= 0.15 else None}
            if link["contact_id"] is None and link["deal_id"] is None:
                link["deal_id"] = deal["id"]
        elif roll < 0.35:
            link = {"deal_id": None, "contact_id": contact_id}
        else:
            link = {"deal_id": deal["id"], "contact_id": contact_id}
        activity_rows.append(
            {
                "type": kind,
                **link,
                "description": rng.choice(DESCRIPTIONS[kind]),
                "occurred_at": occurred,
                "follow_up_date": follow,
                "done": done,
                "from_stage": None,
                "to_stage": None,
            }
        )
    # A few activities with freelancers, who have no deals.
    for p in people[38:]:
        activity_rows[-1 - p["id"] % 5]["contact_id"] = p["id"]
        activity_rows[-1 - p["id"] % 5]["deal_id"] = None
    for h in history:
        activity_rows.append(
            {
                "type": "stage_change",
                "contact_id": None,
                "deal_id": h["deal_id"],
                "description": stage_change_text(h["from_stage"], h["to_stage"]),
                "occurred_at": h["occurred_at"],
                "follow_up_date": None,
                "done": False,
                "from_stage": h["from_stage"],
                "to_stage": h["to_stage"],
            }
        )

    for o in orgs:
        o.pop("domain")
    return {"organizations": orgs, "contacts": people, "deals": deal_rows, "activities": activity_rows}


def load_sample_data(conn: Connection, today: date | None = None, now: datetime | None = None) -> dict[str, int]:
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
    parser.add_argument("--empty", action="store_true", help="reset to an empty database instead of the sample data")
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
