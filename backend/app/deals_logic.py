"""Stage changes and card order. The edit form and the pipeline both use these."""

from datetime import date, datetime

from sqlalchemy import Connection, func, insert, select, update

from .db import deals, stage_changes
from .stages import CLOSED_STAGES, PROBABILITY


def column_ids(conn: Connection, stage: str, exclude_id: int | None = None) -> list[int]:
    """The ids of the deals in one pipeline column, in card order."""
    query = select(deals.c.id).where(deals.c.stage == stage)
    if exclude_id is not None:
        query = query.where(deals.c.id != exclude_id)
    return list(conn.scalars(query.order_by(deals.c.position, deals.c.id)))


def renumber(conn: Connection, ids: list[int]) -> None:
    """Give the deals positions 0..n in the order given."""
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def end_of_column(conn: Connection, stage: str) -> int:
    count = conn.scalar(select(func.count()).select_from(deals).where(deals.c.stage == stage))
    return count or 0


def stage_change_values(to_stage: str, today: date) -> dict:
    """What a deal's fields become when it moves into a new stage."""
    values = {"stage": to_stage, "probability": PROBABILITY[to_stage]}
    if to_stage in CLOSED_STAGES:
        values["close_date"] = today
    return values


def log_stage_change(
    conn: Connection, deal_id: int, from_stage: str, to_stage: str, now: datetime
) -> None:
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=now
        )
    )


def move_deal(conn: Connection, deal, to_stage: str, position: int, now: datetime) -> None:
    """Put a deal at a position in a column, changing its stage if the column differs."""
    from_stage = deal.stage
    target = column_ids(conn, to_stage, exclude_id=deal.id)
    target.insert(min(position, len(target)), deal.id)

    if to_stage != from_stage:
        values = stage_change_values(to_stage, now.date())
        conn.execute(update(deals).where(deals.c.id == deal.id).values(**values))
        log_stage_change(conn, deal.id, from_stage, to_stage, now)
        renumber(conn, column_ids(conn, from_stage))

    renumber(conn, target)
