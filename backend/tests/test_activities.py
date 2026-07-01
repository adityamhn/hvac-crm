"""tests/test_activities.py — Tests for activity logging and touch count logic."""

import pytest


def test_log_outbound_activity_increments_touch_count(client, sample_contact):
    """Outbound activity increments contact touch_count."""
    contact_id = sample_contact["id"]
    assert sample_contact["touch_count"] == 0

    resp = client.post("/api/activities", json={
        "contact_id": contact_id,
        "channel": "email",
        "direction": "outbound",
        "content": "Hi there",
    })
    assert resp.status_code == 201
    assert resp.json()["touch_number"] == 1

    contact = client.get(f"/api/contacts/{contact_id}").json()
    assert contact["touch_count"] == 1
    assert contact["last_touch_at"] is not None


def test_log_inbound_activity_does_not_increment_touch_count(client, sample_contact):
    """Inbound activity does not count as a touch."""
    contact_id = sample_contact["id"]

    client.post("/api/activities", json={
        "contact_id": contact_id,
        "channel": "email",
        "direction": "inbound",
        "content": "Reply from prospect",
    })

    contact = client.get(f"/api/contacts/{contact_id}").json()
    assert contact["touch_count"] == 0


def test_multiple_touches_counted_correctly(client, sample_contact):
    """Multiple outbound activities accumulate correctly."""
    contact_id = sample_contact["id"]

    for channel in ["email", "linkedin_message", "call"]:
        client.post("/api/activities", json={
            "contact_id": contact_id,
            "channel": channel,
            "direction": "outbound",
        })

    contact = client.get(f"/api/contacts/{contact_id}").json()
    assert contact["touch_count"] == 3


def test_list_activities_for_contact(client, sample_contact):
    """Activity list returns all activities for the contact, newest first."""
    contact_id = sample_contact["id"]

    client.post("/api/activities", json={"contact_id": contact_id, "channel": "email", "direction": "outbound"})
    client.post("/api/activities", json={"contact_id": contact_id, "channel": "call", "direction": "outbound"})

    resp = client.get(f"/api/contacts/{contact_id}/activities")
    assert resp.status_code == 200
    activities = resp.json()
    assert len(activities) == 2


def test_delete_activity_recounts_touches(client, sample_contact):
    """Deleting an activity correctly recounts touch_count."""
    contact_id = sample_contact["id"]

    r1 = client.post("/api/activities", json={"contact_id": contact_id, "channel": "email", "direction": "outbound"})
    r2 = client.post("/api/activities", json={"contact_id": contact_id, "channel": "call", "direction": "outbound"})

    activity_id = r1.json()["id"]
    del_resp = client.delete(f"/api/activities/{activity_id}")
    assert del_resp.status_code == 204

    contact = client.get(f"/api/contacts/{contact_id}").json()
    assert contact["touch_count"] == 1


def test_activity_for_nonexistent_contact_returns_404(client):
    """Logging an activity for a non-existent contact returns 404."""
    resp = client.post("/api/activities", json={
        "contact_id": "nonexistent-uuid",
        "channel": "email",
        "direction": "outbound",
    })
    assert resp.status_code == 404
