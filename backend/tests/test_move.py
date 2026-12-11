from datetime import date

from conftest import ok


def move(client, deal, stage, position):
    return ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "position": position}))


def column(client, stage):
    deals = [d for d in ok(client.get("/api/deals")) if d["stage"] == stage]
    deals.sort(key=lambda d: d["position"])
    assert [d["position"] for d in deals] == list(range(len(deals))), "positions have gaps"
    return [d["name"] for d in deals]


def stage_changes(client, deal):
    timeline = ok(client.get(f"/api/deals/{deal['id']}"))["timeline"]
    return [e["text"] for e in timeline if e["kind"] == "stage_change"]


def test_move_to_another_column(client, make):
    a = make.deal(name="A", stage="New")
    make.deal(name="B", stage="New")
    make.deal(name="X", stage="Qualified")
    make.deal(name="Y", stage="Qualified")

    moved = move(client, a, "Qualified", 1)
    assert moved["stage"] == "Qualified"
    assert moved["probability"] == 20
    assert column(client, "Qualified") == ["X", "A", "Y"]
    assert column(client, "New") == ["B"]
    assert stage_changes(client, a) == ["Moved from New to Qualified"]


def test_move_resets_a_hand_set_probability(client, make):
    deal = make.deal(stage="Proposal", probability=55)
    assert move(client, deal, "Negotiation", 0)["probability"] == 70


def test_move_within_a_column_only_changes_order(client, make):
    a = make.deal(name="A", stage="Proposal", probability=55)
    make.deal(name="B", stage="Proposal")
    make.deal(name="C", stage="Proposal")

    moved = move(client, a, "Proposal", 2)
    assert moved["probability"] == 55
    assert column(client, "Proposal") == ["B", "C", "A"]
    assert stage_changes(client, a) == []

    move(client, a, "Proposal", 0)
    assert column(client, "Proposal") == ["A", "B", "C"]


def test_position_past_the_end_goes_last(client, make):
    a = make.deal(name="A", stage="New")
    make.deal(name="B", stage="Qualified")
    move(client, a, "Qualified", 99)
    assert column(client, "Qualified") == ["B", "A"]


def test_move_into_an_empty_column(client, make):
    deal = make.deal(stage="New")
    move(client, deal, "Negotiation", 0)
    assert column(client, "Negotiation") == ["Big deal"]
    assert column(client, "New") == []


def test_move_into_won_and_lost(client, make):
    won = move(client, make.deal(stage="Negotiation", close_date="2027-03-01"), "Won", 0)
    assert won["probability"] == 100
    assert won["close_date"] == date.today().isoformat()

    lost = move(client, make.deal(stage="Proposal"), "Lost", 0)
    assert lost["probability"] == 0
    assert lost["close_date"] == date.today().isoformat()


def test_move_out_of_won_reopens_the_deal(client, make):
    deal = move(client, make.deal(stage="Negotiation"), "Won", 0)
    reopened = move(client, deal, "Proposal", 0)
    assert reopened["stage"] == "Proposal"
    assert reopened["probability"] == 40
    # The close date was the day it was won, so reopening clears it rather
    # than showing the deal as late.
    assert reopened["close_date"] is None
    assert stage_changes(client, deal) == [
        "Moved from Won to Proposal",
        "Moved from Negotiation to Won",
    ]


def test_move_validation(client, make):
    deal = make.deal()
    assert client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Done", "position": 0}).status_code == 422
    assert client.post(f"/api/deals/{deal['id']}/move", json={"stage": "New", "position": -1}).status_code == 422
    assert client.post("/api/deals/999/move", json={"stage": "New", "position": 0}).status_code == 404


def test_deleting_a_deal_closes_the_gap(client, make):
    make.deal(name="A")
    b = make.deal(name="B")
    make.deal(name="C")
    ok(client.delete(f"/api/deals/{b['id']}"), 204)
    assert column(client, "New") == ["A", "C"]
