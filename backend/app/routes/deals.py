from datetime import date, datetime

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Engine, delete, func, insert, select, update

from ..db import activities, contacts, deals, organizations, stage_changes
from ..deals_logic import (
    column_ids,
    end_of_column,
    log_stage_change,
    move_deal,
    renumber,
    stage_change_values,
)
from ..schemas import DealIn, MoveIn
from ..stages import CLOSED_STAGES, PROBABILITY
from ..timeline import deal_timeline
from .common import as_dict, ensure_exists, get_engine, get_or_404

router = APIRouter(prefix="/deals", tags=["deals"])


def _with_names():
    return (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
    )


def _get_deal(conn, deal_id: int) -> dict:
    get_or_404(conn, deals, deal_id, "Deal")
    return as_dict(conn.execute(_with_names().where(deals.c.id == deal_id)).first())


def _check_links(conn, body: DealIn) -> None:
    ensure_exists(conn, organizations, body.organization_id, "organization_id")
    ensure_exists(conn, contacts, body.contact_id, "contact_id")


@router.get("")
def list_deals(engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        rows = conn.execute(_with_names().order_by(deals.c.stage, deals.c.position, deals.c.id))
        return [as_dict(r) for r in rows]


@router.post("", status_code=201)
def create_deal(body: DealIn, engine: Engine = Depends(get_engine)):
    today = date.today()
    values = body.model_dump()
    if body.stage in CLOSED_STAGES or body.probability is None:
        values["probability"] = PROBABILITY[body.stage]
    if body.stage in CLOSED_STAGES and body.close_date is None:
        values["close_date"] = today
    with engine.begin() as conn:
        _check_links(conn, body)
        values["position"] = end_of_column(conn, body.stage)
        new_id = conn.execute(
            insert(deals).values(**values, created_at=datetime.now())
        ).inserted_primary_key[0]
        return _get_deal(conn, new_id)


@router.get("/{deal_id}")
def get_deal(deal_id: int, engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        deal = _get_deal(conn, deal_id)
        deal["organization"] = (
            as_dict(
                conn.execute(
                    select(organizations).where(organizations.c.id == deal["organization_id"])
                ).first()
            )
            if deal["organization_id"] is not None
            else None
        )
        deal["contact"] = (
            as_dict(conn.execute(select(contacts).where(contacts.c.id == deal["contact_id"])).first())
            if deal["contact_id"] is not None
            else None
        )
        deal["timeline"] = deal_timeline(conn, deal_id)
        return deal


@router.put("/{deal_id}")
def update_deal(deal_id: int, body: DealIn, engine: Engine = Depends(get_engine)):
    now = datetime.now()
    with engine.begin() as conn:
        old = get_or_404(conn, deals, deal_id, "Deal")
        _check_links(conn, body)
        values = body.model_dump()

        if body.stage != old.stage:
            # The new stage's probability, unless this same edit also changed
            # the probability by hand. Closed stages always take their own.
            stage_values = stage_change_values(body.stage, now.date())
            hand_set = body.probability is not None and body.probability != old.probability
            if body.stage in CLOSED_STAGES or not hand_set:
                values["probability"] = stage_values["probability"]
            # Moving into Won or Lost sets today's close date, unless this edit set one.
            if "close_date" in stage_values and body.close_date == old.close_date:
                values["close_date"] = stage_values["close_date"]
            values["position"] = end_of_column(conn, body.stage)
            log_stage_change(conn, deal_id, old.stage, body.stage, now)
        elif body.stage in CLOSED_STAGES:
            values["probability"] = PROBABILITY[body.stage]
        elif body.probability is None:
            values["probability"] = old.probability

        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
        if body.stage != old.stage:
            renumber(conn, column_ids(conn, old.stage))
        return _get_deal(conn, deal_id)


@router.post("/{deal_id}/move")
def move(deal_id: int, body: MoveIn, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        deal = get_or_404(conn, deals, deal_id, "Deal")
        move_deal(conn, deal, body.stage, body.position, datetime.now())
        return _get_deal(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        deal = get_or_404(conn, deals, deal_id, "Deal")
        conn.execute(delete(deals).where(deals.c.id == deal_id))
        renumber(conn, column_ids(conn, deal.stage))
    return Response(status_code=204)


@router.get("/{deal_id}/delete-impact")
def deal_delete_impact(deal_id: int, engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        deal = get_or_404(conn, deals, deal_id, "Deal")
        return {
            "name": deal.name,
            "activities": conn.scalar(select(func.count()).where(activities.c.deal_id == deal_id)),
            "stage_changes": conn.scalar(
                select(func.count()).where(stage_changes.c.deal_id == deal_id)
            ),
        }
