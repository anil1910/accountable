"""Every dashboard figure, worked out for a given day so tests can fix the date."""

from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy import Connection, select

from .db import activities, contacts, deals, stage_changes
from .stages import FUNNEL_STAGES, OPEN_STAGES, STAGES, UPCOMING_DAYS, is_open
from .timeline import recent_activity


def _money(amount: float) -> float:
    return round(amount, 2)


def last_12_months(today: date) -> list[tuple[int, int]]:
    """(year, month) for the 12 months ending with today's month, oldest first."""
    months = []
    year, month = today.year, today.month
    for _ in range(12):
        months.append((year, month))
        year, month = (year, month - 1) if month > 1 else (year - 1, 12)
    return list(reversed(months))


def funnel_stage_reached(start_stage: str, changes: list[str], current_stage: str) -> str | None:
    """The furthest funnel stage a deal reached, by its stage history.

    A deal counts at every funnel stage up to this one. A Lost deal counts up to
    the furthest open stage it reached before being lost.
    """
    if current_stage == "Won":
        return "Won"
    reached = {start_stage, current_stage, *changes}
    open_reached = [s for s in reached if s in OPEN_STAGES]
    if not open_reached:
        return "New"
    return max(open_reached, key=STAGES.index)


def compute(conn: Connection, today: date) -> dict:
    all_deals = list(conn.execute(select(deals)))
    open_deals = [d for d in all_deals if is_open(d.stage)]
    won_deals = [d for d in all_deals if d.stage == "Won" and d.close_date is not None]

    def expected(deal) -> float:
        return deal.value * deal.probability / 100

    open_by_stage = []
    for stage in OPEN_STAGES:
        in_stage = [d for d in open_deals if d.stage == stage]
        open_by_stage.append(
            {
                "stage": stage,
                "count": len(in_stage),
                "value": _money(sum(d.value for d in in_stage)),
                "expected": _money(sum(expected(d) for d in in_stage)),
            }
        )

    won_this_month = [
        d for d in won_deals if (d.close_date.year, d.close_date.month) == (today.year, today.month)
    ]

    monthly = []
    for year, month in last_12_months(today):
        in_month = [
            d for d in won_deals if d.close_date.year == year and d.close_date.month == month
        ]
        monthly.append(
            {
                "month": f"{year:04d}-{month:02d}",
                "revenue_won": _money(sum(d.value for d in in_month)),
                "deals_won": len(in_month),
            }
        )

    # Funnel: start stage is the first change's from_stage, or the current stage.
    history: dict[int, list] = defaultdict(list)
    for change in conn.execute(
        select(stage_changes).order_by(stage_changes.c.changed_at, stage_changes.c.id)
    ):
        history[change.deal_id].append(change)

    funnel_value = {s: 0.0 for s in FUNNEL_STAGES}
    funnel_count = {s: 0 for s in FUNNEL_STAGES}
    for deal in all_deals:
        changes = history.get(deal.id, [])
        start = changes[0].from_stage if changes else deal.stage
        furthest = funnel_stage_reached(start, [c.to_stage for c in changes], deal.stage)
        for stage in FUNNEL_STAGES[: FUNNEL_STAGES.index(furthest) + 1]:
            funnel_value[stage] += deal.value
            funnel_count[stage] += 1
    funnel = [
        {"stage": s, "value": _money(funnel_value[s]), "count": funnel_count[s]}
        for s in FUNNEL_STAGES
    ]

    # Follow-ups that are not done: overdue before today, upcoming up to UPCOMING_DAYS ahead.
    horizon = today + timedelta(days=UPCOMING_DAYS)
    follow_up_rows = conn.execute(
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .select_from(activities)
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        .where(activities.c.follow_up_date <= horizon)
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    overdue, upcoming = [], []
    for row in follow_up_rows:
        item = {
            "id": row.id,
            "type": row.type,
            "description": row.description,
            "occurred_at": row.occurred_at,
            "follow_up_date": row.follow_up_date,
            "done": row.done,
            "contact_id": row.contact_id,
            "contact_name": row.contact_name,
            "deal_id": row.deal_id,
            "deal_name": row.deal_name,
        }
        (overdue if row.follow_up_date < today else upcoming).append(item)

    return {
        "today": today,
        "expected_revenue": _money(sum(expected(d) for d in open_deals)),
        "open_value": _money(sum(d.value for d in open_deals)),
        "open_count": len(open_deals),
        "won_this_month": _money(sum(d.value for d in won_this_month)),
        "won_this_month_count": len(won_this_month),
        "open_by_stage": open_by_stage,
        "monthly": monthly,
        "funnel": funnel,
        "follow_ups": {"overdue": overdue, "upcoming": upcoming},
        "recent_activity": recent_activity(conn, 10),
    }
