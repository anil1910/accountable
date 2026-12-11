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


# The default `close_date` for change_stage(): the pipeline sends no date.
KEEP = object()


def closed_date(close_date: date | None, old: date | None, today: date) -> date:
    """A Won or Lost deal always has a close date: the one given, else its old one, else today."""
    return close_date or old or today


def log_stage_change(
    conn: Connection, deal_id: int, from_stage: str, to_stage: str, now: datetime
) -> None:
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=now
        )
    )


def change_stage(
    conn: Connection,
    deal,
    to_stage: str,
    now: datetime,
    *,
    probability: int | None = None,
    close_date=KEEP,
) -> None:
    """Move a deal into another stage. The edit form and the pipeline both use this.

    The deal takes the new stage's probability, unless `probability` is given
    for an open stage. Won and Lost always take their own probability.

    With no `close_date` (the pipeline), moving into Won or Lost sets today's
    close date and reopening a closed deal clears it. A `close_date` given by
    the edit form is saved as it is, except that a blank one for Won or Lost
    takes today's.

    The stage change is logged, the deal goes to the end of its new column,
    and its old column closes the gap.
    """
    values = {
        "stage": to_stage,
        "probability": (
            probability
            if probability is not None and to_stage not in CLOSED_STAGES
            else PROBABILITY[to_stage]
        ),
        "position": end_of_column(conn, to_stage),
    }
    if to_stage in CLOSED_STAGES:
        given = None if close_date is KEEP else close_date
        values["close_date"] = closed_date(given, None, now.date())
    elif close_date is not KEEP:
        values["close_date"] = close_date
    elif deal.stage in CLOSED_STAGES:
        values["close_date"] = None

    conn.execute(update(deals).where(deals.c.id == deal.id).values(**values))
    log_stage_change(conn, deal.id, deal.stage, to_stage, now)
    renumber(conn, column_ids(conn, deal.stage))


def move_deal(conn: Connection, deal, to_stage: str, position: int, now: datetime) -> None:
    """Put a deal at a position in a column, changing its stage if the column differs."""
    target = column_ids(conn, to_stage, exclude_id=deal.id)
    target.insert(min(position, len(target)), deal.id)
    if to_stage != deal.stage:
        change_stage(conn, deal, to_stage, now)
    renumber(conn, target)
