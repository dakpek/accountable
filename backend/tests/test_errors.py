def test_404_missing_record(client):
    for path in ["/api/organizations/9", "/api/contacts/9", "/api/deals/9"]:
        r = client.get(path)
        assert r.status_code == 404
        assert r.json()["detail"].startswith("That ")
    r = client.put("/api/activities/9", json={"type": "note", "description": "x", "contact_id": 1})
    assert r.status_code == 404
    assert r.json() == {"detail": "That activity doesn't exist."}


def test_404_unknown_route(client):
    r = client.get("/api/nothing-here")
    assert r.status_code == 404
    assert r.json() == {"detail": "That page doesn't exist."}


def test_409_blocked(client, api):
    org = api.org()
    contact = api.contact(org)
    api.deal(org, contact, name="Fleet tracking")
    r = client.delete(f"/api/contacts/{contact['id']}")
    assert r.status_code == 409
    assert (
        r.json()["detail"]
        == "Priya Raman is the main contact on Fleet tracking. Give those deals another contact first."
    )


def test_422_plain_messages(client):
    r = client.post("/api/organizations", json={})
    assert r.status_code == 422
    assert r.json()["detail"] == "Name is required"
    r = client.post(
        "/api/organizations", content="not json", headers={"content-type": "application/json"}
    )
    assert r.status_code == 422
    assert r.json()["detail"] == "The request couldn't be read"
    r = client.post("/api/deals/1/move", json={"stage": "done", "index": 0})
    assert r.status_code == 422
    assert r.json()["detail"] == "Choose a valid stage"
    r = client.get("/api/deals/abc")
    assert r.status_code == 422
    assert "whole number" in r.json()["detail"]


def test_422_text_fields_must_be_text(client):
    for value in (123, 0, False, ["x"], {"a": 1}):
        r = client.post("/api/organizations", json={"name": value})
        assert r.status_code == 422
        assert r.json()["detail"] == "Name must be text"
        r = client.post("/api/contacts", json={"name": "Priya", "job_title": value})
        assert r.status_code == 422
        assert r.json()["detail"] == "Job title must be text"
    r = client.post("/api/organizations", json={"name": None})
    assert r.status_code == 422
    assert r.json()["detail"] == "Enter a name"
