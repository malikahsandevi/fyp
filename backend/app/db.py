"""MongoDB access layer (pymongo, synchronous — call via run_in_threadpool).

Design rules:
- The database is an enhancement, never a single point of failure for
  inference: if MongoDB is unreachable, get_db() returns None, analysis
  still works, history saving is skipped with a warning, and the history /
  auth endpoints answer a clear 503.
- Tests (and the live-verification harness) can inject a replacement client
  (e.g. mongomock.MongoClient) via set_client_for_testing().
"""
import logging

from pymongo import MongoClient
from pymongo.errors import PyMongoError

from .config import settings

log = logging.getLogger("medvision.db")

_client = None
_client_failed = False
_injected_client = None


def set_client_for_testing(client) -> None:
    """Inject a MongoClient-compatible object (mongomock in tests)."""
    global _injected_client, _client, _client_failed
    _injected_client = client
    _client = None
    _client_failed = False


def _get_client():
    global _client, _client_failed
    if _injected_client is not None:
        return _injected_client
    if _client is not None:
        return _client
    if _client_failed:
        return None
    try:
        client = MongoClient(
            settings.mongodb_url,
            serverSelectionTimeoutMS=settings.mongodb_timeout_ms,
            connectTimeoutMS=settings.mongodb_timeout_ms,
        )
        client.admin.command("ping")
        _client = client
        log.info("Connected to MongoDB at %s (db=%s)", settings.mongodb_url, settings.mongodb_db)
        return _client
    except PyMongoError as exc:
        _client_failed = True
        log.warning("MongoDB unavailable (%s) — running without database features", exc)
        return None


def reset_connection() -> None:
    """Drop the cached client so the next get_db() retries the connection."""
    global _client, _client_failed
    if _client is not None:
        try:
            _client.close()
        except Exception:
            pass
    _client = None
    _client_failed = False


def get_db():
    """Return the database handle, or None when MongoDB is unreachable."""
    client = _get_client()
    if client is None:
        return None
    try:
        db = client[settings.mongodb_db]
        # Cheap liveness check so a server that died mid-run degrades to
        # "no DB" instead of raising inside request handlers.
        client.admin.command("ping")
        return db
    except PyMongoError as exc:
        log.warning("MongoDB ping failed: %s", exc)
        reset_connection()
        return None


def ensure_indexes(db) -> None:
    """Idempotent index setup; safe to call on every startup."""
    try:
        db.users.create_index("email", unique=True)
        db.analyses.create_index([("user_id", 1), ("created_at", -1)])
    except PyMongoError as exc:
        log.warning("Could not create indexes: %s", exc)
