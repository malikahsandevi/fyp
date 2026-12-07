import base64
import logging
import re
from datetime import datetime, timezone
from io import BytesIO

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, File, Header, HTTPException, Query, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field
from pymongo.errors import PyMongoError

from .. import auth as auth_mod
from ..config import settings
from ..db import get_db
from ..generation import GeneratorUnavailableError
from ..inference.gradcam import generate_gradcam_png
from ..inference.predictor import predict
from ..pipeline import DISCLAIMER, analyze

router = APIRouter()
ALLOWED_FORMATS = {"PNG", "JPEG"}
log = logging.getLogger("medvision.routes")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _require_admin(token: str | None):
    if settings.admin_token and token != settings.admin_token:
        raise HTTPException(status_code=401, detail="Invalid or missing X-Admin-Token")


async def _read_image(file: UploadFile) -> Image.Image:
    try:
        contents = await file.read(settings.max_file_bytes + 1)
    finally:
        await file.close()
    if not contents:
        raise HTTPException(400, "Upload a non-empty PNG or JPEG image")
    if len(contents) > settings.max_file_bytes:
        raise HTTPException(413, "Image must be 10 MB or smaller")
    try:
        with Image.open(BytesIO(contents)) as src:
            if src.format not in ALLOWED_FORMATS:
                raise HTTPException(415, "Only PNG and JPEG images are supported")
            if src.width * src.height > settings.max_image_pixels:
                raise HTTPException(413, "Image dimensions are too large")
            src.load()
            return src.copy()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise HTTPException(400, "File is not a valid image") from exc


# ---- health / info ----------------------------------------------------------
@router.get("/health")
def health(request: Request):
    s = request.app.state
    return {"status": "ok", "model_version": s.service.bundle["version"], "generator": s.generator.name, "knowledge_base": s.retriever.stats()}


@router.get("/api/v1/model")
def model_info(request: Request):
    return request.app.state.service.info()


# ---- model management (models are external to the backend) -------------------
@router.get("/api/v1/models")
def list_models(request: Request):
    return {"registry_dir": str(request.app.state.service.registry_dir), "versions": request.app.state.service.list_versions()}


class ActivateBody(BaseModel):
    version: str


@router.post("/api/v1/models/activate")
async def activate_model(body: ActivateBody, request: Request, x_admin_token: str | None = Header(default=None)):
    _require_admin(x_admin_token)
    try:
        await run_in_threadpool(request.app.state.service.activate, body.version)
    except (FileNotFoundError, ValueError, KeyError, RuntimeError) as exc:
        raise HTTPException(400, f"Could not activate '{body.version}': {exc}. Previous model is still active.") from exc
    return request.app.state.service.info()


@router.post("/api/v1/models/reload")
async def reload_model(request: Request, x_admin_token: str | None = Header(default=None)):
    _require_admin(x_admin_token)
    try:
        await run_in_threadpool(request.app.state.service.reload)
    except (FileNotFoundError, ValueError, KeyError, RuntimeError) as exc:
        raise HTTPException(400, f"Reload failed: {exc}. Previous model is still active.") from exc
    return request.app.state.service.info()


# ---- knowledge base ---------------------------------------------------------
@router.get("/api/v1/knowledge")
def knowledge_status(request: Request):
    return request.app.state.retriever.stats()


@router.post("/api/v1/knowledge/reload")
async def knowledge_reload(request: Request, x_admin_token: str | None = Header(default=None)):
    _require_admin(x_admin_token)
    await run_in_threadpool(request.app.state.retriever.build, settings.knowledge_base_dir)
    return request.app.state.retriever.stats()


# ---- auth -------------------------------------------------------------------
class RegisterBody(BaseModel):
    name: str = Field(min_length=1)
    email: str
    password: str


class LoginBody(BaseModel):
    email: str
    password: str


@router.post("/api/v1/auth/register")
async def register(body: RegisterBody):
    if not body.name.strip():
        raise HTTPException(400, "Name is required")
    if not EMAIL_RE.match(body.email.strip()):
        raise HTTPException(400, "Please enter a valid email address")
    if len(body.password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters")
    user = await run_in_threadpool(auth_mod.register_user, body.name, body.email, body.password)
    return {"access_token": auth_mod.create_token(user), "token_type": "bearer", "user": auth_mod.public_user(user)}


@router.post("/api/v1/auth/login")
async def login(body: LoginBody):
    user = await run_in_threadpool(auth_mod.authenticate_user, body.email, body.password)
    return {"access_token": auth_mod.create_token(user), "token_type": "bearer", "user": auth_mod.public_user(user)}


@router.get("/api/v1/auth/me")
def me(current_user: dict = Depends(auth_mod.require_user)):
    return auth_mod.public_user(current_user)


class UpdateProfileBody(BaseModel):
    name: str | None = Field(default=None, max_length=80)
    email: str | None = None
    current_password: str | None = None


class ChangePasswordBody(BaseModel):
    current_password: str
    new_password: str


@router.patch("/api/v1/auth/me")
async def update_me(body: UpdateProfileBody, current_user: dict = Depends(auth_mod.require_user)):
    # Saving details always requires the current password (verified against
    # the stored bcrypt hash in update_user_profile) — name-only changes
    # included — and a new email must be well-formed and not already taken.
    if body.name is None and body.email is None:
        raise HTTPException(400, "Nothing to update — provide a name or an email")
    if body.name is not None and not body.name.strip():
        raise HTTPException(400, "Name is required")
    if body.email is not None and not EMAIL_RE.match(body.email.strip()):
        raise HTTPException(400, "Please enter a valid email address")
    if not body.current_password:
        raise HTTPException(400, "Current password is required to save changes")
    user = await run_in_threadpool(
        auth_mod.update_user_profile, current_user, body.name, body.email, body.current_password
    )
    return auth_mod.public_user(user)


@router.post("/api/v1/auth/change-password")
async def change_password(body: ChangePasswordBody, current_user: dict = Depends(auth_mod.require_user)):
    if len(body.new_password) < 8:
        raise HTTPException(400, "New password must be at least 8 characters")
    await run_in_threadpool(auth_mod.change_user_password, current_user, body.current_password, body.new_password)
    return {"changed": True}


# ---- history (MongoDB, owner-only) -------------------------------------------
def _require_db():
    db = get_db()
    if db is None:
        raise HTTPException(503, auth_mod.DB_UNAVAILABLE)
    return db


def _history_summary(doc: dict) -> dict:
    result = doc.get("result") or {}
    predictions = result.get("predictions") or []
    top = predictions[0] if predictions else None
    return {
        "id": str(doc["_id"]),
        "file_name": doc.get("file_name", ""),
        "image": doc.get("image") or {},
        "model_version": result.get("model_version"),
        "created_at": doc.get("created_at").isoformat() if isinstance(doc.get("created_at"), datetime) else doc.get("created_at"),
        "top_prediction": top,
        "flagged_count": len([p for p in predictions if p.get("flagged")]),
        "verdict": "Abnormal" if any(p.get("flagged") for p in predictions) else "Normal",
    }


def _history_full(doc: dict) -> dict:
    out = _history_summary(doc)
    out["result"] = doc.get("result")
    # Stored report images (base64) — detail view only; the list endpoint
    # stays light and never includes them. Records saved before image
    # persistence existed simply have no "images" payload (None).
    out["images"] = doc.get("images")
    return out


def _owned_analysis(db, analysis_id: str, user: dict) -> dict:
    try:
        oid = ObjectId(analysis_id)
    except InvalidId:
        raise HTTPException(404, "Analysis not found")
    try:
        doc = db.analyses.find_one({"_id": oid, "user_id": str(user["_id"])})
    except PyMongoError as exc:
        log.warning("History lookup failed: %s", exc)
        raise HTTPException(503, auth_mod.DB_UNAVAILABLE) from exc
    if doc is None:
        raise HTTPException(404, "Analysis not found")
    return doc


@router.get("/api/v1/history")
def history_list(limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0), current_user: dict = Depends(auth_mod.require_user)):
    db = _require_db()
    uid = str(current_user["_id"])
    try:
        total = db.analyses.count_documents({"user_id": uid})
        cursor = db.analyses.find({"user_id": uid}).sort("created_at", -1).skip(offset).limit(limit)
        items = [_history_summary(d) for d in cursor]
    except PyMongoError as exc:
        log.warning("History list failed: %s", exc)
        raise HTTPException(503, auth_mod.DB_UNAVAILABLE) from exc
    return {"items": items, "total": total, "limit": limit, "offset": offset}


@router.get("/api/v1/history/stats")
def history_stats(current_user: dict = Depends(auth_mod.require_user)):
    db = _require_db()
    uid = str(current_user["_id"])
    try:
        total = db.analyses.count_documents({"user_id": uid})
        latest = db.analyses.find_one({"user_id": uid}, sort=[("created_at", -1)])
    except PyMongoError as exc:
        log.warning("History stats failed: %s", exc)
        raise HTTPException(503, auth_mod.DB_UNAVAILABLE) from exc
    last = latest.get("created_at") if latest else None
    return {"total_scans": total, "last_activity": last.isoformat() if isinstance(last, datetime) else last}


@router.get("/api/v1/history/{analysis_id}")
def history_get(analysis_id: str, current_user: dict = Depends(auth_mod.require_user)):
    db = _require_db()
    return _history_full(_owned_analysis(db, analysis_id, current_user))


@router.get("/api/v1/history/{analysis_id}/thumbnail")
def history_thumbnail(analysis_id: str, current_user: dict = Depends(auth_mod.require_user)):
    """The X-ray originally uploaded for this analysis (the stored report
    image: JPEG, ≤1024 px), used as the history-row thumbnail. Records
    saved before image persistence have no stored image → 404, and the
    UI falls back to its placeholder."""
    db = _require_db()
    doc = _owned_analysis(db, analysis_id, current_user)
    original = (doc.get("images") or {}).get("original")
    if not original:
        raise HTTPException(404, "No stored image for this analysis")
    try:
        data = base64.b64decode(original)
    except (ValueError, TypeError) as exc:
        raise HTTPException(404, "Stored image is unreadable") from exc
    return Response(content=data, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})


@router.delete("/api/v1/history/{analysis_id}")
def history_delete(analysis_id: str, current_user: dict = Depends(auth_mod.require_user)):
    db = _require_db()
    doc = _owned_analysis(db, analysis_id, current_user)
    try:
        db.analyses.delete_one({"_id": doc["_id"], "user_id": str(current_user["_id"])})
    except PyMongoError as exc:
        log.warning("History delete failed: %s", exc)
        raise HTTPException(503, auth_mod.DB_UNAVAILABLE) from exc
    return {"deleted": True, "id": str(doc["_id"])}


# ---- inference --------------------------------------------------------------
@router.post("/api/v1/predict")
async def predict_endpoint(request: Request, file: UploadFile = File(...)):
    image = await _read_image(file)
    service = request.app.state.service

    def work():
        with service.lock:
            return {"schema_version": "1.0", **predict(service.bundle, image), "disclaimer": DISCLAIMER}

    return await run_in_threadpool(work)


# ---- stored report images -----------------------------------------------------
# History records keep the images a PDF report needs (original + Grad-CAM for
# the top finding), base64-encoded inside the analysis document. Both are
# downscaled to at most 1024 px on the longest side; any single image whose
# base64 form would exceed ~4 MB is skipped (stored as None) so a record can
# never bloat the document.
_MAX_STORED_DIM = 1024
_MAX_STORED_B64 = 4 * 1024 * 1024


def _encode_original(image: Image.Image) -> str | None:
    try:
        img = image.convert("RGB")
        img.thumbnail((_MAX_STORED_DIM, _MAX_STORED_DIM), Image.Resampling.LANCZOS)
        buf = BytesIO()
        img.save(buf, format="JPEG", quality=80)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return b64 if len(b64) <= _MAX_STORED_B64 else None
    except Exception as exc:  # never let image storage break an analysis
        log.warning("Could not encode original image for history: %s", exc)
        return None


def _encode_gradcam(png: bytes) -> str | None:
    try:
        data = png
        with Image.open(BytesIO(png)) as im:
            if max(im.size) > _MAX_STORED_DIM:
                im = im.convert("RGB")
                im.thumbnail((_MAX_STORED_DIM, _MAX_STORED_DIM), Image.Resampling.LANCZOS)
                buf = BytesIO()
                im.save(buf, format="PNG")
                data = buf.getvalue()
        b64 = base64.b64encode(data).decode("ascii")
        return b64 if len(b64) <= _MAX_STORED_B64 else None
    except Exception as exc:
        log.warning("Could not encode Grad-CAM image for history: %s", exc)
        return None


def _build_images(service, image: Image.Image, result: dict) -> dict:
    """Images persisted with a history record. Best-effort throughout: a
    Grad-CAM failure stores None and never fails the analysis."""
    gradcam_b64 = None
    preds = result.get("predictions") or []
    if preds:
        label = preds[0]["label"]  # Grad-CAM target = top finding
        try:
            # The stored Grad-CAM is capped at _MAX_STORED_DIM anyway (see
            # _encode_gradcam), so build the overlay at that size directly:
            # a full-resolution overlay + PNG encode + a second
            # decode/resize/encode pass over a multi-megapixel upload is
            # seconds of CPU for pixels that would be thrown away. The
            # on-demand /api/v1/gradcam endpoint still renders full size.
            cam_image = image
            if max(image.size) > _MAX_STORED_DIM:
                cam_image = image.copy()
                cam_image.thumbnail((_MAX_STORED_DIM, _MAX_STORED_DIM), Image.Resampling.LANCZOS)
            with service.lock:
                png = generate_gradcam_png(service.bundle, cam_image, label)
            gradcam_b64 = _encode_gradcam(png)
        except Exception as exc:
            log.warning("Grad-CAM for history record failed (%s): %s", label, exc)
    return {"original": _encode_original(image), "gradcam": gradcam_b64}


def _save_analysis(user: dict, file_name: str, image: Image.Image, result: dict, images: dict | None = None) -> str | None:
    """Best-effort history save — a DB failure never fails the analysis."""
    db = get_db()
    if db is None:
        log.warning("History save skipped — MongoDB unavailable")
        return None
    # Slim single-copy schema: the full analyze payload lives ONLY inside
    # "result" (it already contains predictions, findings, report and
    # model_version). Nothing is duplicated at the top level, and derived
    # values (grounded, manual_review_required, verdict, flagged counts)
    # are computed by readers from "result" instead of being stored.
    doc = {
        "user_id": str(user["_id"]),
        "file_name": file_name or "xray",
        "image": {"width": image.width, "height": image.height, "format": image.format},
        "result": result,
        "images": images,
        "created_at": datetime.now(timezone.utc),
    }
    try:
        return str(db.analyses.insert_one(doc).inserted_id)
    except PyMongoError as exc:
        log.warning("History save failed: %s", exc)
        return None


@router.post("/api/v1/analyze")
async def analyze_endpoint(request: Request, file: UploadFile = File(...), current_user: dict = Depends(auth_mod.require_user)):
    file_name = file.filename or "xray"
    image = await _read_image(file)
    s = request.app.state
    try:
        result = await run_in_threadpool(analyze, s.service, s.retriever, s.generator, settings, image)
    except GeneratorUnavailableError as exc:
        # No fallback and no partial output: if the Generative AI (Ollama)
        # cannot write the report, the analysis fails loudly and — because
        # generation happens before any save — nothing is stored.
        log.warning("Analyze aborted — report generator unavailable: %s", exc)
        raise HTTPException(503, str(exc)) from exc
    images = await run_in_threadpool(_build_images, s.service, image, result)
    analysis_id = await run_in_threadpool(_save_analysis, current_user, file_name, image, result, images)
    return {**result, "analysis_id": analysis_id}


@router.post("/api/v1/gradcam", responses={200: {"content": {"image/png": {}}}})
async def gradcam(request: Request, file: UploadFile = File(...), label: str = Query(..., description="Exact class label from GET /api/v1/model")):
    service = request.app.state.service
    if label not in service.bundle["class_names"]:
        raise HTTPException(400, "Unknown class label. See GET /api/v1/model")
    image = await _read_image(file)

    def work():
        with service.lock:
            return service.bundle["version"], generate_gradcam_png(service.bundle, image, label)

    try:
        version, png = await run_in_threadpool(work)
    except NotImplementedError as exc:
        raise HTTPException(501, str(exc)) from exc
    return Response(content=png, media_type="image/png", headers={"Cache-Control": "no-store", "X-Model-Version": version})
