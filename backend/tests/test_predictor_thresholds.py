"""Per-class decision thresholds (model v2 ships validation-tuned
class_thresholds in its config.json; v1 ships none and uses the global 0.5).

predict() must flag each label against ITS OWN threshold when the active
model's config provides one, fall back to the config's global threshold
otherwise, and let an explicit override win over both. A second test pins
the shipped v2 registry: every threshold key must be one of the
checkpoint's class_names (a typo'd key would silently never fire), and the
thresholds reported by predict() must be the config's values.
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


def test_shipped_v2_thresholds_match_checkpoint_labels():
    service = ModelService(ROOT / "model_registry")
    bundle = service.load("v2")
    thresholds = bundle["config"].get("class_thresholds", {})
    assert thresholds, "v2 must ship per-class thresholds"
    assert set(thresholds) <= set(bundle["class_names"])
    with Image.open(ROOT / "backend" / "tests" / "sample_xray.png") as im:
        out = predict(bundle, im.copy())
    by_label = {p["label"]: p for p in out["predictions"]}
    for label, value in thresholds.items():
        assert by_label[label]["threshold"] == float(value)
    # The canonical sample is a strong cardiomegaly case: it must clear even
    # v2's raised 0.65 threshold for that class.
    assert by_label["Cardiomegaly"]["threshold"] == 0.65
    assert by_label["Cardiomegaly"]["flagged"] is True
