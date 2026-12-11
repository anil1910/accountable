from conftest import ok


def test_needs_exactly_one_of_contact_or_deal(client, make):
    contact = make.contact()
    deal = make.deal()
    both = {"type": "note", "description": "x", "contact_id": contact["id"], "deal_id": deal["id"]}
    neither = {"type": "note", "description": "x"}
    assert client.post("/api/activities", json=both).status_code == 422
    assert client.post("/api/activities", json=neither).status_code == 422


def test_validation(client, make):
    contact = make.contact()
    base = {"description": "x", "contact_id": contact["id"]}
    assert client.post("/api/activities", json={**base, "type": "meeting"}).status_code == 422
    assert client.post("/api/activities", json={**base, "type": "note", "description": " "}).status_code == 422
    missing = {"type": "note", "description": "x", "deal_id": 999}
    assert client.post("/api/activities", json=missing).status_code == 422


def test_create_edit_mark_done_and_delete(client, make):
    contact = make.contact()
    activity = make.activity(
        contact_id=contact["id"],
        type="call",
        description="Intro call",
        occurred_at="2026-12-01T10:30:00",
        follow_up_date="2026-12-08",
    )
    assert activity["done"] is False
    assert activity["occurred_at"] == "2026-12-01T10:30:00"

    body = {k: activity[k] for k in ("type", "contact_id", "description", "occurred_at", "follow_up_date")}
    edited = ok(client.put(f"/api/activities/{activity['id']}", json={**body, "description": "Better call"}))
    assert edited["description"] == "Better call"

    done = ok(client.put(f"/api/activities/{activity['id']}", json={**body, "done": True}))
    assert done["done"] is True

    ok(client.delete(f"/api/activities/{activity['id']}"), 204)
    assert client.get(f"/api/activities/{activity['id']}").status_code == 404


def test_occurred_at_defaults_to_now(make):
    assert make.activity(contact_id=make.contact()["id"])["occurred_at"]


def test_timeline_is_newest_first_and_mixes_stage_changes(client, make):
    deal = make.deal()
    make.activity(deal_id=deal["id"], description="Old", occurred_at="2026-01-01T09:00:00")
    make.activity(deal_id=deal["id"], description="Newer", occurred_at="2026-06-01T09:00:00")
    ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Qualified", "position": 0}))

    timeline = ok(client.get(f"/api/deals/{deal['id']}"))["timeline"]
    labels = [e.get("text") or e["description"] for e in timeline]
    assert labels == ["Moved from New to Qualified", "Newer", "Old"]


def test_contact_timeline_includes_its_deals(client, make):
    contact = make.contact()
    deal = make.deal(contact_id=contact["id"])
    other_deal = make.deal(name="Not theirs")
    make.activity(contact_id=contact["id"], description="On contact", occurred_at="2026-01-01T09:00:00")
    make.activity(deal_id=deal["id"], description="On their deal", occurred_at="2026-02-01T09:00:00")
    make.activity(deal_id=other_deal["id"], description="On another deal")
    ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Proposal", "position": 0}))

    timeline = ok(client.get(f"/api/contacts/{contact['id']}"))["timeline"]
    labels = [e.get("text") or e["description"] for e in timeline]
    assert labels == ["Moved from New to Proposal", "On their deal", "On contact"]
    assert timeline[1]["deal_name"] == "Big deal"
