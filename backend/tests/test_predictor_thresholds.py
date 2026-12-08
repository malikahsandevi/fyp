"""Per-class decision thresholds (a model's config.json MAY ship
validation-tuned class_thresholds; predict() must then flag each label
against its own threshold. v2 ships them — its validation-tuned per-class
thresholds were briefly replaced by a single global 0.5 on 2026-12-08 and
restored the same day by the project owner's decision so the system
matches the submitted documents — see EVALUATION.md Part 2. v1 ships
none and uses its global threshold throughout.)

predict() must flag each label against ITS OWN threshold when the active
model's config provides one, fall back to the config's global threshold
otherwise, and let an explicit override win over both. A second test pins
the shipped v2 registry to the restored tuned thresholds: the config
carries the full per-class table, and the canonical sample flags exactly
Cardiomegaly, Fibrosis, Mass and Atelectasis under it.
"""
from pathlib import Path

import torch
import torch.nn as nn
from PIL import Image

from app.inference.predictor import predict
from app.inference.service import ModelService

ROOT = Path(__file__).resolve().parents[2]


class _FixedLogits(nn.Module):
    """Returns the same logits for every input: sigmoid -> [0.3, 0.3, 0.8]."""

    def forward(self, x):
        return torch.tensor([[0.3, 0.3, 0.8]]).logit()


def _bundle(config):
    return {
        "version": "test",
        "config": config,
        "class_names": ["A", "B", "C"],
        "model": _FixedLogits().eval(),
        "device": torch.device("cpu"),
    }


_BASE_CONFIG = {"architecture": "stub", "input_size": [224, 224], "mean": [0.0] * 3, "std": [1.0] * 3, "threshold": 0.5}


def test_per_class_thresholds_flag_independently():
    bundle = _bundle({**_BASE_CONFIG, "class_thresholds": {"B": 0.1}})
    out = predict(bundle, Image.new("RGB", (64, 64)))
    by_label = {p["label"]: p for p in out["predictions"]}
    assert by_label["A"]["threshold"] == 0.5 and by_label["A"]["flagged"] is False  # 0.3 < 0.5
    assert by_label["B"]["threshold"] == 0.1 and by_label["B"]["flagged"] is True  # 0.3 >= 0.1
    assert by_label["C"]["threshold"] == 0.5 and by_label["C"]["flagged"] is True  # 0.8 >= 0.5


def test_threshold_override_beats_per_class():
    bundle = _bundle({**_BASE_CONFIG, "class_thresholds": {"B": 0.1}})
    out = predict(bundle, Image.new("RGB", (64, 64)), threshold_override=0.9)
    assert all(p["threshold"] == 0.9 and p["flagged"] is False for p in out["predictions"])


def test_shipped_v2_uses_tuned_per_class_thresholds():
    service = ModelService(ROOT / "model_registry")
    bundle = service.load("v2")
    # Owner decision 2026-12-08 (reversal): v2 ships its validation-tuned
    # per-class thresholds again, matching the submitted documents.
    tuned = bundle["config"].get("class_thresholds") or {}
    assert tuned, "v2 must ship per-class thresholds"
    assert tuned["Cardiomegaly"] == 0.65
    assert tuned["Hernia"] == 0.10
    assert tuned["Fibrosis"] == 0.20
    with Image.open(ROOT / "backend" / "tests" / "sample_xray.png") as im:
        out = predict(bundle, im.copy())
    by_label = {p["label"]: p for p in out["predictions"]}
    # Each prediction reports its own class threshold, not the global one.
    assert all(p["threshold"] == tuned[p["label"]] for p in out["predictions"])
    # Canonical sample under the tuned thresholds: Cardiomegaly (0.9863 >=
    # 0.65), Fibrosis (0.4041 >= 0.20), Mass (0.1581 >= 0.10) and
    # Atelectasis (0.1560 >= 0.10) flag — exactly these four.
    assert by_label["Cardiomegaly"]["flagged"] is True
    assert by_label["Fibrosis"]["flagged"] is True
    # Predictions are reported in class order.
    assert [p["label"] for p in out["predictions"] if p["flagged"]] == [
        "Atelectasis",
        "Cardiomegaly",
        "Mass",
        "Fibrosis",
    ]
