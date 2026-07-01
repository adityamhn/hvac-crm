"""
tests/test_smoke.py — Smoke tests for Milestone 1 endpoints.

All fixtures are defined in conftest.py (shared across the test suite).
"""

import json


def test_health_check(client):
    """Server is running and health endpoint returns 200."""
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_list_contacts_empty(client):
    """Contact list returns 200 with empty list on fresh database."""
    response = client.get("/api/contacts")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 0
    assert data["contacts"] == []


def test_create_contact(client):
    """Creating a contact stores it and returns the created record."""
    payload = {
        "full_name": "Alice Smith",
        "company": "Acme Corp",
        "role": "Head of Procurement",
        "email": "alice@acme.com",
        "contact_type": "Sales",
        "direction": "D1",
    }
    response = client.post("/api/contacts", json=payload)
    assert response.status_code == 201

    data = response.json()
    assert data["full_name"] == "Alice Smith"
    assert data["pipeline_stage"] == "Prospecting"
    assert data["touch_count"] == 0
    assert "id" in data


def test_create_contact_appears_in_list(client):
    client.post("/api/contacts", json={"full_name": "Bob Jones", "contact_type": "Interview"})
    response = client.get("/api/contacts")
    assert response.json()["total"] == 1


def test_get_contact_by_id(client):
    create_resp = client.post("/api/contacts", json={"full_name": "Carol White", "contact_type": "Advisor"})
    contact_id = create_resp.json()["id"]

    response = client.get(f"/api/contacts/{contact_id}")
    assert response.status_code == 200
    assert response.json()["full_name"] == "Carol White"


def test_get_nonexistent_contact_returns_404(client):
    assert client.get("/api/contacts/nonexistent-uuid").status_code == 404


def test_list_pipeline_stages(client):
    stages = client.get("/api/pipeline-stages").json()
    assert len(stages) == 8
    assert stages[0]["name"] == "Prospecting"
    terminal = {s["name"] for s in stages if s["is_terminal"]}
    assert terminal == {"Dropped", "Closed-Won", "Closed-Lost"}


def test_update_contact(client):
    create_resp = client.post("/api/contacts", json={"full_name": "Dave Kumar", "contact_type": "Sales"})
    contact_id = create_resp.json()["id"]

    patch_resp = client.patch(f"/api/contacts/{contact_id}", json={"pipeline_stage": "Qualified", "next_step": "Send cold email"})
    assert patch_resp.status_code == 200
    assert patch_resp.json()["pipeline_stage"] == "Qualified"
    assert patch_resp.json()["full_name"] == "Dave Kumar"


def test_search_contacts(client):
    client.post("/api/contacts", json={"full_name": "Emma Chen", "company": "TechCo", "contact_type": "Sales"})
    client.post("/api/contacts", json={"full_name": "Frank Lee", "email": "frank@othercorp.com", "contact_type": "Sales"})

    assert client.get("/api/contacts?search=Emma").json()["total"] == 1
    assert client.get("/api/contacts?search=TechCo").json()["total"] == 1
    assert client.get("/api/contacts?search=NoMatch").json()["total"] == 0


def test_delete_contact(client):
    create_resp = client.post("/api/contacts", json={"full_name": "To Delete", "contact_type": "Sales"})
    contact_id = create_resp.json()["id"]

    del_resp = client.delete(f"/api/contacts/{contact_id}")
    assert del_resp.status_code == 204
    assert client.get(f"/api/contacts/{contact_id}").status_code == 404
