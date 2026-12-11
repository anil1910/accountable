from conftest import ok


def test_create_list_get_update(client, make):
    org = make.org(name="  Acme Corp ", website="https://acme.test", industry="Software", notes="")
    assert org["name"] == "Acme Corp"
    assert org["notes"] is None

    listed = ok(client.get("/api/organizations"))
    assert [o["name"] for o in listed] == ["Acme Corp"]
    assert listed[0]["contact_count"] == 0 and listed[0]["deal_count"] == 0

    updated = ok(
        client.put(f"/api/organizations/{org['id']}", json={"name": "Acme Inc", "industry": "Retail"})
    )
    assert updated["name"] == "Acme Inc"
    assert updated["industry"] == "Retail"
    assert updated["website"] is None


def test_name_is_required(client):
    assert client.post("/api/organizations", json={"name": "   "}).status_code == 422
    assert client.post("/api/organizations", json={}).status_code == 422


def test_missing_organization_is_404(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.put("/api/organizations/999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404


def test_get_includes_contacts_and_deals(client, make):
    org = make.org()
    contact = make.contact(organization_id=org["id"])
    make.deal(organization_id=org["id"], contact_id=contact["id"])
    make.org(name="Other")

    got = ok(client.get(f"/api/organizations/{org['id']}"))
    assert [c["name"] for c in got["contacts"]] == ["Ada Lovelace"]
    assert [d["name"] for d in got["deals"]] == ["Big deal"]
    assert got["deals"][0]["contact_name"] == "Ada Lovelace"

    listed = ok(client.get("/api/organizations"))
    acme = next(o for o in listed if o["id"] == org["id"])
    assert acme["contact_count"] == 1 and acme["deal_count"] == 1


def test_delete_keeps_contacts_and_deals_and_unlinks_them(client, make):
    org = make.org()
    c1 = make.contact(organization_id=org["id"])
    c2 = make.contact(name="Grace Hopper", organization_id=org["id"])
    deal = make.deal(organization_id=org["id"], contact_id=c1["id"])

    impact = ok(client.get(f"/api/organizations/{org['id']}/delete-impact"))
    assert impact == {"name": "Acme Corp", "contacts": 2, "deals": 1}

    ok(client.delete(f"/api/organizations/{org['id']}"), 204)
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    for c in (c1, c2):
        assert ok(client.get(f"/api/contacts/{c['id']}"))["organization_id"] is None
    kept = ok(client.get(f"/api/deals/{deal['id']}"))
    assert kept["organization_id"] is None
    assert kept["contact_id"] == c1["id"]
