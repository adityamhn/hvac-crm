"""tests/test_import_export.py — Tests for CSV import and export."""


def test_import_contacts(client):
    """Bulk import creates contacts correctly."""
    resp = client.post("/api/contacts/import", json={
        "contacts": [
            {"full_name": "Alice Chen", "company": "TechCo", "email": "alice@tech.com", "contact_type": "Sales"},
            {"full_name": "Bob Patel", "company": "LogiCo", "contact_type": "Interview"},
        ],
        "skip_duplicates": True,
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["created"] == 2
    assert data["skipped"] == 0
    assert data["errors"] == []

    contacts = client.get("/api/contacts").json()
    assert contacts["total"] == 2


def test_import_skips_duplicates(client):
    """Import with skip_duplicates=True skips contacts with matching emails."""
    client.post("/api/contacts/import", json={
        "contacts": [{"full_name": "Alice Chen", "email": "alice@tech.com", "contact_type": "Sales"}],
        "skip_duplicates": True,
    })

    resp = client.post("/api/contacts/import", json={
        "contacts": [{"full_name": "Alice Chen Again", "email": "alice@tech.com", "contact_type": "Sales"}],
        "skip_duplicates": True,
    })
    data = resp.json()
    assert data["created"] == 0
    assert data["skipped"] == 1


def test_import_skips_rows_without_name(client):
    """Rows missing full_name are skipped with an error message."""
    resp = client.post("/api/contacts/import", json={
        "contacts": [
            {"company": "NoCo", "contact_type": "Sales"},  # No name
            {"full_name": "Valid Person", "contact_type": "Sales"},
        ],
        "skip_duplicates": False,
    })
    data = resp.json()
    assert data["created"] == 1
    assert data["skipped"] == 1
    assert len(data["errors"]) == 1


def test_export_contacts_returns_csv(client):
    """Export endpoint returns CSV content with the right headers."""
    client.post("/api/contacts", json={"full_name": "Export Test", "contact_type": "Sales"})

    resp = client.get("/api/contacts/export")
    assert resp.status_code == 200
    assert "text/csv" in resp.headers["content-type"]
    content = resp.text
    assert "full_name" in content
    assert "Export Test" in content


def test_tags_endpoint_returns_all_tags(client):
    """Tags endpoint aggregates tags across all contacts."""
    client.post("/api/contacts", json={"full_name": "A", "contact_type": "Sales", "tags": ["procurement", "enterprise"]})
    client.post("/api/contacts", json={"full_name": "B", "contact_type": "Sales", "tags": ["procurement", "startup"]})

    resp = client.get("/api/contacts/tags/all")
    assert resp.status_code == 200
    tags = resp.json()["tags"]
    assert "procurement" in tags
    assert "enterprise" in tags
    assert "startup" in tags
    assert tags == sorted(tags)  # Should be alphabetically sorted.
