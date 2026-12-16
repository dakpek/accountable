"""Organizations: CRUD and the delete cascade (R22)."""

from sqlalchemy import Connection, delete, func, insert, or_, select, update

from accountable import clock
from accountable.db import activities, contacts, deals, inserted_id, organizations
from accountable.schemas import OrganizationIn
from accountable.services.queries import (
    contact_select,
    deal_select,
    get_organization_row,
    organization_select,
    rows,
    stage_order,
)


def list_organizations(conn: Connection) -> list[dict]:
    return rows(conn, organization_select().order_by(func.lower(organizations.c.name)))


def get_organization(conn: Connection, organization_id: int) -> dict:
    org = get_organization_row(conn, organization_id)
    org["contacts"] = rows(
        conn,
        contact_select()
        .where(contacts.c.organization_id == organization_id)
        .order_by(func.lower(contacts.c.name)),
    )
    org["deals"] = rows(
        conn,
        deal_select()
        .where(deals.c.organization_id == organization_id)
        .order_by(stage_order(), deals.c.close_date),
    )
    return org


def create_organization(conn: Connection, data: OrganizationIn) -> dict:
    now = clock.now()
    new_id = inserted_id(
        conn.execute(
            insert(organizations).values(**data.model_dump(), created_at=now, updated_at=now)
        )
    )
    return get_organization_row(conn, new_id)


def update_organization(conn: Connection, organization_id: int, data: OrganizationIn) -> dict:
    get_organization_row(conn, organization_id)
    conn.execute(
        update(organizations)
        .where(organizations.c.id == organization_id)
        .values(**data.model_dump(), updated_at=clock.now())
    )
    return get_organization_row(conn, organization_id)


def _linked(conn: Connection, organization_id: int) -> tuple[list[int], list[int], list[int]]:
    contact_ids = list(
        conn.scalars(select(contacts.c.id).where(contacts.c.organization_id == organization_id))
    )
    deal_ids = list(
        conn.scalars(select(deals.c.id).where(deals.c.organization_id == organization_id))
    )
    activity_ids = list(
        conn.scalars(
            select(activities.c.id).where(
                or_(activities.c.contact_id.in_(contact_ids), activities.c.deal_id.in_(deal_ids))
            )
        )
    )
    return contact_ids, deal_ids, activity_ids


def delete_impact(conn: Connection, organization_id: int) -> dict:
    get_organization_row(conn, organization_id)
    contact_ids, deal_ids, activity_ids = _linked(conn, organization_id)
    return {"contacts": len(contact_ids), "deals": len(deal_ids), "activities": len(activity_ids)}


def delete_organization(conn: Connection, organization_id: int) -> None:
    from accountable.services.deals import renumber_stages

    get_organization_row(conn, organization_id)
    contact_ids, deal_ids, activity_ids = _linked(conn, organization_id)
    stages = set(conn.scalars(select(deals.c.stage).where(deals.c.id.in_(deal_ids))))
    conn.execute(delete(activities).where(activities.c.id.in_(activity_ids)))
    # Deals at other organizations can't have these contacts as main contact, but be safe.
    conn.execute(update(deals).where(deals.c.contact_id.in_(contact_ids)).values(contact_id=None))
    conn.execute(delete(deals).where(deals.c.id.in_(deal_ids)))
    conn.execute(delete(contacts).where(contacts.c.id.in_(contact_ids)))
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    renumber_stages(conn, stages)
