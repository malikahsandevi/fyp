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
    allow_model_plugins: bool = field(default_factory=lambda: _bool("ALLOW_MODEL_PLUGINS", False))
    cors_origins: list[str] = field(default_factory=lambda: [o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",") if o.strip()])
    admin_token: str = field(default_factory=lambda: os.environ.get("ADMIN_TOKEN", ""))

    embedder: str = field(default_factory=lambda: os.environ.get("EMBEDDER", "sentence-transformers"))
    embedder_model: str = field(default_factory=lambda: os.environ.get("EMBEDDER_MODEL") or _default_embedder_model())
    retrieval_top_k: int = field(default_factory=lambda: int(os.environ.get("RETRIEVAL_TOP_K", "2")))
    retrieval_min_score: float = field(default_factory=lambda: float(os.environ.get("RETRIEVAL_MIN_SCORE", "0.35")))
    max_findings: int = field(default_factory=lambda: int(os.environ.get("MAX_FINDINGS", "3")))

    generator: str = field(default_factory=lambda: os.environ.get("GENERATOR", "llm"))
    llm_base_url: str = field(default_factory=lambda: os.environ.get("LLM_BASE_URL", "http://localhost:11434/v1"))
    llm_api_key: str = field(default_factory=lambda: os.environ.get("LLM_API_KEY", "ollama"))
    llm_model: str = field(default_factory=lambda: os.environ.get("LLM_MODEL", "phi3.5"))
    llm_timeout: int = field(default_factory=lambda: int(os.environ.get("LLM_TIMEOUT", "600")))
    llm_max_tokens: int = field(default_factory=lambda: int(os.environ.get("LLM_MAX_TOKENS", "768")))
    llm_keep_alive: str = field(default_factory=lambda: os.environ.get("LLM_KEEP_ALIVE", "30m"))

    preprocess_enhance: bool = field(default_factory=lambda: _bool("PREPROCESS_ENHANCE", False))

    mongodb_url: str = field(default_factory=lambda: os.environ.get("MONGODB_URL", "mongodb://localhost:27017"))
    mongodb_db: str = field(default_factory=lambda: os.environ.get("MONGODB_DB", "medvision_ai"))
    mongodb_timeout_ms: int = field(default_factory=lambda: int(os.environ.get("MONGODB_TIMEOUT_MS", "3000")))

    jwt_secret: str = field(default_factory=lambda: os.environ.get("JWT_SECRET", "dev-only-change-me-in-production"))
    jwt_expire_days: int = field(default_factory=lambda: int(os.environ.get("JWT_EXPIRE_DAYS", "7")))

    max_file_bytes: int = 10 * 1024 * 1024
    max_image_pixels: int = 20_000_000


settings = Settings()
