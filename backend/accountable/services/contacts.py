"""Contacts: CRUD, blocked delete (R23), blocked organization change (decision 6)."""

from sqlalchemy import Connection, and_, delete, func, insert, select, update

from accountable import clock
from accountable.db import activities, contacts, deals, inserted_id, organizations
from accountable.errors import Conflict, Invalid
from accountable.schemas import ContactIn
from accountable.services.queries import (
    activity_select,
    contact_select,
    deal_select,
    get_contact_row,
    get_organization_row,
    newest_first,
    rows,
    stage_order,
)


def list_contacts(conn: Connection) -> list[dict]:
    return rows(conn, contact_select().order_by(func.lower(contacts.c.name)))


def get_contact(conn: Connection, contact_id: int) -> dict:
    contact = get_contact_row(conn, contact_id)
    contact["organization"] = (
        get_organization_row(conn, contact["organization_id"])
        if contact["organization_id"]
        else None
    )
    contact["deals"] = rows(
        conn,
        deal_select()
        .where(deals.c.contact_id == contact_id)
        .order_by(stage_order(), deals.c.close_date),
    )
    contact["timeline"] = rows(
        conn, newest_first(activity_select().where(activities.c.contact_id == contact_id))
    )
    return contact


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    exists = conn.scalar(select(organizations.c.id).where(organizations.c.id == organization_id))
    if exists is None:
        raise Invalid("Choose an organization that exists")


def _deal_refs(conn: Connection, condition) -> list[dict]:
    return rows(conn, select(deals.c.id, deals.c.name).where(condition).order_by(deals.c.name))


def _names(refs: list[dict]) -> str:
    names = [r["name"] for r in refs]
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]


def create_contact(conn: Connection, data: ContactIn) -> dict:
    _check_organization(conn, data.organization_id)
    now = clock.now()
    new_id = inserted_id(
        conn.execute(insert(contacts).values(**data.model_dump(), created_at=now, updated_at=now))
    )
    return get_contact_row(conn, new_id)


def update_contact(conn: Connection, contact_id: int, data: ContactIn) -> dict:
    current = get_contact_row(conn, contact_id)
    _check_organization(conn, data.organization_id)
    if data.organization_id != current["organization_id"]:
        blocking = _deal_refs(
            conn,
            and_(
                deals.c.contact_id == contact_id,
                deals.c.organization_id != data.organization_id
                if data.organization_id is not None
                else deals.c.id.is_not(None),
            ),
        )
        if blocking:
            raise Conflict(
                f"{current['name']} is the main contact on {_names(blocking)}. "
                "Give those deals another contact before changing the organization.",
                blocking_deals=blocking,
            )
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(**data.model_dump(), updated_at=clock.now())
    )
    return get_contact_row(conn, contact_id)


def delete_impact(conn: Connection, contact_id: int) -> dict:
    get_contact_row(conn, contact_id)
    blocking = _deal_refs(conn, deals.c.contact_id == contact_id)
    count = conn.scalar(
        select(func.count()).where(
            activities.c.contact_id == contact_id, activities.c.deal_id.is_(None)
        )
    )
    return {"blocking_deals": blocking, "activities": count}


def delete_contact(conn: Connection, contact_id: int) -> None:
    current = get_contact_row(conn, contact_id)
    blocking = _deal_refs(conn, deals.c.contact_id == contact_id)
    if blocking:
        raise Conflict(
            f"{current['name']} is the main contact on {_names(blocking)}. "
            "Give those deals another contact first.",
            blocking_deals=blocking,
        )
    conn.execute(
        delete(activities).where(
            activities.c.contact_id == contact_id, activities.c.deal_id.is_(None)
        )
    )
    conn.execute(
        update(activities).where(activities.c.contact_id == contact_id).values(contact_id=None)
    )
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
