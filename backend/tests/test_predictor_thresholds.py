"""Per-class decision thresholds (a model's config.json MAY ship
validation-tuned class_thresholds; predict() must then flag each label
against its own threshold. v2 no longer ships them — after a same-day
round trip on 2026-12-08 (global 0.5, then a brief restoration of the
tuned table to match the submitted documents), the project owner's
final decision settled on a single global 0.5 for all classes, with the
documents updated to match — see EVALUATION.md Part 2. v1 ships none
and uses its global threshold throughout.)

predict() must flag each label against ITS OWN threshold when the active
model's config provides one, fall back to the config's global threshold
otherwise, and let an explicit override win over both. A second test pins
the shipped v2 registry to the final global-0.5 rule: the config carries
no per-class table, and the canonical sample flags exactly Cardiomegaly.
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


def test_shipped_v2_uses_global_threshold():
    service = ModelService(ROOT / "model_registry")
    bundle = service.load("v2")
    # Owner's final decision 2026-12-08: v2 ships NO per-class thresholds;
    # every class is judged against the single global 0.5, and all project
    # documents were updated to describe that rule.
    tuned = bundle["config"].get("class_thresholds") or {}
    assert tuned == {}, "v2 must ship an empty class_thresholds (global 0.5 rule)"
    assert bundle["config"]["threshold"] == 0.5
    with Image.open(ROOT / "backend" / "tests" / "sample_xray.png") as im:
        out = predict(bundle, im.copy())
    by_label = {p["label"]: p for p in out["predictions"]}
    # Every prediction reports the global threshold.
    assert all(p["threshold"] == 0.5 for p in out["predictions"])
    # Canonical sample under the global 0.5 rule: only Cardiomegaly
    # (0.9863 >= 0.5) flags; Fibrosis (0.4041), Mass (0.1581) and
    # Atelectasis (0.1560) stay below the cut.
    assert by_label["Cardiomegaly"]["flagged"] is True
    assert by_label["Fibrosis"]["flagged"] is False
    # Predictions are reported in class order.
    assert [p["label"] for p in out["predictions"] if p["flagged"]] == [
        "Cardiomegaly",
    ]
