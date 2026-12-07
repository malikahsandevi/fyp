"""Auth + MongoDB history tests — mongomock-backed, no live MongoDB needed."""
REGISTER = {"name": "Ahsan Tester", "email": "ahsan@example.com", "password": "password123"}


def _register(client, body=REGISTER):
    return client.post("/api/v1/auth/register", json=body)


def _headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_register_login_me(client, fake_db):
    r = _register(client)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["token_type"] == "bearer" and body["access_token"]
    assert body["user"]["email"] == REGISTER["email"] and body["user"]["name"] == REGISTER["name"]
    assert body["user"]["created_at"]  # real member-since timestamp

    me = client.get("/api/v1/auth/me", headers=_headers(body["access_token"]))
    assert me.status_code == 200 and me.json()["email"] == REGISTER["email"]

    login = client.post("/api/v1/auth/login", json={"email": REGISTER["email"], "password": REGISTER["password"]})
    assert login.status_code == 200 and login.json()["access_token"]


def test_register_duplicate_email_rejected(client, fake_db):
    assert _register(client).status_code == 200
    r = _register(client)
    assert r.status_code == 400 and "already exists" in r.json()["detail"]


def test_register_validation(client, fake_db):
    assert client.post("/api/v1/auth/register", json={"name": "X", "email": "not-an-email", "password": "password123"}).status_code == 400
    assert client.post("/api/v1/auth/register", json={"name": "X", "email": "x@example.com", "password": "short"}).status_code == 400
    assert client.post("/api/v1/auth/register", json={"name": "", "email": "x@example.com", "password": "password123"}).status_code in (400, 422)


def test_login_wrong_password_and_unknown_email(client, fake_db):
    assert _register(client).status_code == 200
    assert client.post("/api/v1/auth/login", json={"email": REGISTER["email"], "password": "wrong-password"}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": "ghost@example.com", "password": "password123"}).status_code == 401


def test_protected_endpoints_require_token(client, fake_db, xray):
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/history").status_code == 401
    assert client.get("/api/v1/history/stats").status_code == 401
    assert client.post("/api/v1/analyze", files={"file": ("x.png", xray, "image/png")}).status_code == 401
    assert client.get("/api/v1/auth/me", headers=_headers("not-a-real-token")).status_code == 401


def test_public_endpoints_stay_public(client, fake_db):
    assert client.get("/health").status_code == 200
    assert client.get("/api/v1/model").status_code == 200
    assert client.get("/api/v1/models").status_code == 200
    assert client.get("/api/v1/knowledge").status_code == 200


def test_analyze_saves_history_and_owner_isolation(client, fake_db, xray):
    token_a = _register(client).json()["access_token"]
    token_b = _register(client, {"name": "Other User", "email": "other@example.com", "password": "password123"}).json()["access_token"]

    r = client.post("/api/v1/analyze", files={"file": ("sample_xray.png", xray, "image/png")}, headers=_headers(token_a))
    assert r.status_code == 200, r.text
    analysis_id = r.json()["analysis_id"]
    assert analysis_id  # saved to the DB

    # Owner sees it in list, detail and stats.
    lst = client.get("/api/v1/history", headers=_headers(token_a))
    assert lst.status_code == 200
    assert lst.json()["total"] == 1 and lst.json()["items"][0]["id"] == analysis_id
    assert lst.json()["items"][0]["file_name"] == "sample_xray.png"

    detail = client.get(f"/api/v1/history/{analysis_id}", headers=_headers(token_a))
    assert detail.status_code == 200
    assert detail.json()["result"]["predictions"] == r.json()["predictions"]

    stats = client.get("/api/v1/history/stats", headers=_headers(token_a))
    assert stats.json()["total_scans"] == 1 and stats.json()["last_activity"]

    # The other user sees none of it.
    assert client.get("/api/v1/history", headers=_headers(token_b)).json()["total"] == 0
    assert client.get(f"/api/v1/history/{analysis_id}", headers=_headers(token_b)).status_code == 404
    assert client.delete(f"/api/v1/history/{analysis_id}", headers=_headers(token_b)).status_code == 404

    # Owner can delete; afterwards it is gone.
    assert client.delete(f"/api/v1/history/{analysis_id}", headers=_headers(token_a)).status_code == 200
    assert client.get(f"/api/v1/history/{analysis_id}", headers=_headers(token_a)).status_code == 404
    assert client.get("/api/v1/history/stats", headers=_headers(token_a)).json()["total_scans"] == 0


def test_analyze_stores_images_and_list_stays_light(client, fake_db, xray):
    """History records persist the report images (original + Grad-CAM);
    the detail endpoint returns them, the list endpoint must not."""
    import base64
    from io import BytesIO

    from PIL import Image

    token = _register(client).json()["access_token"]
    r = client.post("/api/v1/analyze", files={"file": ("sample_xray.png", xray, "image/png")}, headers=_headers(token))
    assert r.status_code == 200, r.text
    analysis_id = r.json()["analysis_id"]
    assert analysis_id

    item = client.get("/api/v1/history", headers=_headers(token)).json()["items"][0]
    assert "images" not in item  # list payloads stay light

    detail = client.get(f"/api/v1/history/{analysis_id}", headers=_headers(token)).json()
    images = detail["images"]
    assert images and images["original"] and images["gradcam"]

    original = base64.b64decode(images["original"])
    assert original[:3] == b"\xff\xd8\xff"  # JPEG
    with Image.open(BytesIO(original)) as im:
        assert max(im.size) <= 1024  # downscaled for storage

    gradcam = base64.b64decode(images["gradcam"])
    assert gradcam[:8] == b"\x89PNG\r\n\x1a\n"  # PNG

    # Each stored image respects the ~4 MB base64 guard.
    assert len(images["original"]) <= 4 * 1024 * 1024
    assert len(images["gradcam"]) <= 4 * 1024 * 1024


def test_stored_document_is_single_copy(client, fake_db, xray):
    """The analyses document stores the analyze payload ONCE (inside
    "result"): no duplicated top-level predictions/findings/report, no
    derived repeats (grounded, manual_review_required, model_version),
    and no always-None image.size_bytes."""
    from app.config import settings

    token = _register(client).json()["access_token"]
    r = client.post("/api/v1/analyze", files={"file": ("sample_xray.png", xray, "image/png")}, headers=_headers(token))
    assert r.status_code == 200, r.text

    doc = fake_db[settings.mongodb_db].analyses.find_one()
    assert doc is not None
    assert set(doc) == {"_id", "user_id", "file_name", "image", "result", "images", "created_at"}
    for dup in ("predictions", "findings", "report", "grounded", "manual_review_required", "model_version"):
        assert dup not in doc
    assert set(doc["image"]) == {"width", "height", "format"}

    # The single stored payload is the complete analyze result.
    assert doc["result"]["predictions"] == r.json()["predictions"]
    assert doc["result"]["findings"] == r.json()["findings"]
    assert doc["result"]["report"]["provider"] == r.json()["report"]["provider"]
    assert doc["result"]["model_version"] == r.json()["model_version"]


def test_update_profile_name(client, fake_db):
    token = _register(client).json()["access_token"]
    r = client.patch(
        "/api/v1/auth/me",
        json={"name": "Ahsan A.", "current_password": REGISTER["password"]},
        headers=_headers(token),
    )
    assert r.status_code == 200, r.text
    assert r.json()["name"] == "Ahsan A."
    assert r.json()["email"] == REGISTER["email"]  # email untouched by a name-only save

    me = client.get("/api/v1/auth/me", headers=_headers(token))
    assert me.json()["name"] == "Ahsan A."

    # Blank names are rejected; unauthenticated calls are rejected.
    assert client.patch(
        "/api/v1/auth/me",
        json={"name": "   ", "current_password": REGISTER["password"]},
        headers=_headers(token),
    ).status_code == 400
    assert client.patch(
        "/api/v1/auth/me",
        json={"name": "Nobody", "current_password": REGISTER["password"]},
    ).status_code == 401


def test_update_profile_requires_current_password(client, fake_db):
    token = _register(client).json()["access_token"]
    url = "/api/v1/auth/me"

    # Missing password and wrong password are both rejected, changing nothing.
    r = client.patch(url, json={"name": "No Password"}, headers=_headers(token))
    assert r.status_code == 400 and "Current password is required" in r.json()["detail"]
    r = client.patch(
        url,
        json={"name": "Wrong Password", "current_password": "not-the-password"},
        headers=_headers(token),
    )
    assert r.status_code == 400 and "Current password is incorrect" in r.json()["detail"]

    me = client.get(url, headers=_headers(token))
    assert me.json()["name"] == REGISTER["name"]


def test_update_profile_email_change(client, fake_db):
    token = _register(client).json()["access_token"]
    r = client.patch(
        "/api/v1/auth/me",
        json={"name": "Ahsan Renamed", "email": "new-address@example.com", "current_password": REGISTER["password"]},
        headers=_headers(token),
    )
    assert r.status_code == 200, r.text
    assert r.json()["email"] == "new-address@example.com"
    assert r.json()["name"] == "Ahsan Renamed"

    me = client.get("/api/v1/auth/me", headers=_headers(token))
    assert me.json()["email"] == "new-address@example.com"

    # The old email no longer signs in; the new one does (same password).
    assert client.post("/api/v1/auth/login", json={"email": REGISTER["email"], "password": REGISTER["password"]}).status_code == 401
    login = client.post("/api/v1/auth/login", json={"email": "new-address@example.com", "password": REGISTER["password"]})
    assert login.status_code == 200 and login.json()["user"]["email"] == "new-address@example.com"


def test_update_profile_duplicate_email_rejected(client, fake_db):
    token = _register(client).json()["access_token"]
    other = {"name": "Other User", "email": "other@example.com", "password": "password123"}
    assert _register(client, other).status_code == 200

    r = client.patch(
        "/api/v1/auth/me",
        json={"email": "other@example.com", "current_password": REGISTER["password"]},
        headers=_headers(token),
    )
    assert r.status_code == 400 and "Email is already in use" in r.json()["detail"]

    me = client.get("/api/v1/auth/me", headers=_headers(token))
    assert me.json()["email"] == REGISTER["email"]  # unchanged


def test_update_profile_invalid_email_rejected(client, fake_db):
    token = _register(client).json()["access_token"]
    r = client.patch(
        "/api/v1/auth/me",
        json={"email": "not-an-email", "current_password": REGISTER["password"]},
        headers=_headers(token),
    )
    assert r.status_code == 400 and "valid email" in r.json()["detail"]

    me = client.get("/api/v1/auth/me", headers=_headers(token))
    assert me.json()["email"] == REGISTER["email"]  # unchanged


def test_change_password_flow(client, fake_db):
    token = _register(client).json()["access_token"]
    url = "/api/v1/auth/change-password"

    # Wrong current password, too-short new password, and same-as-current
    # are all rejected without changing anything.
    r = client.post(url, json={"current_password": "not-the-password", "new_password": "newpassword456"}, headers=_headers(token))
    assert r.status_code == 400 and "Current password is incorrect" in r.json()["detail"]
    assert client.post(url, json={"current_password": REGISTER["password"], "new_password": "short"}, headers=_headers(token)).status_code == 400
    assert client.post(url, json={"current_password": REGISTER["password"], "new_password": REGISTER["password"]}, headers=_headers(token)).status_code == 400
    assert client.post(url, json={"current_password": REGISTER["password"], "new_password": "newpassword456"}).status_code == 401

    r = client.post(url, json={"current_password": REGISTER["password"], "new_password": "newpassword456"}, headers=_headers(token))
    assert r.status_code == 200 and r.json()["changed"] is True

    # Old password no longer logs in; the new one does.
    assert client.post("/api/v1/auth/login", json={"email": REGISTER["email"], "password": REGISTER["password"]}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": REGISTER["email"], "password": "newpassword456"}).status_code == 200


def test_history_thumbnail_serves_uploaded_image(client, fake_db, xray):
    token_a = _register(client).json()["access_token"]
    token_b = _register(client, {"name": "Other User", "email": "other@example.com", "password": "password123"}).json()["access_token"]
    r = client.post("/api/v1/analyze", files={"file": ("sample_xray.png", xray, "image/png")}, headers=_headers(token_a))
    assert r.status_code == 200, r.text
    analysis_id = r.json()["analysis_id"]

    thumb = client.get(f"/api/v1/history/{analysis_id}/thumbnail", headers=_headers(token_a))
    assert thumb.status_code == 200
    assert thumb.headers["content-type"] == "image/jpeg"
    assert thumb.content[:3] == b"\xff\xd8\xff"  # the stored original upload, as JPEG

    # Owner-only, and unknown ids 404.
    assert client.get(f"/api/v1/history/{analysis_id}/thumbnail", headers=_headers(token_b)).status_code == 404
    assert client.get("/api/v1/history/656565656565656565656565/thumbnail", headers=_headers(token_a)).status_code == 404
    assert client.get(f"/api/v1/history/{analysis_id}/thumbnail").status_code == 401


def test_history_thumbnail_missing_for_legacy_record(client, fake_db):
    """Records saved before image persistence (images=None) have no
    thumbnail — the endpoint 404s so the UI uses its placeholder."""
    from datetime import datetime, timezone

    from bson import ObjectId

    from app.config import settings

    reg = _register(client).json()
    token, uid = reg["access_token"], reg["user"]["id"]
    oid = ObjectId()
    fake_db[settings.mongodb_db].analyses.insert_one(
        {
            "_id": oid,
            "user_id": uid,
            "file_name": "legacy.png",
            "image": {"width": 10, "height": 10, "format": "PNG"},
            "result": {"predictions": []},
            "images": None,
            "created_at": datetime.now(timezone.utc),
        }
    )
    assert client.get(f"/api/v1/history/{oid}/thumbnail", headers=_headers(token)).status_code == 404


def test_history_db_down_returns_503(client, fake_db, monkeypatch):
    """With a valid token but the DB gone, history answers a clear 503."""
    import app.api.routes as routes

    token = _register(client).json()["access_token"]
    monkeypatch.setattr(routes, "get_db", lambda: None)
    assert client.get("/api/v1/history", headers=_headers(token)).status_code == 503


def test_analyze_fails_and_stores_nothing_when_llm_down(client, fake_db, xray, monkeypatch):
    """Ollama unreachable -> analyze answers a clear 503 naming the AI
    report generator, and NO analysis record is stored (no template
    fallback, no partial fake report)."""
    from app.config import settings

    def boom(*a, **k):
        raise ConnectionError("connection refused — Ollama is off")

    # This test's own patch wins over the conftest stub.
    monkeypatch.setattr("app.generation.generators.httpx.post", boom)

    token = _register(client).json()["access_token"]
    r = client.post("/api/v1/analyze", files={"file": ("sample_xray.png", xray, "image/png")}, headers=_headers(token))
    assert r.status_code == 503, r.text
    detail = r.json()["detail"]
    assert "Ollama" in detail and "No report was generated" in detail

    # Nothing was stored for anyone.
    assert fake_db[settings.mongodb_db].analyses.count_documents({}) == 0
    assert client.get("/api/v1/history", headers=_headers(token)).json()["total"] == 0
    assert client.get("/api/v1/history/stats", headers=_headers(token)).json()["total_scans"] == 0
