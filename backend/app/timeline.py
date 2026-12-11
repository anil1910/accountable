"""Timelines: activities and stage changes mixed together, newest first."""

from sqlalchemy import Connection, or_, select

from .db import activities, contacts, deals, stage_changes


def _activity_query():
    return (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .select_from(activities)
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
    )


def _stage_change_query():
    return select(stage_changes, deals.c.name.label("deal_name")).join(
        deals, stage_changes.c.deal_id == deals.c.id
    )


def activity_entry(row) -> dict:
    return {
        "kind": "activity",
        "id": row.id,
        "at": row.occurred_at,
        "type": row.type,
        "description": row.description,
        "follow_up_date": row.follow_up_date,
        "done": row.done,
        "contact_id": row.contact_id,
        "contact_name": row.contact_name,
        "deal_id": row.deal_id,
        "deal_name": row.deal_name,
    }


def stage_change_entry(row) -> dict:
    return {
        "kind": "stage_change",
        "id": row.id,
        "at": row.changed_at,
        "deal_id": row.deal_id,
        "deal_name": row.deal_name,
        "from_stage": row.from_stage,
        "to_stage": row.to_stage,
        "text": f"Moved from {row.from_stage} to {row.to_stage}",
    }


def _newest_first(entries: list[dict]) -> list[dict]:
    # Stage changes sort after activities at the same moment, then by id.
    return sorted(
        entries,
        key=lambda e: (e["at"], e["kind"] == "stage_change", e["id"]),
        reverse=True,
    )


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    acts = conn.execute(_activity_query().where(activities.c.deal_id == deal_id))
    changes = conn.execute(_stage_change_query().where(stage_changes.c.deal_id == deal_id))
    return _newest_first([activity_entry(r) for r in acts] + [stage_change_entry(r) for r in changes])


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    """A contact's own activities, plus those of the deals it is the main contact on."""
    deal_ids = select(deals.c.id).where(deals.c.contact_id == contact_id)
    acts = conn.execute(
        _activity_query().where(
            or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(deal_ids))
        )
    )
    changes = conn.execute(_stage_change_query().where(stage_changes.c.deal_id.in_(deal_ids)))
    return _newest_first([activity_entry(r) for r in acts] + [stage_change_entry(r) for r in changes])


def recent_activity(conn: Connection, limit: int = 10) -> list[dict]:
    acts = conn.execute(
        _activity_query().order_by(activities.c.occurred_at.desc(), activities.c.id.desc()).limit(limit)
    )
    changes = conn.execute(
        _stage_change_query()
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(limit)
    )
    entries = [activity_entry(r) for r in acts] + [stage_change_entry(r) for r in changes]
    return _newest_first(entries)[:limit]
