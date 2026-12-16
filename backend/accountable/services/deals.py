"""Deals: CRUD, stage change rules (R16, R19, R20), organization change (decision 7),
moves and positions (R33), delete (R24).

Every change of stage, from any path, goes through _change_stage_values and
_record_stage_change, so the side effects are the same everywhere.
"""

from collections.abc import Iterable

from sqlalchemy import Connection, delete, insert, select, update

from accountable import clock
from accountable.db import activities, contacts, deals, inserted_id, organizations
from accountable.errors import Invalid
from accountable.schemas import DealIn, DealMove
from accountable.services.queries import (
    activity_select,
    deal_select,
    get_deal_row,
    newest_first,
    rows,
)
from accountable.stages import CLOSED_STAGES, DEFAULT_PROBABILITY, stage_change_text


def list_deals(conn: Connection) -> list[dict]:
    return rows(conn, deal_select().order_by(deals.c.close_date, deals.c.id))


def get_deal(conn: Connection, deal_id: int) -> dict:
    deal = get_deal_row(conn, deal_id)
    deal["timeline"] = timeline(conn, deal_id)
    return deal


def timeline(conn: Connection, deal_id: int) -> list[dict]:
    return rows(conn, newest_first(activity_select().where(activities.c.deal_id == deal_id)))


# Positions -----------------------------------------------------------------


def column_ids(conn: Connection, stage: str, exclude: int | None = None) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if exclude is not None:
        query = query.where(deals.c.id != exclude)
    return list(conn.scalars(query))


def _write_positions(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def renumber_stages(conn: Connection, stages: Iterable[str]) -> None:
    """Make positions in each of these columns run 0..n-1, keeping their order."""
    for stage in set(stages):
        _write_positions(conn, column_ids(conn, stage))


# Checks --------------------------------------------------------------------


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if conn.scalar(select(organizations.c.id).where(organizations.c.id == organization_id)) is None:
        raise Invalid("Choose an organization that exists")


def _contact_org(conn: Connection, contact_id: int) -> int | None:
    row = conn.execute(
        select(contacts.c.organization_id).where(contacts.c.id == contact_id)
    ).first()
    if row is None:
        raise Invalid("Choose a main contact who exists")
    return row[0]


def _check_contact(conn: Connection, contact_id: int | None, organization_id: int | None) -> None:
    if contact_id is not None and _contact_org(conn, contact_id) != organization_id:
        raise Invalid("Choose a main contact who works at this deal's organization")


# Stage changes -------------------------------------------------------------


def _change_stage_values(new_stage: str) -> dict:
    """What changes with the stage: the default probability (R16) and, for Won and Lost,
    the close date (R20)."""
    values = {"stage": new_stage, "probability": DEFAULT_PROBABILITY[new_stage]}
    if new_stage in CLOSED_STAGES:
        values["close_date"] = clock.today()
    if new_stage != "lost":
        values["lost_reason"] = ""
    return values


def _record_stage_change(
    conn: Connection, deal_id: int, from_stage: str | None, to_stage: str
) -> None:
    now = clock.now()
    conn.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal_id,
            contact_id=None,
            description=stage_change_text(from_stage, to_stage),
            occurred_at=now,
            follow_up_date=None,
            done=False,
            from_stage=from_stage,
            to_stage=to_stage,
            created_at=now,
            updated_at=now,
        )
    )


# Create, update, move, delete ------------------------------------------------


def create_deal(conn: Connection, data: DealIn) -> dict:
    _check_organization(conn, data.organization_id)
    _check_contact(conn, data.contact_id, data.organization_id)
    now = clock.now()
    probability = (
        data.probability if data.probability is not None else DEFAULT_PROBABILITY[data.stage]
    )
    new_id = inserted_id(
        conn.execute(
            insert(deals).values(
                name=data.name,
                organization_id=data.organization_id,
                contact_id=data.contact_id,
                stage=data.stage,
                value=data.value,
                probability=probability,
                close_date=data.close_date,
                lost_reason=data.lost_reason if data.stage == "lost" else "",
                position=len(column_ids(conn, data.stage)),
                created_at=now,
                updated_at=now,
            )
        )
    )
    _record_stage_change(conn, new_id, None, data.stage)
    return get_deal_row(conn, new_id)


def update_deal(conn: Connection, deal_id: int, data: DealIn) -> dict:
    current = get_deal_row(conn, deal_id)
    _check_organization(conn, data.organization_id)

    contact_id = data.contact_id
    if (
        data.organization_id != current["organization_id"]
        and contact_id is not None
        and contact_id == current["contact_id"]
        and _contact_org(conn, contact_id) != data.organization_id
    ):
        # Decision 7: the main contact doesn't work at the new organization.
        contact_id = None
    _check_contact(conn, contact_id, data.organization_id)

    values = {
        "name": data.name,
        "organization_id": data.organization_id,
        "contact_id": contact_id,
        "value": data.value,
        "close_date": data.close_date,
        "lost_reason": data.lost_reason if data.stage == "lost" else "",
        "updated_at": clock.now(),
    }
    probability_edited = (
        data.probability_edited
        if data.probability_edited is not None
        else data.probability is not None and data.probability != current["probability"]
    )
    stage_changed = data.stage != current["stage"]
    if stage_changed:
        stage_values = _change_stage_values(data.stage)
        if probability_edited and data.probability is not None:
            stage_values["probability"] = data.probability
        close_date_edited = (
            data.close_date_edited
            if data.close_date_edited is not None
            else data.close_date != current["close_date"]
        )
        if close_date_edited:
            stage_values.pop("close_date", None)
        stage_values.pop("lost_reason", None)
        values.update(stage_values)
        values["position"] = len(column_ids(conn, data.stage, exclude=deal_id))
    else:
        values["probability"] = (
            data.probability if data.probability is not None else current["probability"]
        )

    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    if stage_changed:
        _record_stage_change(conn, deal_id, current["stage"], data.stage)
        renumber_stages(conn, [current["stage"]])
    return get_deal_row(conn, deal_id)


def move_deal(conn: Connection, deal_id: int, data: DealMove) -> dict:
    """Put a deal at `index` in the `stage` column, renumbering both columns (R33)."""
    current = get_deal_row(conn, deal_id)
    old_stage = current["stage"]
    target = column_ids(conn, data.stage, exclude=deal_id)
    target.insert(min(data.index, len(target)), deal_id)

    values: dict = {"updated_at": clock.now()}
    if data.stage != old_stage:
        values.update(_change_stage_values(data.stage))
    if data.stage == "lost" and data.lost_reason is not None:
        values["lost_reason"] = data.lost_reason.strip()
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))

    _write_positions(conn, target)
    if data.stage != old_stage:
        renumber_stages(conn, [old_stage])
        _record_stage_change(conn, deal_id, old_stage, data.stage)
    return get_deal_row(conn, deal_id)


def delete_deal(conn: Connection, deal_id: int) -> None:
    current = get_deal_row(conn, deal_id)
    conn.execute(
        delete(activities).where(activities.c.deal_id == deal_id, activities.c.contact_id.is_(None))
    )
    conn.execute(update(activities).where(activities.c.deal_id == deal_id).values(deal_id=None))
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    renumber_stages(conn, [current["stage"]])
