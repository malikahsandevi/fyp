# MedVision AI — Model Evaluation

**What this is:** a small, fully reproducible **sanity-check evaluation** of the
shipped model (`model_registry/v1`, DenseNet-121, 14 ChestX-ray14 classes),
run on 2026-12-06 through the app's own inference path
(`backend/app/inference/predictor.py` — same preprocessing, same 0.5 decision
thresholds as the live API). It is **not** a benchmark on the official
ChestX-ray14 test split, and it must not be quoted as one. All numbers below
were measured by `backend/evaluation/evaluate.py`; the raw per-image scores
are preserved in `backend/evaluation/results_commons20.json` (shipped
pipeline) and `backend/evaluation/results_commons20_enhanced.json`
(comparison pipeline).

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

## Bundled sample X-ray (backend/tests/sample_xray.png)

| Pipeline | Cardiomegaly | Effusion | Hernia | Flagged (≥ 0.5) |
|---|---|---|---|---|
| Enhancement ON (previous default) | 89.85% | 60.24% | 51.74% | Cardiomegaly, Effusion, Hernia |
| Training-aligned (current default) | 91.62% | 46.74% | 20.56% | Cardiomegaly only |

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
4. **The proposal's ≥ 85 % target is NOT confirmed by this evaluation.**
   On this sanity set the model is strong on Cardiomegaly, Effusion,
   Emphysema and Hernia, weak on Pneumonia, Pneumothorax and Atelectasis,
   and Edema ranks correctly but below the flagging threshold. Whether the
   model meets the ≥ 85 % accuracy/precision/recall/F1 success criterion
   can only be settled on the full ChestX-ray14 test split with its
   multi-label ground truth — that benchmark has not been run, and no
   number for it is claimed anywhere in this package.
5. Scores are raw model outputs, not calibrated probabilities (see the
   disclaimer served with every API response).

## Reproduce

```bash
cd backend
python -m evaluation.evaluate --dataset commons20 \
    --images /path/to/chest-xrays --out evaluation/results_commons20.json
# comparison run:
PREPROCESS_ENHANCE=true python -m evaluation.evaluate --dataset commons20 \
    --images /path/to/chest-xrays --out evaluation/results_commons20_enhanced.json
```
