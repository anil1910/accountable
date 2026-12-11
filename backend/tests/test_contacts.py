from conftest import ok


def test_new_contact_starts_as_lead(make):
    assert make.contact()["status"] == "lead"


def test_status_must_be_known(client):
    response = client.post("/api/contacts", json={"name": "X", "status": "prospect"})
    assert response.status_code == 422


def test_organization_must_exist(client):
    response = client.post("/api/contacts", json={"name": "X", "organization_id": 999})
    assert response.status_code == 422


def test_list_includes_organization_name(client, make):
    org = make.org()
    make.contact(organization_id=org["id"], status="customer")
    make.contact(name="Bob Free")
    listed = ok(client.get("/api/contacts"))
    assert [(c["name"], c["organization_name"]) for c in listed] == [
        ("Ada Lovelace", "Acme Corp"),
        ("Bob Free", None),
    ]


def test_update(client, make):
    contact = make.contact()
    updated = ok(
        client.put(
            f"/api/contacts/{contact['id']}",
            json={"name": "Ada King", "status": "qualified", "email": "ada@example.com"},
        )
    )
    assert updated["name"] == "Ada King"
    assert updated["status"] == "qualified"
    assert updated["email"] == "ada@example.com"


def test_get_includes_organization_deals_and_timeline(client, make):
    org = make.org()
    contact = make.contact(organization_id=org["id"])
    deal = make.deal(contact_id=contact["id"])
    make.activity(contact_id=contact["id"], description="Own note")
    make.activity(deal_id=deal["id"], description="Deal note")

    got = ok(client.get(f"/api/contacts/{contact['id']}"))
    assert got["organization"]["name"] == "Acme Corp"
    assert [d["id"] for d in got["deals"]] == [deal["id"]]
    assert {e["description"] for e in got["timeline"]} == {"Own note", "Deal note"}


def test_delete_keeps_deals_and_deletes_activities(client, make):
    contact = make.contact()
    deal = make.deal(contact_id=contact["id"])
    make.activity(contact_id=contact["id"])
    make.activity(contact_id=contact["id"])
    deal_activity = make.activity(deal_id=deal["id"])

    impact = ok(client.get(f"/api/contacts/{contact['id']}/delete-impact"))
    assert impact == {"name": "Ada Lovelace", "deals": 1, "activities": 2}

    ok(client.delete(f"/api/contacts/{contact['id']}"), 204)
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404
    kept = ok(client.get(f"/api/deals/{deal['id']}"))
    assert kept["contact_id"] is None
    # The contact's own activities are gone; the deal's activity stays.
    assert [e["id"] for e in kept["timeline"]] == [deal_activity["id"]]
