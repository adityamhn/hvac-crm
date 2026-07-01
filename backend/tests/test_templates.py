"""tests/test_templates.py — Tests for message template CRUD."""


def test_create_template(client):
    resp = client.post("/api/templates", json={
        "name": "My Cold Email",
        "channel": "email",
        "purpose": "cold_outreach",
        "body": "Hi {first_name}, ...",
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["name"] == "My Cold Email"
    assert data["channel"] == "email"


def test_list_templates(client):
    client.post("/api/templates", json={"name": "T1", "channel": "email", "purpose": "cold_outreach", "body": "body1"})
    client.post("/api/templates", json={"name": "T2", "channel": "linkedin", "purpose": "follow_up", "body": "body2"})

    resp = client.get("/api/templates")
    assert resp.status_code == 200
    assert len(resp.json()) == 2


def test_filter_templates_by_channel(client):
    client.post("/api/templates", json={"name": "Email", "channel": "email", "purpose": "cold_outreach", "body": "x"})
    client.post("/api/templates", json={"name": "LinkedIn", "channel": "linkedin", "purpose": "cold_outreach", "body": "y"})

    resp = client.get("/api/templates?channel=email")
    assert len(resp.json()) == 1
    assert resp.json()[0]["channel"] == "email"


def test_update_template(client):
    create = client.post("/api/templates", json={"name": "Old", "channel": "email", "purpose": "follow_up", "body": "old"})
    tid = create.json()["id"]

    patch = client.patch(f"/api/templates/{tid}", json={"name": "New", "body": "new body"})
    assert patch.status_code == 200
    assert patch.json()["name"] == "New"
    assert patch.json()["body"] == "new body"


def test_delete_template(client):
    create = client.post("/api/templates", json={"name": "Del", "channel": "whatsapp", "purpose": "follow_up", "body": "x"})
    tid = create.json()["id"]

    resp = client.delete(f"/api/templates/{tid}")
    assert resp.status_code == 204
    assert len(client.get("/api/templates").json()) == 0
