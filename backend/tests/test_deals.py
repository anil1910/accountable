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
    # The form sends the new stage's probability, or a blank one.
    moved = ok(
        client.put(f"/api/deals/{deal['id']}", json=deal_body(deal, stage="Negotiation", probability=None))
    )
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
    won = ok(
        client.put(
            f"/api/deals/{deal['id']}", json=deal_body(deal, stage="Won", probability=40, close_date=None)
        )
    )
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


def test_a_closed_deal_always_keeps_a_close_date(client, make):
    won = make.deal(stage="Won", close_date="2026-06-01")
    # Clearing the date in an edit keeps the one it had, so its revenue still counts.
    kept = ok(client.put(f"/api/deals/{won['id']}", json=deal_body(won, close_date=None)))
    assert kept["close_date"] == "2026-06-01"
    june = [m for m in ok(client.get("/api/dashboard"))["monthly"] if m["month"] == "2026-06"]
    assert all(m["revenue_won"] == 10000 for m in june)

    # Moving into Won with the date cleared in the same edit takes today's.
    open_deal = make.deal(stage="Negotiation", close_date="2026-01-31")
    lost = ok(
        client.put(f"/api/deals/{open_deal['id']}", json=deal_body(open_deal, stage="Lost", close_date=None))
    )
    assert lost["close_date"] == date.today().isoformat()


def test_reopening_in_the_form_clears_the_close_date_unless_one_is_typed(client, make):
    won = make.deal(stage="Won", close_date="2026-06-01")
    # The form shows, and sends, a blank close date when a deal reopens.
    reopened = ok(
        client.put(f"/api/deals/{won['id']}", json=deal_body(won, stage="Proposal", probability=None, close_date=None))
    )
    assert reopened["close_date"] is None
    assert reopened["probability"] == 40

    lost = make.deal(stage="Lost", close_date="2026-06-01")
    reopened = ok(
        client.put(
            f"/api/deals/{lost['id']}", json=deal_body(lost, stage="Qualified", probability=None, close_date="2027-02-01")
        )
    )
    assert reopened["close_date"] == "2027-02-01"


def test_a_blank_probability_with_a_new_stage_takes_the_stage_probability(client, make):
    deal = make.deal(stage="Proposal", probability=55)
    moved = ok(
        client.put(f"/api/deals/{deal['id']}", json=deal_body(deal, stage="Negotiation", probability=None))
    )
    assert moved["probability"] == 70


def test_values_typed_with_a_stage_change_are_kept_even_when_unchanged(client, make):
    deal = make.deal(stage="Proposal", probability=55, close_date="2027-03-01")
    moved = ok(client.put(f"/api/deals/{deal['id']}", json=deal_body(deal, stage="Negotiation")))
    assert moved["probability"] == 55
    assert moved["close_date"] == "2027-03-01"

    won = make.deal(stage="Negotiation", close_date="2026-11-20")
    closed = ok(client.put(f"/api/deals/{won['id']}", json=deal_body(won, stage="Won")))
    assert closed["close_date"] == "2026-11-20"
    assert closed["probability"] == 100
