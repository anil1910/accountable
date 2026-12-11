from datetime import datetime

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Engine, delete, func, insert, select, update

from ..db import contacts, deals, organizations
from ..schemas import OrganizationIn
from .common import as_dict, get_engine, get_or_404

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _contact_count():
    return (
        select(func.count())
        .where(contacts.c.organization_id == organizations.c.id)
        .scalar_subquery()
        .label("contact_count")
    )


def _deal_count():
    return (
        select(func.count())
        .where(deals.c.organization_id == organizations.c.id)
        .scalar_subquery()
        .label("deal_count")
    )


@router.get("")
def list_organizations(engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        rows = conn.execute(
            select(organizations, _contact_count(), _deal_count()).order_by(
                func.lower(organizations.c.name)
            )
        )
        return [as_dict(r) for r in rows]


@router.post("", status_code=201)
def create_organization(body: OrganizationIn, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        new_id = conn.execute(
            insert(organizations).values(**body.model_dump(), created_at=datetime.now())
        ).inserted_primary_key[0]
        return as_dict(get_or_404(conn, organizations, new_id, "Organization"))


@router.get("/{org_id}")
def get_organization(org_id: int, engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        org = as_dict(get_or_404(conn, organizations, org_id, "Organization"))
        org["contacts"] = [
            as_dict(r)
            for r in conn.execute(
                select(contacts)
                .where(contacts.c.organization_id == org_id)
                .order_by(func.lower(contacts.c.name))
            )
        ]
        org["deals"] = [
            as_dict(r)
            for r in conn.execute(
                select(deals, contacts.c.name.label("contact_name"))
                .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
                .where(deals.c.organization_id == org_id)
                .order_by(deals.c.close_date.desc(), deals.c.id)
            )
        ]
        return org


@router.put("/{org_id}")
def update_organization(org_id: int, body: OrganizationIn, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        get_or_404(conn, organizations, org_id, "Organization")
        conn.execute(
            update(organizations).where(organizations.c.id == org_id).values(**body.model_dump())
        )
        return as_dict(get_or_404(conn, organizations, org_id, "Organization"))


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, engine: Engine = Depends(get_engine)):
    with engine.begin() as conn:
        get_or_404(conn, organizations, org_id, "Organization")
        conn.execute(delete(organizations).where(organizations.c.id == org_id))
    return Response(status_code=204)


@router.get("/{org_id}/delete-impact")
def organization_delete_impact(org_id: int, engine: Engine = Depends(get_engine)):
    with engine.connect() as conn:
        org = get_or_404(conn, organizations, org_id, "Organization")
        return {
            "name": org.name,
            "contacts": conn.scalar(
                select(func.count()).where(contacts.c.organization_id == org_id)
            ),
            "deals": conn.scalar(select(func.count()).where(deals.c.organization_id == org_id)),
        }
