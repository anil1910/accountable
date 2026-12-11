from datetime import date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import dashboard
from app.db import activities, contacts, deals, make_engine, organizations, stage_changes
from app.main import create_app
from app.seed import seed
from app.stages import OPEN_STAGES, STAGES, STATUSES
from conftest import ok

NOW = datetime(2026, 12, 10, 14, 30)


@pytest.fixture
def seeded(tmp_path):
    engine = make_engine(tmp_path / "seed.db")
    seed(engine, now=NOW)
    yield engine
    engine.dispose()


def rows(engine, table):
    with engine.connect() as conn:
        return list(conn.execute(select(table)))


def test_sizes(seeded):
    orgs = rows(seeded, organizations)
    assert 10 <= len(orgs) <= 14
    assert len({o.industry for o in orgs}) == 6
    assert 35 <= len(rows(seeded, contacts)) <= 45
    assert 40 <= len(rows(seeded, deals)) <= 50
    assert 100 <= len(rows(seeded, activities)) <= 140


def test_contacts_at_every_status_and_deals_in_every_stage(seeded):
    assert {c.status for c in rows(seeded, contacts)} == set(STATUSES)
    assert {d.stage for d in rows(seeded, deals)} == set(STAGES)


def test_deal_shapes(seeded):
    today = NOW.date()
    all_deals = rows(seeded, deals)
    late = [d for d in all_deals if d.stage in OPEN_STAGES and d.close_date < today]
    assert 4 <= len(late) <= 5

    upcoming = [d for d in all_deals if d.stage in OPEN_STAGES and d.close_date >= today]
    assert all(d.close_date <= today + timedelta(days=92) for d in upcoming)

    won_months = {(d.close_date.year, d.close_date.month) for d in all_deals if d.stage == "Won"}
    assert len(won_months & set(dashboard.last_12_months(today))) >= 10
    assert (today.year, today.month) in won_months
    assert any(d.stage == "Lost" for d in all_deals)

    for d in all_deals:
        if d.stage in ("Won", "Lost"):
            assert d.close_date <= today


def test_stage_history_is_realistic(seeded):
    all_deals = {d.id: d for d in rows(seeded, deals)}
    history: dict[int, list] = {}
    for change in sorted(rows(seeded, stage_changes), key=lambda c: (c.changed_at, c.id)):
        assert change.changed_at <= NOW
        history.setdefault(change.deal_id, []).append(change)
    for deal_id, changes in history.items():
        assert changes[0].from_stage == "New"
        assert changes[-1].to_stage == all_deals[deal_id].stage
        for earlier, later in zip(changes, changes[1:]):
            assert earlier.to_stage == later.from_stage
    closed = [d for d in all_deals.values() if d.stage in ("Won", "Lost")]
    assert all(d.id in history for d in closed)


def test_stage_changes_and_activities_happen_in_working_hours(seeded):
    moments = [c.changed_at for c in rows(seeded, stage_changes)]
    moments += [a.occurred_at for a in rows(seeded, activities)]
    assert all(8 <= m.hour <= 17 for m in moments), sorted({m.hour for m in moments})


def test_positions_have_no_gaps(seeded):
    all_deals = rows(seeded, deals)
    for stage in STAGES:
        positions = sorted(d.position for d in all_deals if d.stage == stage)
        assert positions == list(range(len(positions)))


def test_activities_and_follow_ups(seeded):
    today = NOW.date()
    acts = rows(seeded, activities)
    assert all((a.contact_id is None) != (a.deal_id is None) for a in acts)
    assert all(a.occurred_at <= NOW for a in acts)
    pending = [a for a in acts if a.follow_up_date and not a.done]
    assert sum(a.follow_up_date < today for a in pending) >= 3
    assert sum(today <= a.follow_up_date < today + timedelta(days=7) for a in pending) >= 3
    assert any(a.follow_up_date and a.done for a in acts)


@pytest.mark.parametrize("day", [date(2027, 1, 1), date(2026, 12, 31), date(2028, 2, 29), date(2026, 3, 31)])
def test_seeds_on_awkward_days(tmp_path, day):
    engine = make_engine(tmp_path / "day.db")
    counts = seed(engine, now=datetime.combine(day, datetime.min.time()).replace(hour=0, minute=5))
    engine.dispose()
    assert counts["deals"] == 45


def test_seeding_twice_resets_instead_of_adding(seeded):
    with seeded.begin() as conn:
        conn.execute(deals.delete())
    first = seed(seeded, now=NOW)
    second = seed(seeded, now=NOW)
    assert first == second
    assert len(rows(seeded, deals)) == first["deals"]


def test_a_new_database_is_seeded_on_start_and_changes_survive_a_restart(tmp_path):
    path = tmp_path / "fresh.db"
    with TestClient(create_app(path)) as client:
        orgs = ok(client.get("/api/organizations"))
        assert len(orgs) == 12
        ok(client.delete(f"/api/organizations/{orgs[0]['id']}"), 204)
        ok(client.post("/api/organizations", json={"name": "Kept after restart"}), 201)

    with TestClient(create_app(path)) as client:
        names = [o["name"] for o in ok(client.get("/api/organizations"))]
        assert len(names) == 12
        assert "Kept after restart" in names
        assert orgs[0]["name"] not in names
