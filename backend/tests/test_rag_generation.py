import hashlib
import sys
import types
from pathlib import Path

import numpy as np

from app.generation.generators import LLMGenerator
from app.rag import Retriever

KB = Path(__file__).resolve().parents[1] / "knowledge_base"


def test_retrieval_finds_matching_doc_and_respects_threshold():
    r = Retriever()
    assert r.build(KB) > 10
    hits = r.search("Cardiomegaly", 2, 0.15, label="Cardiomegaly")
    assert hits and hits[0]["title"] == "Cardiomegaly"
    assert r.search("cardiomegaly", 1, 0.15)[0]["title"] == "Cardiomegaly"  # works even without label tag
    assert r.search("quantum chromodynamics lattice", 2, 0.15) == []


def test_llm_generator_flags_manual_review_without_context():
    # httpx.post is stubbed by the autouse conftest fixture, so the report
    # text is the stub's — what matters here is the generator's own
    # bookkeeping: a finding with no retrieved context (and an empty
    # findings list) must be marked as requiring manual review.
    g = LLMGenerator("http://localhost:11434/v1", "ollama", "phi3.5")
    out = g.generate([{"label": "Mass", "score": 0.9, "threshold": 0.5, "flagged": True, "contexts": []}])
    assert out["provider"] == "llm:phi3.5"
    assert out["manual_review_required"]
    assert any("Mass" in n for n in out["notes"])
    assert g.generate([])["manual_review_required"]


def test_every_label_has_kb_doc():
    r = Retriever(); r.build(KB)
    labels = {l for c in r.chunks for l in c.labels}
    for name in ["Atelectasis", "Cardiomegaly", "Effusion", "Infiltration", "Mass", "Nodule", "Pneumonia", "Pneumothorax", "Consolidation", "Edema", "Emphysema", "Fibrosis", "Pleural_Thickening", "Hernia"]:
        assert name in labels


class _FakeSentenceTransformer:
    """Deterministic stand-in for sentence_transformers: hashed bag-of-words
    vectors, so the embedding path is exercised with no download/network."""

    def __init__(self, model_name):
        self.model_name = model_name

    def encode(self, texts, normalize_embeddings=True):
        mat = np.zeros((len(texts), 256), dtype=np.float32)
        for row, text in enumerate(texts):
            for tok in text.lower().split():
                mat[row, int(hashlib.md5(tok.encode()).hexdigest(), 16) % 256] += 1.0
        norms = np.linalg.norm(mat, axis=1, keepdims=True)
        return mat / np.where(norms == 0, 1, norms)


def test_sentence_transformers_path_with_fake_embedder(monkeypatch):
    fake = types.ModuleType("sentence_transformers")
    fake.SentenceTransformer = _FakeSentenceTransformer
    monkeypatch.setitem(sys.modules, "sentence_transformers", fake)
    r = Retriever("sentence-transformers", "fake-model")
    assert r.build(KB) > 10
    assert r.stats()["embedder"] == "fake-model"
    hits = r.search("Cardiomegaly", 2, 0.1, label="Cardiomegaly")
    assert hits and hits[0]["title"] == "Cardiomegaly"


def test_broken_sentence_transformers_falls_back_to_tfidf(monkeypatch):
    # None in sys.modules makes `from sentence_transformers import ...` raise
    # ImportError, simulating the package/weights being unavailable.
    monkeypatch.setitem(sys.modules, "sentence_transformers", None)
    r = Retriever("sentence-transformers", "missing-model")
    assert r.build(KB) > 10
    assert r.stats()["embedder"] == "tfidf"
    hits = r.search("Cardiomegaly", 2, 0.15, label="Cardiomegaly")
    assert hits and hits[0]["title"] == "Cardiomegaly"
