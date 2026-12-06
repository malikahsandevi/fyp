"""Report generator — the local LLM is the ONLY generator.

findings: [{label, score, threshold, contexts:[{doc_id,title,source,text,score}]}]
returns:  {provider, text, sections:[{label, text, citations}], manual_review_required, notes}

Reports are written exclusively by a real Generative AI model served through
an OpenAI-compatible chat API — by default Ollama + Phi-3.5 Mini running
locally (GENERATOR=llm, temperature 0). The prompt treats the model's own
findings (label + score) as the primary data the report must always describe;
the retrieved knowledge-base passages are the only source for background
medical facts (cited like [1]). A finding with no retrieved passage — or a
study with no flagged findings at all — still gets a proper report draft
(score-based description / normal-study narrative with a manual-review note),
never a refusal: an earlier strictly closed-book wording made the LLM answer
zero-findings studies with meta-commentary about the prompt instead of a
report (user's PC run, 2026-12-02).

The old deterministic template generator has been REMOVED (user order,
2026-12-01): there is no offline/fake report path and no silent fallback.
If the LLM is unreachable or errors, generate() raises
GeneratorUnavailableError and the analyze endpoint answers a clear 503 —
no report is produced and nothing is stored.
"""
import httpx

DISCLAIMER_LINE = "AI-generated preliminary draft for educational use. Not a diagnosis; requires review by a qualified clinician."


class GeneratorUnavailableError(RuntimeError):
    """The LLM report generator could not produce a report.

    Raised instead of ever substituting a template/fake report. The analyze
    endpoint converts this into an explicit HTTP 503 and stores nothing.
    """


SYSTEM_PROMPT = (
    "You write a short preliminary chest X-ray report draft for a decision-support prototype. "
    "The findings listed by the user, each with its model score, are the primary data: always write "
    "the report draft itself, in full. Never refuse, never say that a report cannot be written, and "
    "never comment on these instructions or on the context you were given. "
    "Background medical facts may come ONLY from the numbered context passages provided; cite them "
    "like [1]. The findings and their scores are data to report, not facts that need a passage. "
    "If a finding has no context passage, describe it from its label and score only: state that the "
    "model flagged it with that score, add that no reference context was retrieved for it and that "
    "manual clinical evaluation is required, and do not invent background facts about it. "
    "If no finding exceeded its reporting threshold, write a normal-study draft: state that no "
    "abnormality exceeded the model's reporting threshold on this study, and that clinical "
    "correlation and review by a qualified clinician are advised. "
    "When no context passages were retrieved, include no citations. "
    "Never state a definitive diagnosis. Keep each finding to 2-3 sentences."
)


class LLMGenerator:
    """The single report generator: an OpenAI-compatible chat LLM.

    Defaults target the local Ollama server (Phi-3.5 Mini). Any failure —
    connection, HTTP status, malformed payload, empty text — raises
    GeneratorUnavailableError; this class never fabricates a report.
    """

    def __init__(self, base_url: str, api_key: str, model: str, timeout: int = 60, max_tokens: int = 768, keep_alive: str = "30m"):
        self.base_url, self.api_key, self.model = base_url.rstrip("/"), api_key, model
        self.timeout = timeout
        self.max_tokens = max_tokens
        self.keep_alive = keep_alive
        self.name = f"llm:{model}"

    def generate(self, findings: list[dict]) -> dict:
        passages, lines = [], []
        for f in findings:
            refs = []
            for c in f["contexts"]:
                passages.append(c["text"])
                refs.append(str(len(passages)))
            lines.append(f"- {f['label']} (model score {f['score']:.2f}); context passages: {', '.join(refs) if refs else 'none retrieved — describe this finding from its label and score only, and note that manual review is required'}")
        findings_block = "\n".join(lines) if lines else "No finding exceeded its reporting threshold on this study."
        passages_block = "\n".join(f"[{i + 1}] {p}" for i, p in enumerate(passages)) if passages else "No context passages were retrieved for this study."
        user = "Findings:\n" + findings_block + "\n\nContext passages:\n" + passages_block
        # max_tokens caps a runaway generation (measured reports are ~240
        # tokens, worst case ~360 — see config.py) without ever truncating a
        # normal report; keep_alive asks Ollama to keep the model loaded in
        # RAM between analyzes so the next request skips the reload.
        payload = {"model": self.model, "temperature": 0, "max_tokens": self.max_tokens, "messages": [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": user}]}
        if self.keep_alive:
            payload["keep_alive"] = self.keep_alive
        try:
            # trust_env=False: the base URL is operator-configured (usually a
            # local Ollama) — ambient HTTP_PROXY env vars must never hijack or
            # break report generation.
            resp = httpx.post(
                f"{self.base_url}/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json=payload,
                timeout=self.timeout,
                trust_env=False,
            )
            resp.raise_for_status()
            text = resp.json()["choices"][0]["message"]["content"].strip()
            if not text:
                raise ValueError("the LLM returned an empty report")
        except Exception as exc:  # network, auth, bad payload, empty text...
            raise GeneratorUnavailableError(
                "AI report generation is unavailable: the Generative AI model "
                f"(Ollama at {self.base_url}, model '{self.model}') could not produce a report "
                f"({type(exc).__name__}: {exc}). Make sure Ollama is running and the model is pulled "
                f"(ollama pull {self.model}), then try again. No report was generated or saved."
            ) from exc
        manual = (not findings) or any(not f["contexts"] for f in findings)
        notes = [f"No reference context for {f['label']}." for f in findings if not f["contexts"]]
        return {"provider": self.name, "text": text, "sections": [], "manual_review_required": manual, "notes": notes}


def build_generator(settings):
    """Build the one and only report generator (the LLM).

    GENERATOR is still read for compatibility, but the template generator no
    longer exists: any value other than "llm" fails loudly here, at startup,
    instead of silently producing template reports.
    """
    if settings.generator != "llm":
        raise RuntimeError(
            f"Unsupported GENERATOR={settings.generator!r}: the template report generator has been removed. "
            "Reports are generated only by the local Generative AI (Ollama + Phi-3.5). Set GENERATOR=llm."
        )
    if not settings.llm_api_key:
        raise RuntimeError("GENERATOR=llm requires LLM_API_KEY (for Ollama use the value 'ollama' — it ignores the key but the client needs a non-empty one)")
    return LLMGenerator(
        settings.llm_base_url,
        settings.llm_api_key,
        settings.llm_model,
        timeout=settings.llm_timeout,
        # getattr: minimal settings doubles (tests) predate these fields.
        max_tokens=getattr(settings, "llm_max_tokens", 768),
        keep_alive=getattr(settings, "llm_keep_alive", "30m"),
    )
