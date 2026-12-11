from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import Engine

from .. import dashboard
from .common import get_engine

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        return dashboard.compute(conn, date.today())
