"""Every endpoint in the spec's API table, over HTTP."""


def test_organization_endpoints(client, api):
    org = api.org(website="kestrel.example.com")
    assert org["contact_count"] == 0
    assert client.get("/api/organizations").json()[0]["name"] == "Kestrel Capital"
    r = client.put(
        f"/api/organizations/{org['id']}", json={"name": "Kestrel Ltd", "industry": "Finance"}
    )
    assert r.status_code == 200 and r.json()["name"] == "Kestrel Ltd"
    contact = api.contact(org)
    api.deal(org, contact)
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert len(detail["contacts"]) == 1 and len(detail["deals"]) == 1
    impact = client.get(f"/api/organizations/{org['id']}/delete-impact").json()
    assert impact == {"contacts": 1, "deals": 1, "activities": 1}
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get("/api/organizations").json() == []
    assert client.get("/api/contacts").json() == []


def test_contact_endpoints(client, api):
    org = api.org()
    contact = api.contact(org, status="qualified", email="priya@kestrel.example.com")
    assert contact["organization_name"] == "Kestrel Capital"
    r = client.put(
        f"/api/contacts/{contact['id']}",
        json={"name": "Priya R", "status": "customer", "organization_id": org["id"]},
    )
    assert r.json()["status"] == "customer"
    deal = api.deal(org, contact)
    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert detail["organization"]["id"] == org["id"]
    assert detail["deals"][0]["id"] == deal["id"]
    assert detail["timeline"] == []
    impact = client.get(f"/api/contacts/{contact['id']}/delete-impact").json()
    assert impact["blocking_deals"] == [{"id": deal["id"], "name": "Risk reports"}]
    blocked = client.delete(f"/api/contacts/{contact['id']}")
    assert blocked.status_code == 409
    assert blocked.json()["blocking_deals"][0]["name"] == "Risk reports"
    client.put(f"/api/deals/{deal['id']}", json=deal | {"contact_id": None})
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204


def test_contact_organization_change_blocked(client, api):
    org, other = api.org(), api.org(name="Other")
    contact = api.contact(org)
    api.deal(org, contact)
    r = client.put(
        f"/api/contacts/{contact['id']}", json={"name": "Priya", "organization_id": other["id"]}
    )
    assert r.status_code == 409
    assert "Risk reports" in r.json()["detail"]


def test_deal_endpoints(client, api):
    org = api.org()
    contact = api.contact(org)
    deal = api.deal(org, contact)
    assert (deal["stage"], deal["probability"], deal["contact_name"]) == ("new", 10, "Priya Raman")
    edited = client.put(f"/api/deals/{deal['id']}", json=deal | {"stage": "proposal"}).json()
    assert edited["probability"] == 40
    moved = client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "lost", "index": 0, "lost_reason": "Budget"}
    ).json()
    assert (moved["stage"], moved["probability"], moved["lost_reason"], moved["close_date"]) == (
        "lost",
        0,
        "Budget",
        "2026-12-15",
    )
    timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert [a["description"] for a in timeline][:2] == [
        "Moved from Proposal to Lost",
        "Moved from New to Proposal",
    ]
    assert len(client.get("/api/deals").json()) == 1
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404


def test_activity_endpoints(client, api):
    org = api.org()
    contact = api.contact(org)
    deal = api.deal(org, contact)
    a = api.activity(
        contact_id=contact["id"],
        deal_id=deal["id"],
        follow_up_date="2026-12-20",
        occurred_at="2026-12-14T09:30",
    )
    assert (a["contact_name"], a["deal_name"], a["occurred_at"]) == (
        "Priya Raman",
        "Risk reports",
        "2026-12-14T09:30:00",
    )
    done = client.patch(f"/api/activities/{a['id']}/done", json={"done": True}).json()
    assert done["done"] is True
    r = client.put(
        f"/api/activities/{a['id']}",
        json={"type": "call", "description": "Called", "contact_id": contact["id"]},
    )
    assert r.json()["type"] == "call" and r.json()["deal_id"] is None
    assert len(client.get("/api/activities").json()) == 2  # plus the "Added at New" entry
    stage_entry = next(
        x for x in client.get("/api/activities").json() if x["type"] == "stage_change"
    )
    assert client.delete(f"/api/activities/{stage_entry['id']}").status_code == 409
    assert (
        client.put(
            f"/api/activities/{stage_entry['id']}",
            json={"type": "note", "description": "x", "deal_id": deal["id"]},
        ).status_code
        == 409
    )
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204


def test_validation_over_http(client, api):
    org = api.org()
    cases = [
        ("/organizations", {"name": ""}, "Enter a name"),
        (
            "/contacts",
            {"name": "A", "status": "vip"},
            "Choose a status: Lead, Qualified or Customer",
        ),
        (
            "/contacts",
            {"name": "A", "email": "nope"},
            "Enter an email address like name@example.com",
        ),
        (
            "/deals",
            {"name": "D", "organization_id": org["id"], "value": -5, "close_date": "2027-01-01"},
            "Enter a value in whole dollars, 0 or more",
        ),
        (
            "/deals",
            {
                "name": "D",
                "organization_id": org["id"],
                "value": 5,
                "probability": 150,
                "close_date": "2027-01-01",
            },
            "Enter a probability from 0 to 100",
        ),
        ("/deals", {"name": "D", "value": 5, "close_date": "2027-01-01"}, "Choose an organization"),
        (
            "/deals",
            {"name": "D", "organization_id": org["id"], "value": 5, "close_date": "soon"},
            "Close date must be a valid date",
        ),
        ("/activities", {"type": "note", "description": "x"}, "Choose a contact or a deal"),
        ("/activities", {"type": "note", "description": " ", "deal_id": 1}, "Enter a description"),
    ]
    for path, body, message in cases:
        r = client.post(f"/api{path}", json=body)
        assert r.status_code == 422, (path, r.text)
        assert r.json()["detail"] == message


def test_deal_contact_must_be_at_organization(client, api):
    org, other = api.org(), api.org(name="Other")
    outsider = api.contact(other)
    r = client.post(
        "/api/deals",
        json={
            "name": "D",
            "organization_id": org["id"],
            "contact_id": outsider["id"],
            "value": 1,
            "close_date": "2027-01-01",
        },
    )
    assert r.status_code == 422
    assert r.json()["detail"] == "Choose a main contact who works at this deal's organization"


def test_move_endpoint_positions(client, api):
    org = api.org()
    ids = [api.deal(org, name=n)["id"] for n in "abc"]
    client.post(f"/api/deals/{ids[2]}/move", json={"stage": "new", "index": 0})
    order = sorted((d for d in client.get("/api/deals").json()), key=lambda d: d["position"])
    assert [d["name"] for d in order] == ["c", "a", "b"]
