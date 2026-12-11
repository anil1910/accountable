from datetime import datetime

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Engine, delete, insert, select, update

from ..db import activities, contacts, deals
from ..schemas import ActivityIn
from .common import as_dict, ensure_exists, get_engine, get_or_404

router = APIRouter(prefix="/activities", tags=["activities"])


def _values(conn, body: ActivityIn) -> dict:
    ensure_exists(conn, contacts, body.contact_id, "contact_id")
    ensure_exists(conn, deals, body.deal_id, "deal_id")
    values = body.model_dump()
    if values["occurred_at"] is None:
        values["occurred_at"] = datetime.now().replace(microsecond=0)
    return values


def _get(conn, activity_id: int) -> dict:
    return as_dict(get_or_404(conn, activities, activity_id, "Activity"))


@router.post("", status_code=201)
def create_activity(body: ActivityIn, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        new_id = conn.execute(insert(activities).values(**_values(conn, body))).inserted_primary_key[0]
        return _get(conn, new_id)


@router.get("/{activity_id}")
def get_activity(activity_id: int, engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        return _get(conn, activity_id)


@router.put("/{activity_id}")
def update_activity(activity_id: int, body: ActivityIn, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        get_or_404(conn, activities, activity_id, "Activity")
        conn.execute(
            update(activities).where(activities.c.id == activity_id).values(**_values(conn, body))
        )
        return _get(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        get_or_404(conn, activities, activity_id, "Activity")
        conn.execute(delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)
