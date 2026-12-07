"""User accounts: bcrypt password hashing + JWT (PyJWT) bearer auth.

Passwords are hashed with bcrypt directly (72-byte input limit handled by
truncation, per bcrypt semantics). Tokens are HS256 JWTs carrying the user
id (`sub`), email and expiry; the secret comes from JWT_SECRET.
"""
import logging
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Header, HTTPException
from pymongo.errors import DuplicateKeyError, PyMongoError

from .config import settings
from .db import get_db

log = logging.getLogger("medvision.auth")

DB_UNAVAILABLE = "Database unavailable — accounts and history need MongoDB. Please try again later."


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8")[:72], bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8")[:72], password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_token(user: dict) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user["_id"]),
        "email": user["email"],
        "name": user["name"],
        "iat": now,
        "exp": now + timedelta(days=settings.jwt_expire_days),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def _decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(401, "Session expired — please log in again") from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(401, "Invalid or missing authentication token") from exc


def public_user(user: dict) -> dict:
    return {
        "id": str(user["_id"]),
        "name": user["name"],
        "email": user["email"],
        "created_at": user["created_at"].isoformat() if isinstance(user.get("created_at"), datetime) else user.get("created_at"),
    }


def register_user(name: str, email: str, password: str) -> dict:
    """Create a user; raises HTTPException(400/503) with a UI-ready message."""
    db = get_db()
    if db is None:
        raise HTTPException(503, DB_UNAVAILABLE)
    email = email.strip().lower()
    existing = db.users.find_one({"email": email})
    if existing is not None:
        raise HTTPException(400, "An account with this email already exists. Please log in instead.")
    doc = {
        "name": name.strip(),
        "email": email,
        "password_hash": hash_password(password),
        "created_at": datetime.now(timezone.utc),
    }
    try:
        result = db.users.insert_one(doc)
    except DuplicateKeyError as exc:
        raise HTTPException(400, "An account with this email already exists. Please log in instead.") from exc
    except PyMongoError as exc:
        log.warning("Register insert failed: %s", exc)
        raise HTTPException(503, DB_UNAVAILABLE) from exc
    doc["_id"] = result.inserted_id
    return doc


def update_user_profile(user: dict, name: str | None, email: str | None, current_password: str) -> dict:
    """Update the display name and/or the sign-in email.

    Every profile change is confirmed with the account's current password
    (bcrypt-verified) first — a session token alone must not be enough to
    move the sign-in email to an address the owner does not control. The
    email must stay unique across accounts. Returns the refreshed user
    document.
    """
    if not verify_password(current_password, user.get("password_hash", "")):
        raise HTTPException(400, "Current password is incorrect")
    updates: dict = {}
    if name is not None:
        updates["name"] = name.strip()
    if email is not None:
        updates["email"] = email.strip().lower()
    db = get_db()
    if db is None:
        raise HTTPException(503, DB_UNAVAILABLE)
    try:
        new_email = updates.get("email")
        if new_email is not None and new_email != user.get("email"):
            clash = db.users.find_one({"email": new_email})
            if clash is not None and clash.get("_id") != user.get("_id"):
                raise HTTPException(400, "Email is already in use")
        if updates:
            try:
                db.users.update_one({"_id": user["_id"]}, {"$set": updates})
            except DuplicateKeyError as exc:
                raise HTTPException(400, "Email is already in use") from exc
        fresh = db.users.find_one({"_id": user["_id"]})
    except HTTPException:
        raise
    except PyMongoError as exc:
        log.warning("Profile update failed: %s", exc)
        raise HTTPException(503, DB_UNAVAILABLE) from exc
    if fresh is None:
        raise HTTPException(401, "Account no longer exists — please log in again")
    return fresh


def change_user_password(user: dict, current_password: str, new_password: str) -> None:
    """Verify the current password (bcrypt) before storing the new hash."""
    if not verify_password(current_password, user.get("password_hash", "")):
        raise HTTPException(400, "Current password is incorrect")
    if verify_password(new_password, user.get("password_hash", "")):
        raise HTTPException(400, "New password must be different from the current password")
    db = get_db()
    if db is None:
        raise HTTPException(503, DB_UNAVAILABLE)
    try:
        db.users.update_one({"_id": user["_id"]}, {"$set": {"password_hash": hash_password(new_password)}})
    except PyMongoError as exc:
        log.warning("Password change failed: %s", exc)
        raise HTTPException(503, DB_UNAVAILABLE) from exc


def authenticate_user(email: str, password: str) -> dict:
    db = get_db()
    if db is None:
        raise HTTPException(503, DB_UNAVAILABLE)
    try:
        user = db.users.find_one({"email": email.strip().lower()})
    except PyMongoError as exc:
        log.warning("Login lookup failed: %s", exc)
        raise HTTPException(503, DB_UNAVAILABLE) from exc
    if user is None or not verify_password(password, user.get("password_hash", "")):
        raise HTTPException(401, "Invalid email or password")
    return user


def require_user(authorization: str | None = Header(default=None)) -> dict:
    """FastAPI dependency: resolve the Bearer token to a user document."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Authentication required — please log in")
    payload = _decode_token(authorization[len("Bearer "):].strip())
    db = get_db()
    if db is None:
        raise HTTPException(503, DB_UNAVAILABLE)
    from bson import ObjectId
    from bson.errors import InvalidId

    try:
        oid = ObjectId(payload["sub"])
    except (InvalidId, KeyError) as exc:
        raise HTTPException(401, "Invalid authentication token") from exc
    try:
        user = db.users.find_one({"_id": oid})
    except PyMongoError as exc:
        log.warning("Token user lookup failed: %s", exc)
        raise HTTPException(503, DB_UNAVAILABLE) from exc
    if user is None:
        raise HTTPException(401, "Account no longer exists — please log in again")
    return user
