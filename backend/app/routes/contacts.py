from datetime import datetime

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Engine, delete, func, insert, select, update

from ..db import activities, contacts, deals, organizations
from ..schemas import ContactIn
from ..timeline import contact_timeline
from .common import as_dict, ensure_exists, get_engine, get_or_404

router = APIRouter(prefix="/contacts", tags=["contacts"])


def _with_organization_name():
    return select(contacts, organizations.c.name.label("organization_name")).outerjoin(
        organizations, contacts.c.organization_id == organizations.c.id
    )


def _get_contact(conn, contact_id: int) -> dict:
    get_or_404(conn, contacts, contact_id, "Contact")
    return as_dict(conn.execute(_with_organization_name().where(contacts.c.id == contact_id)).first())


@router.get("")
def list_contacts(engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        rows = conn.execute(_with_organization_name().order_by(func.lower(contacts.c.name)))
        return [as_dict(r) for r in rows]


@router.post("", status_code=201)
def create_contact(body: ContactIn, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        ensure_exists(conn, organizations, body.organization_id, "organization_id")
        new_id = conn.execute(
            insert(contacts).values(**body.model_dump(), created_at=datetime.now())
        ).inserted_primary_key[0]
        return _get_contact(conn, new_id)


@router.get("/{contact_id}")
def get_contact(contact_id: int, engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        contact = _get_contact(conn, contact_id)
        org_id = contact["organization_id"]
        contact["organization"] = (
            as_dict(conn.execute(select(organizations).where(organizations.c.id == org_id)).first())
            if org_id is not None
            else None
        )
        contact["deals"] = [
            as_dict(r)
            for r in conn.execute(
                select(deals, organizations.c.name.label("organization_name"))
                .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
                .where(deals.c.contact_id == contact_id)
                .order_by(deals.c.close_date.desc(), deals.c.id)
            )
        ]
        contact["timeline"] = contact_timeline(conn, contact_id)
        return contact


@router.put("/{contact_id}")
def update_contact(contact_id: int, body: ContactIn, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        get_or_404(conn, contacts, contact_id, "Contact")
        ensure_exists(conn, organizations, body.organization_id, "organization_id")
        conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**body.model_dump()))
        return _get_contact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        get_or_404(conn, contacts, contact_id, "Contact")
        conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return Response(status_code=204)


@router.get("/{contact_id}/delete-impact")
def contact_delete_impact(contact_id: int, engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        contact = get_or_404(conn, contacts, contact_id, "Contact")
        return {
            "name": contact.name,
            "deals": conn.scalar(select(func.count()).where(deals.c.contact_id == contact_id)),
            "activities": conn.scalar(
                select(func.count()).where(activities.c.contact_id == contact_id)
            ),
        }
