"""Helpers shared by the routes."""

from fastapi import HTTPException, Request
from sqlalchemy import Connection, Engine, Table, select


def get_engine(request: Request) -> Engine:
    return request.app.state.engine


def get_or_404(conn: Connection, table: Table, record_id: int, label: str):
    row = conn.execute(select(table).where(table.c.id == record_id)).first()
    if row is None:
        raise HTTPException(status_code=404, detail=f"{label} not found")
    return row


def ensure_exists(conn: Connection, table: Table, record_id: int | None, field: str) -> None:
    """Reject a link to a record that does not exist."""
    if record_id is None:
        return
    found = conn.scalar(select(table.c.id).where(table.c.id == record_id))
    if found is None:
        raise HTTPException(status_code=422, detail=f"{field}: no record with id {record_id}")


def as_dict(row) -> dict | None:
    return dict(row._mapping) if row is not None else None
