"""
tests/conftest.py — Shared pytest fixtures for the Founder CRM test suite.

Centralises db_session and client fixtures so all test files can use them
without redefining. Ensures every test gets an isolated in-memory database.
"""

import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
import models  # noqa: F401 — registers all tables with Base.metadata


@pytest.fixture(scope="function")
def db_session():
    """Fresh in-memory SQLite DB with all tables and seed data for each test."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    session = Session()

    # Seed pipeline stages.
    from models.contact import PipelineStage
    stages = [
        ("Prospecting", 0, False), ("Qualified", 1, False),
        ("Meeting", 2, False), ("Proposal", 3, False), ("Negotiation", 4, False),
        ("Dropped", 5, True), ("Closed-Won", 6, True), ("Closed-Lost", 7, True),
    ]
    for name, order, terminal in stages:
        session.add(PipelineStage(id=str(uuid.uuid4()), name=name, order_index=order,
                                  gate_criteria=f"Gate for {name}", is_terminal=terminal))
    session.commit()

    yield session

    session.close()
    Base.metadata.drop_all(engine)


@pytest.fixture(scope="function")
def client(db_session):
    """TestClient wired to the in-memory database."""
    from main import app

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app, raise_server_exceptions=True) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def sample_contact(client):
    """Create and return a sample contact for tests that need one."""
    resp = client.post("/api/contacts", json={
        "full_name": "Test User",
        "company": "TestCo",
        "contact_type": "Sales",
        "direction": "D1",
    })
    assert resp.status_code == 201
    return resp.json()
