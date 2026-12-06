"""MedVision AI — model evaluation (sanity-check harness).

Runs the SHIPPED model (model_registry, active version) through the app's own
inference path (app.inference.predictor.predict — same preprocessing, same
thresholds) on a small labelled image set and computes multi-label metrics
with plain NumPy (no scikit-learn dependency):

  * per-label AUC (rank / Mann-Whitney statistic, ties averaged) where the
    label has at least one positive and one negative case;
  * per-label accuracy / precision / recall / specificity / F1 at the model's
    configured decision threshold (config.json, default 0.5);
  * micro- and macro-averaged precision / recall / F1;
  * study-level checks: for single-label sources, whether the titled
    condition is the model's top-scored label, and for "normal" images how
    often nothing is flagged.

Datasets
--------
commons20 : the 20 Wikimedia Commons chest X-rays in
    <repo>/chest-xrays/ (labels from the Commons file titles, see
    SOURCES.md there). Only images whose Commons label maps UNAMBIGUOUSLY to
    one of the model's 14 classes (or to "normal") are scored; the rest are
    listed as EXCLUDED with the reason — no label is ever guessed.

    Mapping (Commons label -> model class):
        normal           -> (no finding)
        cardiomegaly     -> Cardiomegaly
        pleural-effusion -> Effusion
        pneumonia        -> Pneumonia
        pneumothorax     -> Pneumothorax
        pulmonary-edema  -> Edema
        atelectasis      -> Atelectasis
        emphysema        -> Emphysema
        hernia           -> Hernia
    Excluded: tuberculosis, covid-19, lung-cancer, heart-failure — none of
    these is one of the model's 14 classes, and mapping them onto a class
    (e.g. heart-failure -> Cardiomegaly+Edema+Effusion) would be guessing.

    IMPORTANT: single-label ground truth. A "cardiomegaly" image may in
    reality also show effusion or edema, but the source title names only one
    condition; the other 13 classes are therefore treated as negative for
    that image. This biases per-label precision DOWNWARD and makes this a
    sanity check, not a benchmark. See EVALUATION.md.

Usage
-----
    cd backend
    python -m evaluation.evaluate --dataset commons20 \
        --images /path/to/chest-xrays --out evaluation/results_commons20.json

The JSON output records the model version, the preprocessing mode actually
in effect (PREPROCESS_ENHANCE), every image's full 14-class scores, the
ground truth used, and all computed metrics, so the run is reproducible.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from app.config import settings  # noqa: E402
from app.inference.predictor import predict  # noqa: E402
from app.inference.service import ModelService  # noqa: E402

COMMONS20 = [
    # (filename, commons label, model class or None for normal, scored?)
    ("01-normal.jpg", "normal", None, True),
    ("02-normal.png", "normal", None, True),
    ("03-normal.jpg", "normal", None, True),
    ("04-normal.jpg", "normal", None, True),
    ("05-cardiomegaly.jpg", "cardiomegaly", "Cardiomegaly", True),
    ("06-cardiomegaly.png", "cardiomegaly", "Cardiomegaly", True),
    ("07-pleural-effusion.png", "pleural-effusion", "Effusion", True),
    ("08-pleural-effusion.jpg", "pleural-effusion", "Effusion", True),
    ("09-pneumonia.jpg", "pneumonia", "Pneumonia", True),
    ("10-pneumonia.jpg", "pneumonia", "Pneumonia", True),
    ("11-pneumothorax.png", "pneumothorax", "Pneumothorax", True),
    ("12-pneumothorax.jpg", "pneumothorax", "Pneumothorax", True),
    ("13-pulmonary-edema.jpg", "pulmonary-edema", "Edema", True),
    ("14-tuberculosis.png", "tuberculosis", None, False),
    ("15-covid-19.jpg", "covid-19", None, False),
    ("16-atelectasis.jpg", "atelectasis", "Atelectasis", True),
    ("17-emphysema.jpg", "emphysema", "Emphysema", True),
    ("18-lung-cancer.jpg", "lung-cancer", None, False),
    ("19-hernia.png", "hernia", "Hernia", True),
    ("20-heart-failure.png", "heart-failure", None, False),
]
EXCLUDE_REASON = (
    "Commons label is not one of the model's 14 classes and cannot be mapped "
    "to one without guessing; excluded from scoring."
)


def auc_rank(y_true: np.ndarray, y_score: np.ndarray) -> float | None:
    """AUC via the Mann-Whitney U statistic with average ranks for ties."""
    n_pos = int(y_true.sum())
    n_neg = int(len(y_true) - n_pos)
    if n_pos == 0 or n_neg == 0:
        return None
    order = np.argsort(y_score, kind="mergesort")
    ranks = np.empty(len(y_score), dtype=np.float64)
    sorted_scores = y_score[order]
    i = 0
    while i < len(y_score):
        j = i
        while j + 1 < len(y_score) and sorted_scores[j + 1] == sorted_scores[i]:
            j += 1
        ranks[order[i:j + 1]] = (i + j) / 2.0 + 1.0  # 1-based average rank
        i = j + 1
    rank_sum_pos = ranks[y_true == 1].sum()
    return float((rank_sum_pos - n_pos * (n_pos + 1) / 2.0) / (n_pos * n_neg))


def prf(tp: int, fp: int, fn: int) -> tuple[float | None, float | None, float | None]:
    precision = tp / (tp + fp) if (tp + fp) else None
    recall = tp / (tp + fn) if (tp + fn) else None
    if precision is None or recall is None or (precision + recall) == 0:
        f1 = None if (precision is None or recall is None) else 0.0
    else:
        f1 = 2 * precision * recall / (precision + recall)
    return precision, recall, f1


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dataset", choices=["commons20"], default="commons20")
    ap.add_argument("--images", required=True, help="Directory containing the dataset images")
    ap.add_argument("--out", default=None, help="Write results JSON here")
    args = ap.parse_args()

    images_dir = Path(args.images)
    service = ModelService(settings.model_registry_dir, allow_plugins=False)
    bundle = service.load_active()
    labels: list[str] = bundle["class_names"]
    thresholds = np.array([
        float(bundle["config"].get("class_thresholds", {}).get(l, bundle["config"].get("threshold", 0.5)))
        for l in labels
    ])

    rows, excluded = [], []
    for fname, commons_label, model_class, scored in COMMONS20:
        if not scored:
            excluded.append({"file": fname, "commons_label": commons_label, "reason": EXCLUDE_REASON})
            continue
        path = images_dir / fname
        if not path.is_file():
            print(f"MISSING: {path}", file=sys.stderr)
            return 2
        with Image.open(path) as im:
            result = predict(bundle, im.copy())
        scores = np.array([p["score"] for p in sorted(result["predictions"], key=lambda p: labels.index(p["label"]))])
        truth = np.zeros(len(labels), dtype=int)
        if model_class is not None:
            truth[labels.index(model_class)] = 1
        rows.append({
            "file": fname,
            "commons_label": commons_label,
            "model_class": model_class,
            "scores": {l: round(float(s), 6) for l, s in zip(labels, scores)},
            "_scores": scores,
            "_truth": truth,
        })

    y = np.stack([r["_truth"] for r in rows])
    s = np.stack([r["_scores"] for r in rows])
    pred = (s >= thresholds).astype(int)

    per_label = {}
    for j, label in enumerate(labels):
        tp = int(((pred[:, j] == 1) & (y[:, j] == 1)).sum())
        fp = int(((pred[:, j] == 1) & (y[:, j] == 0)).sum())
        fn = int(((pred[:, j] == 0) & (y[:, j] == 1)).sum())
        tn = int(((pred[:, j] == 0) & (y[:, j] == 0)).sum())
        precision, recall, f1 = prf(tp, fp, fn)
        per_label[label] = {
            "support_positives": int(y[:, j].sum()),
            "auc": auc_rank(y[:, j].astype(float), s[:, j]),
            "tp": tp, "fp": fp, "fn": fn, "tn": tn,
            "accuracy": (tp + tn) / len(rows),
            "precision": precision,
            "recall_sensitivity": recall,
            "specificity": tn / (tn + fp) if (tn + fp) else None,
            "f1": f1,
            "threshold": float(thresholds[j]),
        }

    tp = int(((pred == 1) & (y == 1)).sum())
    fp = int(((pred == 1) & (y == 0)).sum())
    fn = int(((pred == 0) & (y == 1)).sum())
    micro_p, micro_r, micro_f1 = prf(tp, fp, fn)
    defined = [v for v in per_label.values() if v["precision"] is not None and v["recall_sensitivity"] is not None and v["f1"] is not None]
    aucs = [v["auc"] for v in per_label.values() if v["auc"] is not None]
    macro = {
        "precision": float(np.mean([v["precision"] for v in defined])) if defined else None,
        "recall": float(np.mean([v["recall_sensitivity"] for v in defined])) if defined else None,
        "f1": float(np.mean([v["f1"] for v in defined])) if defined else None,
        "labels_included": len(defined),
        "auc_mean_over_labels_with_both_classes": float(np.mean(aucs)) if aucs else None,
        "labels_with_auc": len(aucs),
    }
    micro = {"precision": micro_p, "recall": micro_r, "f1": micro_f1, "tp": tp, "fp": fp, "fn": fn}

    # Study-level checks for single-label sources.
    top1_hits, pos_total, normal_clean, normal_total = 0, 0, 0, 0
    for r in rows:
        scores = r["_scores"]
        if r["model_class"] is not None:
            pos_total += 1
            if labels[int(np.argmax(scores))] == r["model_class"]:
                top1_hits += 1
        else:
            normal_total += 1
            if not (scores >= thresholds).any():
                normal_clean += 1
    study_level = {
        "titled_condition_is_top_scored_label": f"{top1_hits}/{pos_total}",
        "normal_images_with_nothing_flagged": f"{normal_clean}/{normal_total}",
    }

    out = {
        "dataset": args.dataset,
        "dataset_note": "Wikimedia Commons single-label sanity set (see SOURCES.md); NOT the ChestX-ray14 test split.",
        "n_scored_images": len(rows),
        "excluded_images": excluded,
        "model_version": bundle["version"],
        "architecture": bundle["config"]["architecture"],
        "preprocess_enhance_in_effect": bool(settings.preprocess_enhance),
        "labels": labels,
        "per_label": per_label,
        "micro": micro,
        "macro": macro,
        "study_level": study_level,
        "images": [{k: v for k, v in r.items() if not k.startswith("_")} for r in rows],
    }
    text = json.dumps(out, indent=2)
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")

    def fmt(x, digits=3):
        return "  n/a" if x is None else f"{x:.{digits}f}"

    print(f"Dataset: commons20  scored={len(rows)}  excluded={len(excluded)}  model={bundle['version']}  enhance={settings.preprocess_enhance}")
    print(f"{'label':<18} {'npos':>4} {'AUC':>6} {'acc':>6} {'prec':>6} {'rec':>6} {'spec':>6} {'F1':>6}")
    for label in labels:
        v = per_label[label]
        print(f"{label:<18} {v['support_positives']:>4} {fmt(v['auc'], 3):>6} {fmt(v['accuracy']):>6} {fmt(v['precision']):>6} {fmt(v['recall_sensitivity']):>6} {fmt(v['specificity']):>6} {fmt(v['f1']):>6}")
    print(f"MICRO  P={fmt(micro['precision'])} R={fmt(micro['recall'])} F1={fmt(micro['f1'])}   MACRO P={fmt(macro['precision'])} R={fmt(macro['recall'])} F1={fmt(macro['f1'])}  meanAUC={fmt(macro['auc_mean_over_labels_with_both_classes'])}")
    print(f"Study-level: titled condition top-scored {study_level['titled_condition_is_top_scored_label']}; normals with nothing flagged {study_level['normal_images_with_nothing_flagged']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
