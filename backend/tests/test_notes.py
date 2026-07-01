"""tests/test_notes.py — Tests for notes CRUD."""


def test_create_note_for_contact(client, sample_contact):
    contact_id = sample_contact["id"]
    resp = client.post("/api/notes", json={"contact_id": contact_id, "body": "Great call today.", "kind": "debrief"})
    assert resp.status_code == 201
    data = resp.json()
    assert data["body"] == "Great call today."
    assert data["kind"] == "debrief"
    assert data["contact_id"] == contact_id


def test_list_notes_for_contact(client, sample_contact):
    contact_id = sample_contact["id"]
    client.post("/api/notes", json={"contact_id": contact_id, "body": "Note 1"})
    client.post("/api/notes", json={"contact_id": contact_id, "body": "Note 2"})

    resp = client.get(f"/api/contacts/{contact_id}/notes")
    assert resp.status_code == 200
    assert len(resp.json()) == 2


def test_update_note(client, sample_contact):
    contact_id = sample_contact["id"]
    create = client.post("/api/notes", json={"contact_id": contact_id, "body": "Original"})
    note_id = create.json()["id"]

    patch = client.patch(f"/api/notes/{note_id}", json={"body": "Updated", "kind": "prep"})
    assert patch.status_code == 200
    assert patch.json()["body"] == "Updated"
    assert patch.json()["kind"] == "prep"


def test_delete_note(client, sample_contact):
    contact_id = sample_contact["id"]
    create = client.post("/api/notes", json={"contact_id": contact_id, "body": "To delete"})
    note_id = create.json()["id"]

    del_resp = client.delete(f"/api/notes/{note_id}")
    assert del_resp.status_code == 204

    remaining = client.get(f"/api/contacts/{contact_id}/notes").json()
    assert len(remaining) == 0


def test_delete_nonexistent_note_returns_404(client):
    resp = client.delete("/api/notes/nonexistent-id")
    assert resp.status_code == 404
