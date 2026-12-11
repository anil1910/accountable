from datetime import date, datetime, timedelta

import pytest
from sqlalchemy import insert

from app import dashboard
from app.db import activities, contacts, deals, organizations, stage_changes
from conftest import ok

TODAY = date(2026, 12, 10)


def dt(text: str) -> datetime:
    return datetime.fromisoformat(text)


@pytest.fixture
def figures(engine):
    """Known data, and the dashboard computed from it as of TODAY."""
    created = dt("2025-06-01T09:00")
    deal_rows = [
        # id, name, stage, value, probability, close date
        (1, "Open New", "New", 10_000, 5, date(2027, 1, 15)),
        (2, "Open Proposal", "Proposal", 20_000, 55, date(2026, 12, 1)),
        (3, "Open Negotiation", "Negotiation", 40_000, 70, date(2027, 2, 1)),
        (4, "Won December", "Won", 30_000, 100, date(2026, 12, 3)),
        (5, "Won January", "Won", 15_000, 100, date(2026, 1, 20)),
        (6, "Won too long ago", "Won", 99_000, 100, date(2025, 12, 20)),
        (7, "Lost", "Lost", 50_000, 0, date(2026, 11, 20)),
    ]
    changes = [
        (2, "New", "Qualified", "2026-11-01T09:00"),
        (2, "Qualified", "Proposal", "2026-11-15T09:00"),
        (3, "New", "Proposal", "2026-10-01T09:00"),  # skipped Qualified
        (3, "Proposal", "Negotiation", "2026-11-01T09:00"),
        (4, "New", "Negotiation", "2026-11-01T09:00"),
        (4, "Negotiation", "Won", "2026-12-03T09:00"),
        (7, "New", "Qualified", "2026-10-01T09:00"),
        (7, "Qualified", "Proposal", "2026-10-15T09:00"),
        (7, "Proposal", "Lost", "2026-11-20T09:00"),
    ]
    acts = [
        # contact, deal, occurred at, follow-up, done
        (None, 1, "2026-12-01T10:00", date(2026, 12, 5), False),  # overdue
        (None, 2, "2026-12-02T10:00", date(2026, 12, 10), False),  # upcoming: today
        (1, None, "2026-12-03T10:00", date(2026, 12, 17), False),  # upcoming: last day
        (1, None, "2026-12-04T10:00", date(2026, 12, 18), False),  # too far ahead
        (None, 3, "2026-12-05T10:00", date(2026, 12, 1), True),  # done
        (None, 3, "2026-12-09T10:00", None, False),  # no follow-up, newest entry
    ]
    deal_orgs = {1: 1, 4: 1}  # deal id: organization id; the others have none
    with engine.begin() as conn:
        conn.execute(
            insert(organizations),
            [{"id": 1, "name": "Acme", "created_at": created}, {"id": 2, "name": "Birch", "created_at": created}],
        )
        conn.execute(
            insert(contacts).values(id=1, name="Ada", status="lead", organization_id=2, created_at=created)
        )
        conn.execute(
            insert(deals),
            [
                {"id": i, "name": n, "stage": s, "value": v, "probability": p, "close_date": c,
                 "position": 0, "created_at": created, "organization_id": deal_orgs.get(i)}
                for i, n, s, v, p, c in deal_rows
            ],
        )
        conn.execute(
            insert(stage_changes),
            [{"deal_id": d, "from_stage": f, "to_stage": t, "changed_at": dt(at)} for d, f, t, at in changes],
        )
        conn.execute(
            insert(activities),
            [
                {"type": "note", "contact_id": c, "deal_id": d, "description": f"Activity {i}",
                 "occurred_at": dt(at), "follow_up_date": f, "done": done}
                for i, (c, d, at, f, done) in enumerate(acts, start=1)
            ],
        )
    with engine.connect() as conn:
        return dashboard.compute(conn, TODAY)


def test_headline_figures(figures):
    assert figures["open_value"] == 70_000
    assert figures["open_count"] == 3
    assert figures["expected_revenue"] == 500 + 11_000 + 28_000
    assert figures["won_this_month"] == 30_000
    assert figures["won_this_month_count"] == 1


def test_open_value_by_stage(figures):
    assert figures["open_by_stage"] == [
        {"stage": "New", "count": 1, "value": 10_000, "expected": 500},
        {"stage": "Qualified", "count": 0, "value": 0, "expected": 0},
        {"stage": "Proposal", "count": 1, "value": 20_000, "expected": 11_000},
        {"stage": "Negotiation", "count": 1, "value": 40_000, "expected": 28_000},
    ]


def test_won_per_month_for_the_last_12_months(figures):
    monthly = figures["monthly"]
    assert [m["month"] for m in monthly] == [f"2026-{m:02d}" for m in range(1, 13)]
    assert monthly[0] == {"month": "2026-01", "revenue_won": 15_000, "deals_won": 1}
    assert monthly[-1] == {"month": "2026-12", "revenue_won": 30_000, "deals_won": 1}
    assert sum(m["deals_won"] for m in monthly) == 2  # December 2025 is outside


def test_last_12_months_crosses_the_year():
    months = dashboard.last_12_months(date(2027, 3, 31))
    assert months[0] == (2026, 4) and months[-1] == (2027, 3) and len(months) == 12


def test_funnel_counts_each_deal_up_to_the_furthest_stage_it_reached(figures):
    # Every deal counts at New. Deal 1 stops there; 2 and 7 (lost from Proposal) at
    # Proposal; 3 at Negotiation even though it skipped Qualified; 4, 5, 6 at Won.
    assert figures["funnel"] == [
        {"stage": "New", "value": 264_000, "count": 7},
        {"stage": "Qualified", "value": 254_000, "count": 6},
        {"stage": "Proposal", "value": 254_000, "count": 6},
        {"stage": "Negotiation", "value": 184_000, "count": 4},
        {"stage": "Won", "value": 144_000, "count": 3},
    ]


def test_follow_ups(figures):
    overdue = figures["follow_ups"]["overdue"]
    upcoming = figures["follow_ups"]["upcoming"]
    assert [a["description"] for a in overdue] == ["Activity 1"]
    assert overdue[0]["deal_name"] == "Open New"
    assert [a["description"] for a in upcoming] == ["Activity 2", "Activity 3"]
    assert upcoming[1]["contact_name"] == "Ada"


def test_follow_ups_and_recent_activity_name_the_organization(figures):
    # The deal's organization, or else the contact's, or none.
    overdue = figures["follow_ups"]["overdue"]
    upcoming = figures["follow_ups"]["upcoming"]
    assert (overdue[0]["organization_id"], overdue[0]["organization_name"]) == (1, "Acme")
    assert upcoming[0]["organization_name"] is None  # deal 2 has no organization
    assert (upcoming[1]["organization_id"], upcoming[1]["organization_name"]) == (2, "Birch")
    won = next(e for e in figures["recent_activity"] if e.get("text") == "Moved from Negotiation to Won")
    assert won["organization_name"] == "Acme"


def test_recent_activity_is_the_last_10_newest_first(figures):
    recent = figures["recent_activity"]
    assert len(recent) == 10
    assert recent[0]["description"] == "Activity 6"
    assert recent[1]["description"] == "Activity 5"
    assert [e["at"] for e in recent] == sorted((e["at"] for e in recent), reverse=True)
    assert any(e["kind"] == "stage_change" and e["text"] == "Moved from Negotiation to Won" for e in recent)


def test_dashboard_reflects_a_won_deal_and_a_new_follow_up(client, make):
    before = ok(client.get("/api/dashboard"))
    deal = make.deal(name="Closing soon", stage="Negotiation", value=25_000)
    mid = ok(client.get("/api/dashboard"))
    assert mid["open_value"] == before["open_value"] + 25_000
    assert mid["expected_revenue"] == before["expected_revenue"] + 17_500

    ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Won", "position": 0}))
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    make.activity(deal_id=deal["id"], description="Send the invoice", follow_up_date=tomorrow)

    after = ok(client.get("/api/dashboard"))
    assert after["won_this_month"] == before["won_this_month"] + 25_000
    assert after["open_value"] == before["open_value"]
    assert after["monthly"][-1]["deals_won"] == before["monthly"][-1]["deals_won"] + 1
    assert [a["description"] for a in after["follow_ups"]["upcoming"]] == ["Send the invoice"]
    kinds = [(e["kind"], e.get("text") or e.get("description")) for e in after["recent_activity"][:2]]
    assert ("stage_change", "Moved from Negotiation to Won") in kinds
