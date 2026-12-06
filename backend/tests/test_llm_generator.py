"""LLM report generator tests — a mocked OpenAI-compatible endpoint.

The LLM is the ONLY report generator (the template generator was removed).
These tests prove the generator (a) calls the configured base URL + model
with the closed-book prompt (the Ollama + Phi-3.5 Mini wiring), (b) raises
GeneratorUnavailableError on any endpoint error instead of falling back to
a fabricated report, and (c) the factory rejects every GENERATOR value
other than "llm". No network and no live LLM needed.
"""
import pytest

from app.generation.generators import GeneratorUnavailableError, LLMGenerator, build_generator

FINDINGS = [
    {
        "label": "Cardiomegaly",
        "score": 0.8985,
        "threshold": 0.5,
        "flagged": True,
        "contexts": [
            {"doc_id": "cardiomegaly#0", "title": "Cardiomegaly", "source": "kb", "text": "Cardiomegaly is enlargement of the heart.", "score": 0.21}
        ],
    }
]


class _Resp:
    def __init__(self, payload):
        self._payload = payload

    def raise_for_status(self):
        pass

    def json(self):
        return self._payload


def test_llm_generator_calls_configured_endpoint(monkeypatch):
    calls = {}

    def fake_post(url, headers=None, json=None, timeout=None, trust_env=None):
        calls.update(url=url, headers=headers, json=json, timeout=timeout, trust_env=trust_env)
        return _Resp({"choices": [{"message": {"content": "The model flagged Cardiomegaly. [1]"}}]})

    monkeypatch.setattr("app.generation.generators.httpx.post", fake_post)
    gen = LLMGenerator("http://localhost:11434/v1", "ollama", "phi3.5", timeout=180)
    out = gen.generate(FINDINGS)

    # Ollama's OpenAI-compatible chat endpoint, configured model, key header.
    assert calls["url"] == "http://localhost:11434/v1/chat/completions"
    assert calls["headers"]["Authorization"] == "Bearer ollama"
    assert calls["json"]["model"] == "phi3.5"
    assert calls["json"]["temperature"] == 0
    assert calls["timeout"] == 180
    assert calls["trust_env"] is False  # ambient proxy env must not hijack the configured endpoint
    # The retrieved context is in the prompt (closed-book grounding).
    user_msg = calls["json"]["messages"][1]["content"]
    assert "Cardiomegaly" in user_msg and "enlargement of the heart" in user_msg
    # The report is the model's own text, labelled with the llm provider.
    assert out["provider"] == "llm:phi3.5"
    assert out["text"] == "The model flagged Cardiomegaly. [1]"
    assert out["manual_review_required"] is False


def _capture_prompt(monkeypatch):
    calls = {}

    def fake_post(url, headers=None, json=None, timeout=None, trust_env=None):
        calls["json"] = json
        return _Resp({"choices": [{"message": {"content": "Draft report."}}]})

    monkeypatch.setattr("app.generation.generators.httpx.post", fake_post)
    return calls


def test_prompt_never_refuses_and_has_no_none_token_without_context(monkeypatch):
    """A finding with no retrieved passage must still be reported: the prompt
    instructs a score-based description + manual-review note, forbids refusal
    and meta-commentary, and never hands the model the literal token 'NONE'
    (which Phi-3.5 echoed back as a refusal on the user's PC, 2026-12-02)."""
    calls = _capture_prompt(monkeypatch)
    gen = LLMGenerator("http://localhost:11434/v1", "ollama", "phi3.5")
    gen.generate([{"label": "Mass", "score": 0.9, "threshold": 0.5, "flagged": True, "contexts": []}])

    system = calls["json"]["messages"][0]["content"]
    user = calls["json"]["messages"][1]["content"]
    assert "Never refuse" in system
    assert "primary data" in system
    assert "no reference context was retrieved" in system
    assert "NONE" not in user
    assert "Mass (model score 0.90)" in user
    assert "none retrieved" in user and "manual review is required" in user
    assert "No context passages were retrieved for this study." in user


def test_prompt_zero_findings_instructs_normal_study_report(monkeypatch):
    """Zero flagged findings (e.g. a normal study) must produce a real
    normal-study draft, not a refusal: the prompt states the threshold fact
    plainly and the system prompt carries the normal-study instruction."""
    calls = _capture_prompt(monkeypatch)
    gen = LLMGenerator("http://localhost:11434/v1", "ollama", "phi3.5")
    out = gen.generate([])

    system = calls["json"]["messages"][0]["content"]
    user = calls["json"]["messages"][1]["content"]
    assert "normal-study draft" in system
    assert "clinical" in system and "correlation" in system
    assert "No finding exceeded its reporting threshold on this study." in user
    assert "NONE" not in user
    assert out["manual_review_required"] is True


def test_llm_generator_raises_instead_of_falling_back_on_error(monkeypatch):
    def boom(url, headers=None, json=None, timeout=None, trust_env=None):
        raise ConnectionError("connection refused — Ollama is off")

    monkeypatch.setattr("app.generation.generators.httpx.post", boom)
    gen = LLMGenerator("http://localhost:11434/v1", "ollama", "phi3.5")
    with pytest.raises(GeneratorUnavailableError) as ei:
        gen.generate(FINDINGS)
    # The error names the real cause (the AI generator / Ollama) — no
    # template report is produced in its place.
    assert "Ollama" in str(ei.value)


def test_llm_generator_raises_on_empty_response(monkeypatch):
    monkeypatch.setattr(
        "app.generation.generators.httpx.post",
        lambda *a, **k: _Resp({"choices": [{"message": {"content": "   "}}]}),
    )
    gen = LLMGenerator("http://localhost:11434/v1", "ollama", "phi3.5")
    with pytest.raises(GeneratorUnavailableError):
        gen.generate(FINDINGS)


def test_template_generator_no_longer_exists():
    """The template path is gone from the codebase's import/config surface."""
    import app.generation.generators as g

    assert not hasattr(g, "TemplateGenerator")
    with pytest.raises(ImportError):
        from app.generation.generators import TemplateGenerator  # noqa: F401


def test_build_generator_ollama_wiring_and_key_requirement():
    class S:
        generator = "llm"
        llm_base_url = "http://localhost:11434/v1"
        llm_api_key = "ollama"
        llm_model = "phi3.5"
        llm_timeout = 180

    gen = build_generator(S())
    assert gen.name == "llm:phi3.5" and gen.timeout == 180

    S.llm_api_key = ""
    with pytest.raises(RuntimeError):
        build_generator(S())


def test_build_generator_rejects_template_and_anything_else():
    class S:
        generator = "template"
        llm_base_url = "http://localhost:11434/v1"
        llm_api_key = "ollama"
        llm_model = "phi3.5"
        llm_timeout = 180

    with pytest.raises(RuntimeError):
        build_generator(S())

    S.generator = "something-else"
    with pytest.raises(RuntimeError):
        build_generator(S())
