"""Each test gets its own empty database in a temporary folder."""

import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture
def client(tmp_path):
    app = create_app(tmp_path / "test.db", seed_if_new=False)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def engine(client):
    return client.app.state.engine


def ok(response, status=200):
    assert response.status_code == status, response.text
    return response.json() if response.content else None


@pytest.fixture
def make(client):
    """Create records through the API with sensible defaults."""

    class Make:
        def org(self, **fields):
            return ok(client.post("/api/organizations", json={"name": "Acme Corp", **fields}), 201)

        def contact(self, **fields):
            return ok(client.post("/api/contacts", json={"name": "Ada Lovelace", **fields}), 201)

        def deal(self, **fields):
            body = {"name": "Big deal", "value": 10000, **fields}
            return ok(client.post("/api/deals", json=body), 201)

        def activity(self, **fields):
            body = {"type": "note", "description": "Something happened", **fields}
            return ok(client.post("/api/activities", json=body), 201)

    return Make()
