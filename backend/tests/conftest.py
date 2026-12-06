import shutil
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))


@pytest.fixture()
def registry(tmp_path, monkeypatch):
    """Copy the real registry so activation tests never touch the original."""
    dst = tmp_path / "model_registry"
    shutil.copytree(ROOT / "model_registry", dst)
    monkeypatch.setenv("MODEL_REGISTRY_DIR", str(dst))
    from app.config import settings
    monkeypatch.setattr(settings, "model_registry_dir", dst)
    return dst


@pytest.fixture(autouse=True)
def stub_llm_endpoint(monkeypatch):
    """The LLM is the only report generator, and the suite must pass without
    a real Ollama: stub the OpenAI-compatible chat endpoint it calls.
    Tests that need the LLM *down* re-patch httpx.post to raise (their own
    monkeypatch wins over this one)."""

    class _Resp:
        def raise_for_status(self):
            pass

        def json(self):
            return {"choices": [{"message": {"content": "Stub LLM report: the model flagged the top finding. [1]"}}]}

    monkeypatch.setattr("app.generation.generators.httpx.post", lambda *a, **k: _Resp())
    yield


@pytest.fixture(autouse=True)
def offline_embedder(monkeypatch):
    """The suite must pass offline and fast: the app default embedder is
    sentence-transformers, but API tests use TF-IDF (retrieval behaviour
    itself, including the embedding path, is covered in test_rag_generation
    with a fake embedder)."""
    from app.config import settings
    monkeypatch.setattr(settings, "embedder", "tfidf")
    monkeypatch.setattr(settings, "retrieval_min_score", 0.15)
    yield


@pytest.fixture()
def client(registry):
    from app.main import app
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def fake_db():
    """Inject a mongomock client so auth/history tests need no live MongoDB."""
    import mongomock

    from app.db import set_client_for_testing

    mock = mongomock.MongoClient()
    set_client_for_testing(mock)
    yield mock
    set_client_for_testing(None)


@pytest.fixture()
def auth_headers(client, fake_db):
    """Register a fresh user and return Authorization headers for it."""
    r = client.post("/api/v1/auth/register", json={"name": "Test User", "email": "test@example.com", "password": "password123"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def xray():
    return (Path(__file__).parent / "sample_xray.png").read_bytes()
