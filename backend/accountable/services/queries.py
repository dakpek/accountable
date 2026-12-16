"""Shared read queries: records joined with the names of what they link to."""

from sqlalchemy import Connection, Select, and_, case, func, select

from accountable.db import activities, contacts, deals, organizations
from accountable.errors import NotFound
from accountable.stages import OPEN_STAGES

_org_for_contact = organizations.alias("contact_org")
_org_for_deal = organizations.alias("deal_org")
_contact_for_deal = contacts.alias("deal_contact")
_contact_for_activity = contacts.alias("activity_contact")
_deal_for_activity = deals.alias("activity_deal")


def organization_select() -> Select:
    contact_count = (
        select(func.count())
        .where(contacts.c.organization_id == organizations.c.id)
        .scalar_subquery()
    )
    open_deals = and_(deals.c.organization_id == organizations.c.id, deals.c.stage.in_(OPEN_STAGES))
    open_count = select(func.count()).where(open_deals).scalar_subquery()
    open_value = (
        select(func.coalesce(func.sum(deals.c.value), 0)).where(open_deals).scalar_subquery()
    )
    return select(
        organizations.c.id,
        organizations.c.name,
        organizations.c.website,
        organizations.c.industry,
        organizations.c.notes,
        contact_count.label("contact_count"),
        open_count.label("open_deal_count"),
        open_value.label("open_value"),
    )


def contact_select() -> Select:
    return select(
        contacts.c.id,
        contacts.c.name,
        contacts.c.email,
        contacts.c.phone,
        contacts.c.job_title,
        contacts.c.organization_id,
        _org_for_contact.c.name.label("organization_name"),
        contacts.c.status,
    ).select_from(
        contacts.outerjoin(_org_for_contact, contacts.c.organization_id == _org_for_contact.c.id)
    )


def deal_select() -> Select:
    return select(
        deals.c.id,
        deals.c.name,
        deals.c.organization_id,
        _org_for_deal.c.name.label("organization_name"),
        deals.c.contact_id,
        _contact_for_deal.c.name.label("contact_name"),
        deals.c.stage,
        deals.c.value,
        deals.c.probability,
        deals.c.close_date,
        deals.c.lost_reason,
        deals.c.position,
    ).select_from(
        deals.join(_org_for_deal, deals.c.organization_id == _org_for_deal.c.id).outerjoin(
            _contact_for_deal, deals.c.contact_id == _contact_for_deal.c.id
        )
    )


def activity_select() -> Select:
    return select(
        activities.c.id,
        activities.c.type,
        activities.c.contact_id,
        _contact_for_activity.c.name.label("contact_name"),
        activities.c.deal_id,
        _deal_for_activity.c.name.label("deal_name"),
        activities.c.description,
        activities.c.occurred_at,
        activities.c.follow_up_date,
        activities.c.done,
        activities.c.from_stage,
        activities.c.to_stage,
    ).select_from(
        activities.outerjoin(
            _contact_for_activity, activities.c.contact_id == _contact_for_activity.c.id
        ).outerjoin(_deal_for_activity, activities.c.deal_id == _deal_for_activity.c.id)
    )


def newest_first(query: Select) -> Select:
    return query.order_by(activities.c.occurred_at.desc(), activities.c.id.desc())


def stage_order():
    return case(
        {
            s: i
            for i, s in enumerate(["new", "qualified", "proposal", "negotiation", "won", "lost"])
        },
        value=deals.c.stage,
    )


def rows(conn: Connection, query: Select) -> list[dict]:
    return [dict(r._mapping) for r in conn.execute(query)]


def one(conn: Connection, query: Select, missing: str) -> dict:
    row = conn.execute(query).first()
    if row is None:
        raise NotFound(missing)
    return dict(row._mapping)


def get_organization_row(conn: Connection, organization_id: int) -> dict:
    return one(
        conn,
        organization_select().where(organizations.c.id == organization_id),
        "That organization doesn't exist.",
    )


def get_contact_row(conn: Connection, contact_id: int) -> dict:
    return one(
        conn, contact_select().where(contacts.c.id == contact_id), "That contact doesn't exist."
    )


def get_deal_row(conn: Connection, deal_id: int) -> dict:
    return one(conn, deal_select().where(deals.c.id == deal_id), "That deal doesn't exist.")


def get_activity_row(conn: Connection, activity_id: int) -> dict:
    return one(
        conn,
        activity_select().where(activities.c.id == activity_id),
        "That activity doesn't exist.",
    )
