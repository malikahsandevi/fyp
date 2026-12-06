"""Central settings. Everything that may change between deployments is an env var.

The model registry lives OUTSIDE the backend package on purpose: models are
swapped/updated by dropping a new folder in MODEL_REGISTRY_DIR, no code change.
"""
import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_ROOT.parent


def _load_dotenv(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv(BACKEND_ROOT / ".env")


def _bool(name: str, default: bool) -> bool:
    return os.environ.get(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def _default_embedder_model() -> str:
    """Bundled all-MiniLM-L6-v2 weights if present (offline), else the HF hub
    name, which sentence-transformers downloads once on first use."""
    bundled = BACKEND_ROOT / "models" / "all-MiniLM-L6-v2"
    return str(bundled) if bundled.is_dir() else "sentence-transformers/all-MiniLM-L6-v2"


@dataclass
class Settings:
    model_registry_dir: Path = field(default_factory=lambda: Path(os.environ.get("MODEL_REGISTRY_DIR", PROJECT_ROOT / "model_registry")))
    knowledge_base_dir: Path = field(default_factory=lambda: Path(os.environ.get("KNOWLEDGE_BASE_DIR", BACKEND_ROOT / "knowledge_base")))
    # Executing adapter.py found inside a model folder is code execution: opt-in only.
    allow_model_plugins: bool = field(default_factory=lambda: _bool("ALLOW_MODEL_PLUGINS", False))
    cors_origins: list[str] = field(default_factory=lambda: [o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",") if o.strip()])
    # If set, model/knowledge admin endpoints require header X-Admin-Token.
    admin_token: str = field(default_factory=lambda: os.environ.get("ADMIN_TOKEN", ""))

    # RAG — dense embeddings are the default (since 2026-12-06). The
    # all-MiniLM-L6-v2 weights are bundled under backend/models/ so the
    # shipped package runs offline; EMBEDDER_MODEL may point anywhere else.
    # If sentence-transformers or the weights are unavailable, the retriever
    # falls back to TF-IDF with a warning (EMBEDDER=tfidf selects it directly).
    embedder: str = field(default_factory=lambda: os.environ.get("EMBEDDER", "sentence-transformers"))  # sentence-transformers | tfidf
    embedder_model: str = field(default_factory=lambda: os.environ.get("EMBEDDER_MODEL") or _default_embedder_model())
    retrieval_top_k: int = field(default_factory=lambda: int(os.environ.get("RETRIEVAL_TOP_K", "2")))
    # Calibrated empirically on the shipped knowledge base (2026-12-06):
    # with all-MiniLM-L6-v2, the 14 label queries score 0.43-0.86 against
    # their own documents and an unrelated query scores 0.11, so 0.35 keeps
    # every finding grounded while rejecting off-topic text. (The proposal's
    # suggested 0.75 was measured too: it would leave 12 of 14 findings with
    # NO context.) For EMBEDDER=tfidf the equivalent working value is 0.15.
    retrieval_min_score: float = field(default_factory=lambda: float(os.environ.get("RETRIEVAL_MIN_SCORE", "0.35")))
    max_findings: int = field(default_factory=lambda: int(os.environ.get("MAX_FINDINGS", "3")))

    # Report generation — the local LLM is the ONLY generator. The template
    # generator was removed (2026-12-01): GENERATOR must be "llm"; any other
    # value makes build_generator() fail loudly at startup. Defaults are the
    # real local setup: Ollama serving Phi-3.5 Mini on this machine.
    generator: str = field(default_factory=lambda: os.environ.get("GENERATOR", "llm"))  # llm only
    llm_base_url: str = field(default_factory=lambda: os.environ.get("LLM_BASE_URL", "http://localhost:11434/v1"))
    llm_api_key: str = field(default_factory=lambda: os.environ.get("LLM_API_KEY", "ollama"))
    llm_model: str = field(default_factory=lambda: os.environ.get("LLM_MODEL", "phi3.5"))
    # Local models on CPU (Ollama + Phi-3.5 Mini) can need much longer than a
    # cloud API for a report — hence the generous default (see .env.example).
    # 600s, raised from 180s on 2026-12-06: on the user's CPU-only PC a cold
    # phi3.5 load + full report generation exceeded 180s and analyze failed
    # with a ReadTimeout 503 even though Ollama was running and generating.
    llm_timeout: int = field(default_factory=lambda: int(os.environ.get("LLM_TIMEOUT", "600")))
    # Generation length cap. Measured reports (2026-12-06): ~240 tokens for
    # one finding, ~360 tokens for the worst case (3 findings x 2 passages),
    # so 768 leaves >2x headroom — a normal report always completes, while a
    # runaway generation is stopped instead of running to the timeout.
    llm_max_tokens: int = field(default_factory=lambda: int(os.environ.get("LLM_MAX_TOKENS", "768")))
    # Ollama keep_alive: phi3.5 stays loaded in RAM between analyzes, so a
    # later request pays neither the multi-second model reload nor the risk
    # of the reload eating the generation budget. Sent with every generation
    # request; set LLM_KEEP_ALIVE= (empty) for non-Ollama endpoints that
    # reject unknown request fields.
    llm_keep_alive: str = field(default_factory=lambda: os.environ.get("LLM_KEEP_ALIVE", "30m"))

    # Preprocessing. DEFAULT IS THE TRAINING-ALIGNED PIPELINE: plain resize
    # to the model input size + ImageNet normalization, exactly as in the
    # inference code delivered with the model and as implied by the
    # checkpoint's own training config (metadata.original_training_config:
    # images came from a pre-resized "processed_224" cache, augmentation was
    # affine/contrast jitter during training only — no median filter, no
    # CLAHE). The optional enhancement (proposal step 2: median denoise +
    # CLAHE) is an inference-only transform the trained model never saw, so
    # it is OFF by default since 2026-12-06; set PREPROCESS_ENHANCE=true to
    # enable it for demonstration/comparison.
    preprocess_enhance: bool = field(default_factory=lambda: _bool("PREPROCESS_ENHANCE", False))

    # Database (MongoDB) — user accounts + server-side analysis history.
    # The backend still starts and analyzes if MongoDB is unreachable:
    # history saving is best-effort and history endpoints return 503.
    mongodb_url: str = field(default_factory=lambda: os.environ.get("MONGODB_URL", "mongodb://localhost:27017"))
    mongodb_db: str = field(default_factory=lambda: os.environ.get("MONGODB_DB", "medvision_ai"))
    mongodb_timeout_ms: int = field(default_factory=lambda: int(os.environ.get("MONGODB_TIMEOUT_MS", "3000")))

    # Auth (JWT). Change JWT_SECRET in production (see .env.example).
    jwt_secret: str = field(default_factory=lambda: os.environ.get("JWT_SECRET", "dev-only-change-me-in-production"))
    jwt_expire_days: int = field(default_factory=lambda: int(os.environ.get("JWT_EXPIRE_DAYS", "7")))

    # Upload limits
    max_file_bytes: int = 10 * 1024 * 1024
    max_image_pixels: int = 20_000_000


settings = Settings()
