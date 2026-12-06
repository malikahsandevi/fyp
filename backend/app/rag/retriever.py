"""Knowledge base loading, embedding and cosine-similarity retrieval.

Embedders are swappable via EMBEDDER env:
  sentence-transformers  - dense embeddings (DEFAULT). The all-MiniLM-L6-v2
                           weights are bundled in backend/models/ so the
                           shipped package works fully offline; if they are
                           missing, the HF hub name is used (one download).
  tfidf                  - pure numpy, zero downloads, fully offline.
If the sentence-transformers package or its weights are unavailable, build()
falls back to TF-IDF with a printed warning instead of crashing the backend —
GET /api/v1/knowledge always reports the embedder that is actually running.
Knowledge base = *.md files in KNOWLEDGE_BASE_DIR, updatable without code change.
"""
import hashlib
import math
import re
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

_TOKEN = re.compile(r"[a-z0-9]+")
_STOP = set("a an and are as at be by for from has in is it of on or that the this to was were with which can may often when".split())


def _tokens(text: str) -> list[str]:
    return [t for t in _TOKEN.findall(text.lower()) if t not in _STOP and len(t) > 1]


class TfidfEmbedder:
    name = "tfidf"

    def __init__(self):
        self.vocab: dict[str, int] = {}
        self.idf: np.ndarray = np.zeros(0)

    def fit(self, texts: list[str]) -> None:
        docs = [set(_tokens(t)) for t in texts]
        df = Counter(tok for d in docs for tok in d)
        self.vocab = {tok: i for i, tok in enumerate(sorted(df))}
        n = max(len(texts), 1)
        self.idf = np.array([math.log((1 + n) / (1 + df[t])) + 1 for t in self.vocab], dtype=np.float32)

    def encode(self, texts: list[str]) -> np.ndarray:
        mat = np.zeros((len(texts), len(self.vocab)), dtype=np.float32)
        for row, text in enumerate(texts):
            for tok, count in Counter(_tokens(text)).items():
                idx = self.vocab.get(tok)
                if idx is not None:
                    mat[row, idx] = (1 + math.log(count)) * self.idf[idx]
        norms = np.linalg.norm(mat, axis=1, keepdims=True)
        return mat / np.where(norms == 0, 1, norms)


class SentenceTransformerEmbedder:
    def __init__(self, model_name: str):
        from sentence_transformers import SentenceTransformer  # optional dependency
        # For a local folder path, report just the folder name in stats.
        self.name = Path(model_name).name if Path(model_name).is_dir() else model_name
        self._model = SentenceTransformer(model_name)

    def fit(self, texts: list[str]) -> None:
        pass

    def encode(self, texts: list[str]) -> np.ndarray:
        return np.asarray(self._model.encode(texts, normalize_embeddings=True), dtype=np.float32)


@dataclass
class Chunk:
    doc_id: str
    title: str
    source: str
    labels: list[str]
    text: str


@dataclass
class Retriever:
    embedder_kind: str = "tfidf"
    embedder_model: str = ""
    chunks: list[Chunk] = field(default_factory=list)

    def __post_init__(self):
        self._embedder = None
        self._matrix = np.zeros((0, 0), dtype=np.float32)
        self._query_cache: dict[str, np.ndarray] = {}

    # ---- indexing -----------------------------------------------------------
    @staticmethod
    def _parse(path: Path) -> list[Chunk]:
        raw = path.read_text(encoding="utf-8")
        meta: dict[str, str] = {}
        if raw.startswith("---"):
            _, front, raw = raw.split("---", 2)
            for line in front.strip().splitlines():
                if ":" in line:
                    k, v = line.split(":", 1)
                    meta[k.strip().lower()] = v.strip()
        title = meta.get("title", path.stem.replace("_", " ").title())
        labels = [x.strip() for x in meta.get("labels", "").split(",") if x.strip()]
        chunks, buf = [], ""
        for para in (p.strip() for p in raw.strip().split("\n\n")):
            if not para:
                continue
            if buf and len(buf) + len(para) > 700:
                chunks.append(buf)
                buf = ""
            buf = f"{buf}\n\n{para}".strip()
        if buf:
            chunks.append(buf)
        return [Chunk(f"{path.stem}#{i}", title, meta.get("source", path.name), labels, c) for i, c in enumerate(chunks)]

    # ---- embedding-matrix disk cache --------------------------------------
    # Encoding the knowledge base is pure CPU work whose result depends only
    # on the embedder identity + the chunk texts, so the matrix is cached on
    # disk (float32 round-trips losslessly — retrieval scores are identical)
    # and backend restarts skip the re-encode. The embedder itself is still
    # constructed/fitted on every build: it is needed to encode queries. Any
    # cache problem silently falls back to a fresh encode — the cache can
    # never break a build.
    _CACHE_FILE = Path(__file__).resolve().parents[2] / ".embedding_cache.npz"

    def _cache_key(self, embedder, chunks: list[Chunk]) -> str:
        h = hashlib.sha256()
        h.update(getattr(embedder, "name", "?").encode())
        h.update(str(self.embedder_model).encode())
        for c in chunks:
            h.update(c.doc_id.encode())
            h.update(c.title.encode())
            h.update(c.text.encode())
        return h.hexdigest()

    def _matrix_for(self, embedder, texts: list[str], chunks: list[Chunk]) -> np.ndarray:
        if not texts:
            return np.zeros((0, 0), dtype=np.float32)
        key = self._cache_key(embedder, chunks)
        try:
            with np.load(self._CACHE_FILE) as z:
                if str(z["key"]) == key and z["matrix"].shape[0] == len(texts):
                    return np.asarray(z["matrix"], dtype=np.float32)
        except Exception:
            pass  # missing/corrupt/stale cache: encode fresh below
        matrix = embedder.encode(texts)
        try:
            np.savez(self._CACHE_FILE, matrix=matrix, key=np.array(key))
        except Exception:
            pass  # the cache is an optimization only
        return matrix

    def build(self, kb_dir: Path) -> int:
        chunks: list[Chunk] = []
        if Path(kb_dir).is_dir():
            for p in sorted(Path(kb_dir).glob("*.md")):
                chunks.extend(self._parse(p))
        texts = [f"{c.title}. {c.text}" for c in chunks]
        embedder = None
        if self.embedder_kind == "sentence-transformers":
            try:
                candidate = SentenceTransformerEmbedder(self.embedder_model)
                candidate.fit(texts)
                matrix = self._matrix_for(candidate, texts, chunks)
                embedder = candidate
            except Exception as exc:  # package or weights unavailable: degrade, never crash
                print(f"[rag] WARNING: sentence-transformers embedder unavailable ({exc!r}); "
                      "falling back to TF-IDF retrieval.", flush=True)
        if embedder is None:
            embedder = TfidfEmbedder()
            embedder.fit(texts)
            matrix = self._matrix_for(embedder, texts, chunks)
        # swap in atomically; cached query vectors belong to the old index
        self._embedder, self._matrix, self.chunks = embedder, matrix, chunks
        self._query_cache = {}
        return len(chunks)

    # ---- search -------------------------------------------------------------
    def search(self, query: str, top_k: int, min_score: float, label: str | None = None) -> list[dict]:
        if not self.chunks or self._embedder is None:
            return []
        # Query embeddings are cached verbatim: analyze() only ever queries
        # the 14 class labels, so after the first study every retrieval is a
        # dict hit — and the cached vector is the exact one encode() produced,
        # so results are bit-identical to re-encoding every time.
        q = self._query_cache.get(query)
        if q is None:
            q = self._embedder.encode([query])[0]
            self._query_cache[query] = q
        scores = self._matrix @ q  # unit vectors => cosine similarity
        # Hybrid ranking: documents tagged with the finding's label rank first.
        # The reported/thresholded value stays the pure cosine similarity.
        boost = np.array([0.5 if label and label in c.labels else 0.0 for c in self.chunks], dtype=np.float32)
        order = np.argsort(-(scores + boost))[:top_k]
        out = []
        for i in order:
            if float(scores[i]) < min_score:
                continue  # below threshold: never passed to the generator
            c = self.chunks[int(i)]
            out.append({"doc_id": c.doc_id, "title": c.title, "source": c.source, "text": c.text, "score": round(float(scores[i]), 4)})
        return out

    def stats(self) -> dict:
        return {"chunks": len(self.chunks), "documents": len({c.doc_id.split("#")[0] for c in self.chunks}), "embedder": getattr(self._embedder, "name", None)}
