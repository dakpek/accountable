"""Activities: notes, calls and emails, with follow-ups. Stage changes are read-only."""

from sqlalchemy import Connection, delete, insert, select, update

from accountable import clock
from accountable.db import activities, contacts, deals, inserted_id
from accountable.errors import Conflict, Invalid
from accountable.schemas import ActivityIn
from accountable.services.queries import activity_select, get_activity_row, newest_first, rows


def list_activities(conn: Connection) -> list[dict]:
    return rows(conn, newest_first(activity_select()))


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    return rows(conn, newest_first(activity_select().where(activities.c.contact_id == contact_id)))


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    return rows(conn, newest_first(activity_select().where(activities.c.deal_id == deal_id)))


def _check_links(conn: Connection, data: ActivityIn) -> None:
    if (
        data.contact_id is not None
        and conn.scalar(select(contacts.c.id).where(contacts.c.id == data.contact_id)) is None
    ):
        raise Invalid("Choose a contact who exists")
    if (
        data.deal_id is not None
        and conn.scalar(select(deals.c.id).where(deals.c.id == data.deal_id)) is None
    ):
        raise Invalid("Choose a deal that exists")


def _editable(conn: Connection, activity_id: int) -> dict:
    current = get_activity_row(conn, activity_id)
    if current["type"] == "stage_change":
        raise Conflict("Stage changes can't be edited or deleted.")
    return current


def _values(data: ActivityIn) -> dict:
    return {
        "type": data.type,
        "contact_id": data.contact_id,
        "deal_id": data.deal_id,
        "description": data.description,
        "occurred_at": data.occurred_at or clock.now(),
        "follow_up_date": data.follow_up_date,
        "done": data.done if data.follow_up_date else False,
    }


def create_activity(conn: Connection, data: ActivityIn) -> dict:
    _check_links(conn, data)
    now = clock.now()
    new_id = inserted_id(
        conn.execute(insert(activities).values(**_values(data), created_at=now, updated_at=now))
    )
    return get_activity_row(conn, new_id)


def update_activity(conn: Connection, activity_id: int, data: ActivityIn) -> dict:
    _editable(conn, activity_id)
    _check_links(conn, data)
    conn.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(**_values(data), updated_at=clock.now())
    )
    return get_activity_row(conn, activity_id)


def delete_activity(conn: Connection, activity_id: int) -> None:
    _editable(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


def set_done(conn: Connection, activity_id: int, done: bool) -> dict:
    current = _editable(conn, activity_id)
    if current["follow_up_date"] is None:
        raise Invalid("Only a follow-up can be marked done")
    conn.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(done=done, updated_at=clock.now())
    )
    return get_activity_row(conn, activity_id)
