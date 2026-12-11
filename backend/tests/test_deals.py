from datetime import date

from conftest import ok


def deal_body(deal, **changes):
    """A PUT body from a deal as returned by the API."""
    fields = ("name", "organization_id", "contact_id", "stage", "value", "probability", "close_date")
    return {**{k: deal[k] for k in fields}, **changes}


def test_new_deal_takes_its_stage_probability(make):
    assert make.deal()["probability"] == 5
    assert make.deal(stage="Proposal")["probability"] == 40
    assert make.deal(stage="Negotiation")["probability"] == 70


def test_new_deal_can_set_probability_by_hand(make):
    assert make.deal(stage="Proposal", probability=55)["probability"] == 55


def test_new_closed_deal_has_fixed_probability_and_close_date(make):
    won = make.deal(stage="Won", probability=50)
    assert won["probability"] == 100
    assert won["close_date"] == date.today().isoformat()
    assert make.deal(stage="Lost")["probability"] == 0


def test_validation(client, make):
    assert client.post("/api/deals", json={"name": "X"}).status_code == 422  # value missing
    assert client.post("/api/deals", json={"name": "X", "value": -1}).status_code == 422
    assert client.post("/api/deals", json={"name": "X", "value": 1, "stage": "Done"}).status_code == 422
    assert client.post("/api/deals", json={"name": "X", "value": 1, "probability": 101}).status_code == 422
    assert client.post("/api/deals", json={"name": "X", "value": 1, "contact_id": 9}).status_code == 422


def test_new_deals_go_to_the_end_of_their_column(make):
    assert [make.deal(stage="Qualified")["position"] for _ in range(3)] == [0, 1, 2]
    assert make.deal(stage="New")["position"] == 0


def test_list_includes_names(client, make):
    org = make.org()
    contact = make.contact()
    make.deal(organization_id=org["id"], contact_id=contact["id"])
    [deal] = ok(client.get("/api/deals"))
    assert deal["organization_name"] == "Acme Corp"
    assert deal["contact_name"] == "Ada Lovelace"


def test_hand_set_probability_is_kept_on_other_edits(client, make):
    deal = make.deal(stage="Proposal")
    deal = ok(client.put(f"/api/deals/{deal['id']}", json=deal_body(deal, probability=55)))
    assert deal["probability"] == 55
    deal = ok(client.put(f"/api/deals/{deal['id']}", json=deal_body(deal, name="Renamed", value=20000)))
    assert deal["probability"] == 55
    # Leaving probability out also keeps it.
    body = deal_body(deal)
    del body["probability"]
    assert ok(client.put(f"/api/deals/{deal['id']}", json=body))["probability"] == 55


def test_changing_stage_in_the_form_logs_it_and_resets_probability(client, make):
    deal = make.deal(stage="Proposal", probability=55)
    moved = ok(client.put(f"/api/deals/{deal['id']}", json=deal_body(deal, stage="Negotiation")))
    assert moved["stage"] == "Negotiation"
    assert moved["probability"] == 70

    got = ok(client.get(f"/api/deals/{deal['id']}"))
    [entry] = got["timeline"]
    assert entry["kind"] == "stage_change"
    assert entry["text"] == "Moved from Proposal to Negotiation"


def test_changing_stage_and_probability_together_keeps_the_typed_probability(client, make):
    deal = make.deal(stage="Proposal")
    moved = ok(
        client.put(f"/api/deals/{deal['id']}", json=deal_body(deal, stage="Negotiation", probability=90))
    )
    assert moved["probability"] == 90


def test_won_in_the_form_sets_100_and_today_unless_a_date_is_given(client, make):
    deal = make.deal(stage="Negotiation", close_date="2026-01-31")
    won = ok(client.put(f"/api/deals/{deal['id']}", json=deal_body(deal, stage="Won", probability=40)))
    assert won["probability"] == 100
    assert won["close_date"] == date.today().isoformat()

    # The close date can still be edited afterwards.
    edited = ok(client.put(f"/api/deals/{deal['id']}", json=deal_body(won, close_date="2026-02-02")))
    assert edited["close_date"] == "2026-02-02"
    assert edited["probability"] == 100

    other = make.deal(stage="Negotiation", close_date="2026-01-31")
    lost = ok(
        client.put(
            f"/api/deals/{other['id']}", json=deal_body(other, stage="Lost", close_date="2026-01-15")
        )
    )
    assert lost["probability"] == 0
    assert lost["close_date"] == "2026-01-15"


def test_changing_stage_in_the_form_moves_it_to_the_end_of_the_new_column(client, make):
    a = make.deal(name="A", stage="New")
    b = make.deal(name="B", stage="New")
    make.deal(name="C", stage="Qualified")
    moved = ok(client.put(f"/api/deals/{a['id']}", json=deal_body(a, stage="Qualified")))
    assert moved["position"] == 1
    assert ok(client.get(f"/api/deals/{b['id']}"))["position"] == 0


def test_get_includes_organization_contact_and_timeline(client, make):
    org = make.org()
    contact = make.contact()
    deal = make.deal(organization_id=org["id"], contact_id=contact["id"])
    make.activity(deal_id=deal["id"])
    got = ok(client.get(f"/api/deals/{deal['id']}"))
    assert got["organization"]["name"] == "Acme Corp"
    assert got["contact"]["name"] == "Ada Lovelace"
    assert len(got["timeline"]) == 1


def test_delete_removes_activities_and_stage_changes(client, make):
    deal = make.deal()
    make.activity(deal_id=deal["id"])
    ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Qualified", "position": 0}))

    impact = ok(client.get(f"/api/deals/{deal['id']}/delete-impact"))
    assert impact == {"name": "Big deal", "activities": 1, "stage_changes": 1}

    ok(client.delete(f"/api/deals/{deal['id']}"), 204)
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    dashboard = ok(client.get("/api/dashboard"))
    assert dashboard["recent_activity"] == []
