"""MedVision AI backend. Run: uvicorn app.main:app --port 8000"""
import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.routes import router
from .config import settings
from .generation import build_generator
from .inference import ModelService
from .rag import Retriever

log = logging.getLogger("medvision.warmup")


def _warmup(state) -> None:
    """Move one-time cold costs off the first analyze, in the background:
    torch kernel/threadpool spin-up (one real predict on a blank image),
    the retrieval query cache (analyze only ever queries the class labels),
    and the Ollama model load (a 1-token request carrying keep_alive, so
    phi3.5 is already resident when the first real report is requested).
    Every step is best-effort: a failure here never breaks startup — the
    first real request simply pays the cost itself, and a down Ollama
    still surfaces as the designed 503 at analyze time."""
    try:
        from PIL import Image

        from .inference.predictor import predict

        with state.service.lock:
            predict(state.service.bundle, Image.new("RGB", (224, 224)))
    except Exception as exc:
        log.warning("Predict warmup skipped: %s", exc)
    try:
        for label in state.service.bundle["class_names"]:
            state.retriever.search(label.replace("_", " "), settings.retrieval_top_k, settings.retrieval_min_score, label=label)
    except Exception as exc:
        log.warning("Retrieval warmup skipped: %s", exc)
    try:
        import httpx

        gen = state.generator
        payload = {"model": gen.model, "temperature": 0, "max_tokens": 1, "messages": [{"role": "user", "content": "ok"}]}
        if gen.keep_alive:
            payload["keep_alive"] = gen.keep_alive
        httpx.post(
            f"{gen.base_url}/chat/completions",
            headers={"Authorization": f"Bearer {gen.api_key}"},
            json=payload,
            timeout=gen.timeout,
            trust_env=False,
        )
    except Exception as exc:
        log.warning("LLM warmup skipped: %s", exc)
    log.info("Startup warmup finished")


@asynccontextmanager
async def lifespan(app: FastAPI):
    service = ModelService(settings.model_registry_dir, allow_plugins=settings.allow_model_plugins)
    service.load_active()
    retriever = Retriever(settings.embedder, settings.embedder_model)
    retriever.build(settings.knowledge_base_dir)
    app.state.service = service
    app.state.retriever = retriever
    app.state.generator = build_generator(settings)
    # Database is optional at runtime: if MongoDB is unreachable the app
    # still serves inference; auth/history answer 503 until it is back.
    from .db import ensure_indexes, get_db

    db = get_db()
    if db is not None:
        ensure_indexes(db)
    # Background warmup: the server answers immediately; the first analyze
    # no longer pays the cold-start costs (see _warmup).
    threading.Thread(target=_warmup, args=(app.state,), daemon=True, name="medvision-warmup").start()
    yield


app = FastAPI(title="Med Vision AI API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["*"],
    expose_headers=["X-Model-Version"],
)
app.include_router(router)
