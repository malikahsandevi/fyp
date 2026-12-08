# Med Vision AI — Model Evaluation

**What this is:** a small, fully reproducible **sanity-check evaluation** of the
shipped models, run through the app's own inference path
(`backend/app/inference/predictor.py` — same preprocessing, same decision
thresholds as the live API). It is **not** a benchmark on the official
ChestX-ray14 test split, and it must not be quoted as one.

- **Part 1 (2026-12-06)** covers **model v1** (`model_registry/v1`,
  DenseNet-121, 14 classes, single 0.5 threshold). All numbers were measured
  by `backend/evaluation/evaluate.py`; the raw per-image scores are preserved
  in `backend/evaluation/results_commons20.json` (shipped pipeline) and
  `backend/evaluation/results_commons20_enhanced.json` (comparison pipeline).
- **Part 2 (2026-12-07)** covers **model v2** (`model_registry/v2`, the
  group's newly trained DenseNet-121, now the active model): (a) the
  held-out test-set evaluation **supplied by the group with the model**,
  reported verbatim and attributed — it was not re-run here because their
  test set is not in this package; (b) the same 16-image Commons sanity
  check run on v2 under the per-class thresholds it originally shipped
  with (raw scores in `backend/evaluation/results_commons20_v2.json`), so
  the two models can be compared on identical inputs; and (c) the same
  sanity check under a single global 0.5 — the shipped rule since the
  project owner's final decision on 2026-12-08, recorded below (raw
  scores in `backend/evaluation/results_commons20_v2_global05.json`).

## Dataset

- **Source:** the 20 frontal chest X-rays in `chest-xrays/` (Wikimedia
  Commons; per-file titles and licences in `chest-xrays/SOURCES.md`). Each
  image carries exactly **one** label taken from its Commons file title —
  no diagnosis was inferred from the image itself.
- **Scored: 16 images.** Only images whose Commons label maps unambiguously
  to one of the model's 14 classes (or to "normal") were scored:
  normal ×4, Cardiomegaly ×2, Effusion ("pleural effusion") ×2,
  Pneumonia ×2, Pneumothorax ×2, Edema ("pulmonary edema") ×1,
  Atelectasis ×1, Emphysema ×1, Hernia ×1.
- **Excluded: 4 images** — tuberculosis, COVID-19, lung cancer and heart
  failure are not among the model's 14 classes, and mapping them onto a
  class (e.g. heart failure → Cardiomegaly+Edema+Effusion) would be
  guessing. They are listed as excluded in the results JSON.
- **Why not the ChestX-ray14 test split?** The group's training data is not
  in this repository: the checkpoint's own metadata records
  `image_source: /home/hassan/FYP/medvision/processed_224` on the trainer's
  machine. No labelled dataset, test split or label file exists in either
  project workspace, and the official NIH release could not be downloaded
  and independently verified within this round's scope. A full test-split
  benchmark remains future work (see "Limits").

## Method

- Model loaded via the app's `ModelService` (active registry version `v1`),
  predictions via `predict()` — identical code path to `POST /api/v1/predict`.
- Preprocessing: the shipped default — resize to 224×224 + ImageNet
  normalisation (training-aligned; see the preprocessing note in README.md).
  A second run with the optional enhancement (`PREPROCESS_ENHANCE=true`,
  median denoise + CLAHE) is reported for comparison.
- Metrics (plain NumPy, no scikit-learn): per-label AUC (rank statistic)
  where a label has both positive and negative cases; per-label accuracy /
  precision / recall / specificity / F1 at the configured threshold 0.5;
  micro- and macro-averages; and two study-level checks (titled condition is
  the top-scored label; normal images with nothing flagged).

## Results — shipped pipeline (plain resize + normalise)

| Label | Positives | AUC | Accuracy | Precision | Recall | Specificity | F1 |
|---|---|---|---|---|---|---|---|
| Atelectasis | 1 | 0.067 | 0.875 | 0.000 | 0.000 | 0.933 | 0.000 |
| Cardiomegaly | 2 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 |
| Effusion | 2 | 0.929 | 0.938 | 0.667 | 1.000 | 0.929 | 0.800 |
| Infiltration | 0 | – | 0.875 | 0.000 | – | 0.875 | – |
| Mass | 0 | – | 0.938 | 0.000 | – | 0.938 | – |
| Nodule | 0 | – | 0.875 | 0.000 | – | 0.875 | – |
| Pneumonia | 2 | 0.536 | 0.875 | – | 0.000 | 1.000 | – |
| Pneumothorax | 2 | 0.750 | 0.875 | – | 0.000 | 1.000 | – |
| Consolidation | 0 | – | 1.000 | – | – | 1.000 | – |
| Edema | 1 | 1.000 | 0.938 | – | 0.000 | 1.000 | – |
| Emphysema | 1 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 |
| Fibrosis | 0 | – | 0.938 | 0.000 | – | 0.938 | – |
| Pleural_Thickening | 0 | – | 0.938 | 0.000 | – | 0.938 | – |
| Hernia | 1 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 |

- **Micro-averaged:** precision 0.400, recall 0.500, F1 0.444.
- **Macro-averaged** over the 5 labels that have both positive cases and at
  least one positive prediction (Atelectasis, Cardiomegaly, Effusion,
  Emphysema, Hernia): precision 0.733, recall 0.800, F1 0.760.
- **Mean per-label AUC** over the 8 labels with positive cases: 0.785.
- **Study level:** the titled condition was the model's top-scored label in
  **5 of 12** abnormal images; **all 4 normal images had nothing flagged**
  (no false alarms at the 0.5 threshold).
- Per-image detail (top scores): both cardiomegaly images scored 0.948 and
  0.989 on Cardiomegaly; both effusion images scored 0.785 / 0.786 on
  Effusion; the edema image ranked Edema first among its true classes by AUC
  but scored 0.422 — below the 0.5 flagging threshold; the two pneumonia
  images scored only 0.291 and 0.026 on Pneumonia; the atelectasis image
  scored 0.029 on Atelectasis.

## Results — comparison pipeline (median denoise + CLAHE, `PREPROCESS_ENHANCE=true`)

Same 16 images, same thresholds: micro precision 0.158, recall 0.250,
F1 0.194; macro F1 0.489; mean per-label AUC 0.768; titled condition
top-scored in 2 of 12 abnormal images; normals still clean (4 of 4).
On this sanity set the enhancement the model never saw in training
measurably **hurts** — one more reason the training-aligned pipeline is the
shipped default (see README, "Training parity").

## Bundled sample X-ray — v1 (backend/tests/sample_xray.png)

| Pipeline | Cardiomegaly | Effusion | Hernia | Flagged (≥ 0.5) |
|---|---|---|---|---|
| Enhancement ON (previous default) | 89.85% | 60.24% | 51.74% | Cardiomegaly, Effusion, Hernia |
| Training-aligned (current default) | 91.62% | 46.74% | 20.56% | Cardiomegaly only |

---

# Part 2 — Model v2 (added 2026-12-07)

Model v2 is the group's newly trained DenseNet-121 (same 14 classes, same
class order as v1 — verified identical in both checkpoints). It was trained
on **14,881 selected records** (positive-label instances balanced to 1,500
per disease, including augmentation), with 2,528 validation and **2,657 test
records** after cleaning; unknown labels (−1) were masked in training and
evaluation. Unlike v1's single 0.5 threshold, v2 originally shipped
**per-class thresholds tuned on its validation set** (e.g. Cardiomegaly
0.65, Pneumonia 0.50, most others 0.10–0.35), and the app applied them
exactly as shipped until the decision below.

**Threshold decision (2026-12-08).** By the project owner's decision, the
shipped v2 configuration (`model_registry/v2/config.json`) was switched
to a **single global threshold of 0.5 for all 14 classes** —
`class_thresholds` was emptied, the same decision rule as v1 (commit
`f3d406b`). The weights were unchanged; it was a configuration change
only. The tuned thresholds it replaced were preserved here as the
record: Atelectasis 0.10, Cardiomegaly 0.65, Effusion 0.15,
Infiltration 0.10, Mass 0.10, Nodule 0.10, Pneumonia 0.50,
Pneumothorax 0.10, Consolidation 0.15, Edema 0.35, Emphysema 0.15,
Fibrosis 0.20, Pleural_Thickening 0.35, Hernia 0.10. Under that rule,
section (a)'s **fixed-0.5 column (P/R/F1/accuracy 0.686/0.275/0.344/
0.879) described the shipped rule** on the group's own test split.
Section (b) keeps the sanity check as measured under the tuned
thresholds; section (c) re-runs it under the 0.5 rule.

**Reversal (same day, 2026-12-08).** The owner then reversed the
decision: the **per-class validation-tuned thresholds listed above are
restored in `model_registry/v2/config.json`** and are once again the
shipped rule, so the running system matches the submitted FYP documents
(report, poster, standee and presentation), which all describe per-class
thresholds. Both records stay: section (b) describes the configuration
now in force, and section (c) preserves the brief global-0.5 episode
and its measurements as history. On the group's own test split it is
therefore again the **tuned column of section (a) (P/R/F1/accuracy
0.463/0.583/0.496/0.824)** that describes the shipped rule.

**Final decision (same day, 2026-12-08).** The owner then settled the
question for good in favour of the simpler rule: the **single global
threshold of 0.5 for all 14 classes is the shipped configuration** —
`class_thresholds` is empty again in `model_registry/v2/config.json` —
and this time the documents were brought into line with the code: the
FYP report, poster, standee and presentation were all updated the same
day to describe the single-threshold rule instead of per-class
thresholds. The tuned table above remains in this file as the historical
record of how the model was originally delivered, and section (b) keeps
its measurements; neither describes the shipped rule any longer. On the
group's own test split it is the **fixed-0.5 column of section (a)
(P/R/F1/accuracy 0.686/0.275/0.344/0.879)** that describes the shipped
rule, and section (c) — the sanity check under the global 0.5 rule —
describes the configuration now in force.

## (a) Supplied held-out test-set evaluation (group's own report)

These numbers come from the `evaluation/` folder delivered with the model
(`summary.json`, `test_fixed.csv`, `test_validation_tuned.csv`) — **the
group's own held-out test results, reproduced here verbatim; they were not
independently re-run**, because the test set itself is not part of this
package.

Macro-averaged over the 14 labels (2,657 test records):

| Metric | Fixed 0.5 threshold | Validation-tuned thresholds |
|---|---|---|
| AUROC | 0.806 | 0.806 |
| Average precision | 0.498 | 0.498 |
| Accuracy | 0.879 | 0.824 |
| Precision | 0.686 | 0.463 |
| Recall | 0.275 | 0.583 |
| F1 | 0.344 | 0.496 |

Per-label, validation-tuned (AUROC / F1): Hernia 0.975 / 0.905,
Cardiomegaly 0.908 / 0.593, Edema 0.884 / 0.479, Emphysema 0.870 / 0.516,
Pneumonia 0.840 / 0.689, Mass 0.814 / 0.457, Effusion 0.804 / 0.576,
Fibrosis 0.803 / 0.299, Pneumothorax 0.798 / 0.437, Consolidation 0.741 /
0.362, Pleural_Thickening 0.740 / 0.334, Atelectasis 0.719 / 0.439,
Nodule 0.700 / 0.355, Infiltration 0.689 / 0.507.

**On the proposal's ≥ 85 % target:** the supplied fixed-threshold accuracy
(87.9 %) is above 85 % as a raw number — but, exactly as Part 1's Limits
explain, plain accuracy on a sparse multi-label test set is inflated by
true negatives (predicting "nothing" already scores ≈ 0.88 here), and the
balanced metrics from the same run (F1 0.344 at 0.5; 0.496 tuned; average
precision 0.498) are far below 85 %. The honest statement is unchanged:
**the ≥ 85 % accuracy/precision/recall/F1 criterion is not established** —
v2's own numbers confirm accuracy only in the inflated sense. Also note the
group's own caveat, kept from their handoff: the v1 and v2 test sets
differ, so **no v1-vs-v2 superiority claim** is made from these tables;
threshold tuning deliberately trades precision for fewer missed positives.

## (b) The same 16-image Commons sanity check, run on v2 (tuned thresholds)

Same images, same harness (`evaluate.py`), v2's per-class thresholds as
originally shipped (superseded on 2026-12-08 — see (c) for the shipped
configuration):

| Label | Positives | AUC | Accuracy | Precision | Recall | Specificity | F1 |
|---|---|---|---|---|---|---|---|
| Atelectasis | 1 | 0.200 | 0.438 | 0.000 | 0.000 | 0.467 | 0.000 |
| Cardiomegaly | 2 | 0.929 | 0.875 | 0.500 | 1.000 | 0.857 | 0.667 |
| Effusion | 2 | 0.929 | 0.938 | 0.667 | 1.000 | 0.929 | 0.800 |
| Infiltration | 0 | – | 0.875 | 0.000 | – | 0.875 | – |
| Mass | 0 | – | 0.312 | 0.000 | – | 0.312 | – |
| Nodule | 0 | – | 0.938 | 0.000 | – | 0.938 | – |
| Pneumonia | 2 | 0.893 | 0.875 | – | 0.000 | 1.000 | – |
| Pneumothorax | 2 | 0.786 | 0.875 | – | 0.000 | 1.000 | – |
| Consolidation | 0 | – | 0.875 | 0.000 | – | 0.875 | – |
| Edema | 1 | 1.000 | 0.938 | – | 0.000 | 1.000 | – |
| Emphysema | 1 | 1.000 | 0.938 | 0.500 | 1.000 | 0.933 | 0.667 |
| Fibrosis | 0 | – | 0.500 | 0.000 | – | 0.500 | – |
| Pleural_Thickening | 0 | – | 0.875 | 0.000 | – | 0.875 | – |
| Hernia | 1 | 1.000 | 0.312 | 0.083 | 1.000 | 0.267 | 0.154 |

- **Micro-averaged:** precision 0.109, recall 0.500, F1 0.179.
- **Macro-averaged** (labels with positives and ≥ 1 positive prediction):
  precision 0.350, recall 0.800, F1 0.457.
- **Mean per-label AUC** over the 8 labels with positive cases: **0.842**
  (v1: 0.785 — v2 ranks several labels better here, e.g. Pneumonia AUC
  0.536 → 0.893, Pneumothorax 0.750 → 0.786).
- **Study level:** titled condition top-scored in **4 of 12** abnormal
  images; **0 of 4 normal images were clean** (v1: 4 of 4).

**Read this honestly — the two v2 evaluations measure different things.**
On its own in-distribution test split (above), v2 separates all 14 classes
respectably. On this tiny **out-of-distribution** Commons set, its
validation-tuned thresholds — several as low as 0.10 — over-flag badly:
**Hernia fired on all four normal images (scores 0.36–1.00, vs v1's
0.00–0.01)**, and Mass/Fibrosis crossed their 0.10/0.20 thresholds on most
images too. Score *ranking* (AUC) improved; score *calibration* on foreign
images did not transfer. Anyone demoing v2 should expect more flagged
findings per study than v1 produced, and the flagged list on an unfamiliar
image should be treated with corresponding caution. This is a property of
the model + its tuned thresholds, reported as measured — nothing was
re-tuned or hidden. (It is also what motivated the 2026-12-08 switch to
the global 0.5 rule; (c) shows how much of it that fixed. After a brief
same-day restoration of the per-class thresholds, the owner settled
finally on the global 0.5 rule with the documents updated to match —
see the decision notes in Part 2's introduction.)

## (c) The same sanity check under the global 0.5 threshold (the shipped rule — final decision 2026-12-08)

Same images, same harness, same weights — only the decision rule changed:
every class flagged at 0.5 (raw scores in
`backend/evaluation/results_commons20_v2_global05.json`). This is the
shipped configuration since the project owner's final decision on
2026-12-08 (see the decision notes above); the per-class tuned
thresholds of section (b) are preserved there as history:

| Label | Positives | AUC | Accuracy | Precision | Recall | Specificity | F1 |
|---|---|---|---|---|---|---|---|
| Atelectasis | 1 | 0.200 | 0.875 | 0.000 | 0.000 | 0.933 | 0.000 |
| Cardiomegaly | 2 | 0.929 | 0.875 | 0.500 | 1.000 | 0.857 | 0.667 |
| Effusion | 2 | 0.929 | 0.938 | 0.667 | 1.000 | 0.929 | 0.800 |
| Infiltration | 0 | – | 1.000 | – | – | 1.000 | – |
| Mass | 0 | – | 0.875 | 0.000 | – | 0.875 | – |
| Nodule | 0 | – | 1.000 | – | – | 1.000 | – |
| Pneumonia | 2 | 0.893 | 0.875 | – | 0.000 | 1.000 | – |
| Pneumothorax | 2 | 0.786 | 0.875 | – | 0.000 | 1.000 | – |
| Consolidation | 0 | – | 1.000 | – | – | 1.000 | – |
| Edema | 1 | 1.000 | 0.938 | – | 0.000 | 1.000 | – |
| Emphysema | 1 | 1.000 | 0.938 | – | 0.000 | 1.000 | – |
| Fibrosis | 0 | – | 0.938 | 0.000 | – | 0.938 | – |
| Pleural_Thickening | 0 | – | 0.938 | 0.000 | – | 0.938 | – |
| Hernia | 1 | 1.000 | 0.438 | 0.100 | 1.000 | 0.400 | 0.182 |

- **Micro-averaged:** precision 0.227, recall 0.417, F1 0.294 — against
  the tuned thresholds' 0.109 / 0.500 / 0.179. Total false positives fell
  from **49 to 17**; one true positive was lost (6 → 5).
- **Macro-averaged** over the 4 labels with defined precision/recall/F1
  at 0.5 (Atelectasis, Cardiomegaly, Effusion, Hernia): precision 0.317,
  recall 0.750, F1 0.412. The tuned run's macro covered 6 labels
  (0.350 / 0.800 / 0.457); the label sets differ, so the micro row above
  is the cleaner comparison.
- **Mean per-label AUC: 0.842 — unchanged**, as it must be: AUC measures
  score ranking and does not depend on the threshold.
- **Study level:** titled condition top-scored in **4 of 12** abnormal
  images (unchanged); **1 of 4 normal images clean** (tuned: 0 of 4).

**What the 0.5 rule does and does not fix.** It removes most of the
over-flagging: Mass and Fibrosis no longer fire across the set, and the
false-positive count drops by almost two-thirds. It does **not** make the
normal studies clean — Hernia's raw scores on three of the four normal
images are 0.998, 0.787 and 0.917, above any 0.5 cut, so those three
still flag Hernia alone. That residue is a property of the model's scores
on out-of-distribution images, not of the threshold choice; no threshold
at or below 0.5 can remove it, and raising the global cut above ~0.92 to
suppress it would also silence real findings. On the in-distribution
side, the bundled sample and the cardiomegaly case flagged exactly the
one strong finding each under this rule (next section). The owner
settled on this rule as the final configuration on 2026-12-08, with the
project documents updated to describe it; the tuned thresholds remain
recorded in section (b) as the model's original delivery state.

## Bundled sample X-ray — v2 (backend/tests/sample_xray.png)

| Model | Top scores | Flagged |
|---|---|---|
| v2, tuned thresholds (original delivery — superseded 2026-12-08) | Cardiomegaly 98.63%, Fibrosis 40.41%, Mass 15.81%, Atelectasis 15.60% | Cardiomegaly (thr 0.65), Fibrosis (0.20), Mass (0.10), Atelectasis (0.10) |
| v2, global 0.5 (shipped — final decision 2026-12-08) | same scores | **Cardiomegaly only** |

For comparison, on `05-cardiomegaly.jpg` v2 scores Cardiomegaly 98.93 %,
Hernia 33.27 % and Fibrosis 28.96 % — all three flagged under the tuned
thresholds (the shipped rule), **Cardiomegaly only** under the 0.5 rule. On
`01-normal.jpg` the tuned thresholds flagged five labels (Hernia 99.79 %
among them) where v1 flagged none; under 0.5 it still flags **Hernia
alone** (99.79 % ≥ 0.5) — see (c).

## Limits — read before quoting any number above

1. **Tiny sample.** 16 images, with 1–2 positives per label. A single image
   swings a per-label recall by 50–100 points. These numbers check that the
   model behaves sanely; they do not estimate clinical performance.
2. **Single-label ground truth.** A "cardiomegaly" radiograph may genuinely
   also show effusion or oedema, but the Commons title names one condition,
   so the other 13 classes are scored as negative. This biases precision
   **downward** (e.g. one cardiomegaly image also scored Effusion 0.948,
   counted here as a false positive).
3. **Accuracy is the least informative column.** With 14 labels and sparse
   positives, predicting "nothing" already scores ≈ 0.9 accuracy; that is
   why this report leads with precision / recall / F1 / AUC.
4. **The proposal's ≥ 85 % target is NOT confirmed by these evaluations.**
   On the Part 1 sanity set, v1 is strong on Cardiomegaly, Effusion,
   Emphysema and Hernia, weak on Pneumonia, Pneumothorax and Atelectasis,
   and Edema ranks correctly but below the flagging threshold. For v2, the
   group's supplied test-set accuracy (87.9 % at a fixed 0.5 threshold)
   clears 85 % only in the true-negative-inflated sense Limit 3 describes;
   its precision/recall/F1 (0.686/0.275/0.344 fixed; 0.463/0.583/0.496
   tuned) do not. Whether either model meets the ≥ 85 %
   accuracy/precision/recall/F1 success criterion can only be settled by an
   independently run benchmark on the full ChestX-ray14 test split with
   its multi-label ground truth — that benchmark has not been run by us,
   and no number for it is claimed anywhere in this package.
5. Scores are raw model outputs, not calibrated probabilities (see the
   disclaimer served with every API response).

## Reproduce

```bash
cd backend
# evaluates whichever model version is ACTIVE (model_registry/active.json;
# v2 since 2026-12-07 — activate v1 first to reproduce the Part 1 numbers).
# With v2's current config (restored tuned per-class thresholds) this
# reproduces Part 2(b):
python -m evaluation.evaluate --dataset commons20 \
    --images /path/to/chest-xrays --out evaluation/results_commons20_v2.json
# (results_commons20_v2_global05.json, Part 2(c), was produced under the
# global 0.5 rule briefly shipped on 2026-12-08 — empty class_thresholds
# in v2/config.json to reproduce it.)
# comparison run (v1, enhanced pipeline):
PREPROCESS_ENHANCE=true python -m evaluation.evaluate --dataset commons20 \
    --images /path/to/chest-xrays --out evaluation/results_commons20_enhanced.json
```
