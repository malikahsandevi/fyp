# Med Vision AI – Intelligent Medical Image Analysis Assistant (FastAPI backend + Next.js frontend)

Research/demo system. **Not for clinical diagnosis.**

Complete working system: DenseNet-121 chest X-ray analysis with Grad-CAM and
RAG-grounded reports, **user accounts (JWT auth)**, **server-side history in
MongoDB** — everything runs exactly as the
proposal's 7-step pipeline describes.

## Run on your local system

Prerequisites: **Python 3.11+** (https://www.python.org/downloads/ — tick
"Add python.exe to PATH"), **Node.js 18+ LTS** (https://nodejs.org/) and
**MongoDB Community Server** (https://www.mongodb.com/try/download/community).
Then follow the manual steps below — MongoDB first, then the backend, then
the frontend.

## Run manually (terminals)

**0. MongoDB** — accounts and history need a MongoDB server on
`mongodb://localhost:27017` (install MongoDB Community Server). Without it
the backend still starts and the
public endpoints work, but auth/history answer 503.

**1. Start the backend** (terminal 1):
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env       # defaults work out of the box; set your own JWT_SECRET for real use
uvicorn app.main:app --port 8000
# API docs: http://localhost:8000/docs   health: http://localhost:8000/health
```
(Windows CMD: `py -m venv .venv` then `.venv\Scripts\activate.bat`.)

**2. Start the frontend** (terminal 2) — **production mode** (fast page
navigation; do NOT use `npm run dev` for real use — dev mode recompiles
every page on first visit and feels very slow):
```bash
cd frontend
cp .env.local.example .env.local   # contains NEXT_PUBLIC_API_URL=http://localhost:8000
npm install
npm run build                      # one time — and again after any code change
npm run start                      # http://localhost:3000
```
(Only for editing the code itself: `npm run dev`, then rebuild with
`npm run build` before real use.)

**3. Demo script (what to show):**
1. Open **http://localhost:3000** — landing page with the upload zone.
2. Click **Register** (top right) and create an account, or **Login** with an
   existing one. Analysis and history are per-account.
3. Upload `backend/tests/sample_xray.png` (or any chest X-ray PNG/JPEG) in
   **Try It Now**. The image is preprocessed (noise reduction + CLAHE contrast
   adjustment + resize + normalize), analyzed by the DenseNet121 model, saved
   to your account history, and the Result page opens automatically.
4. On **Result**: read the verdict and confidence, and the score bars for all
   14 findings.
5. Click the **Cardiomegaly** row — the **Grad-CAM** heatmap for that finding
   overlays the X-ray (explainable AI: which region drove the prediction).
6. Scroll to the **report**: the flagged finding is explained with context
   retrieved from the medical knowledge base (RAG), quoted with its citation
   and similarity score. Findings with no reliable retrieved context are
   suppressed and marked "manual clinical evaluation required" instead of
   being invented.
7. Click **Download Report** to save the formatted PDF report (patient
   details, the X-ray and Grad-CAM images, all scores, findings table and
   the generated report).
8. Open **History** (top nav): the analysis you just ran is listed from the
   database — reopen it with **View Result**, download it, or delete it.
9. Open **Profile**: your real account (name, email, member-since date) and
   your scan statistics from the database. (Signed out, it shows Login /
   Sign Up actions instead — the page holds no hardcoded person data.)
10. Open **Models & Knowledge** (top nav): model **v2 (DenseNet121)** is
    active (v1 is retained in the registry — see "Models" below), the
    knowledge base shows **15 documents** indexed; **Re-index**
    reloads the knowledge base without restarting.

Proposal documents (proposal + presentation) are in `docs/`.

```
medvision-ai-final/
├─ model_registry/      <- MODELS (alag attach hote hain, backend code se bahar)
│   ├─ active.json         {"active_model": "v2"}
│   ├─ v2/ config.json + model.pth   <- ACTIVE: naya trained model, single global 0.5 threshold
│   └─ v1/ config.json + model.pth   <- pehla model (rollback ke liye mehfooz)
├─ backend/             <- FastAPI (Python)
│   ├─ app/inference/      adapters, model service (hot-swap), predictor, Grad-CAM
│   ├─ app/rag/            knowledge-base loader + cosine retrieval (swappable embedder)
│   ├─ app/generation/     report generator (local LLM via Ollama — OpenAI-compatible; the only generator)
│   ├─ app/auth.py         user accounts: bcrypt passwords + JWT bearer tokens
│   ├─ app/db.py           MongoDB access (pymongo) — degrades gracefully if DB is down
│   ├─ knowledge_base/     *.md files (Hassan yahan verified literature dalega)
│   └─ tests/              pytest — API, adapters, RAG, auth + history (mongomock)
├─ frontend/            <- Next.js (App Router, TypeScript, Tailwind) — NEW design
└─ docs/                <- FYP proposal document + proposal presentation
```

## Frontend (new design)

The frontend was rebuilt to the new MedVision AI design (orange / dark navy /
peach, top navigation only — no sidebar) and is wired entirely to the real
FastAPI backend below. There is no dummy or sample data anywhere: every score,
finding and report shown comes from `POST /api/v1/analyze`.

Pages:

- `/` — Landing (hero, Key Features, About, footer) with the **Try It Now**
  upload zone. Uploading a PNG/JPEG chest X-ray calls `POST /api/v1/analyze`
  (login required — signed-out visitors are routed to `/login` with a notice)
  and opens the result view with the real response.
- `/register` · `/login` — Account pages. Passwords are bcrypt-hashed
  server-side; login returns a JWT (7 days) that the browser stores and
  attaches to API calls. The header shows your name + **Logout** when signed
  in, **Login / Register** when not.
- `/result` — Result view for one analysis (loaded from the server-side
  history record): uploaded image with **Grad-CAM** viewer (click any score
  row to retarget the heatmap via `POST /api/v1/gradcam?label=...`), overall
  verdict derived from the real predictions vs each class threshold
  (flagged = score ≥ threshold), confidence = top prediction score, score
  bars for **all** predictions (collapsible, 7 + 7 two-column layout),
  Key Findings, Analysis Details, the real generated report with retrieved
  evidence, and a Download Report button that generates a formatted PDF
  (generated in the browser from the stored analysis). With no analysis, it
  shows an honest empty state.
- `/history` — Your account's analyses, from MongoDB via
  `GET /api/v1/history`. "View Result" reopens the stored real response,
  **Download** saves its report, **Delete** removes the record. Only your
  own records are ever returned.
- `/profile` — Your real account from `GET /api/v1/auth/me` (name, email,
  Member Since = your actual account creation date) with Total Scans and
  Last Activity from your database history. Nothing on this page is
  hardcoded: signed-out visitors see a Login / Sign Up prompt instead.
- `/models` — Models & Knowledge: registry versions from `GET /api/v1/models`,
  Activate / Reload (`POST /api/v1/models/activate`, `/reload`), knowledge-base
  status (`GET /api/v1/knowledge`) and Re-index (`POST /api/v1/knowledge/reload`).

Frontend API base URL: `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`) —
copy `frontend/.env.local.example` to `frontend/.env.local` to change it.

## Run (manual)

MongoDB first (any local mongod on :27017),
then backend (WSL/Linux):
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # optional — defaults work; set JWT_SECRET for real use
uvicorn app.main:app --port 8000
# docs: http://localhost:8000/docs
```
Frontend (production mode — see the note in "Run manually" above;
`npm run dev` is only for editing code and navigates slowly):
```bash
cd frontend
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm install
npm run build
npm run start               # http://localhost:3000
```
Tests: `cd backend && pip install -r requirements-dev.txt && pytest`
(29 tests: API/adapters/RAG + auth & history against an in-memory MongoDB fake + the LLM generator against a mocked OpenAI-compatible endpoint — including proof that a dead LLM fails the analysis and stores nothing.)

## Accounts, auth & history (how it works)

- **Users** live in MongoDB (`users` collection): name, unique email,
  bcrypt password hash, created_at. Register validates name, email format
  and password ≥ 8 characters; a duplicate email is a clear 400.
- **Login** returns an HS256 **JWT** (`JWT_SECRET` env, 7-day expiry). The
  frontend stores it in localStorage and sends `Authorization: Bearer …`.
- **Protected** (401 without a valid token): `POST /api/v1/analyze`,
  `GET /api/v1/history`, `GET /api/v1/history/{id}`,
  `DELETE /api/v1/history/{id}`, `GET /api/v1/history/stats`,
  `GET /api/v1/auth/me`. **Public**: `/health`, `GET /api/v1/model`,
  `GET /api/v1/models`, `GET /api/v1/knowledge`, `POST /api/v1/predict`,
  `POST /api/v1/gradcam`. Admin endpoints keep their `X-Admin-Token` rule.
- **History**: every analyze is saved for its owner (`analyses` collection:
  file name, image size/format, model version, predictions, findings,
  report, grounded / manual-review flags, created_at) and the response
  carries the new record's `analysis_id`. The record also stores the images
  (`images.original` — the upload downscaled to max 1024 px as JPEG;
  `images.gradcam` — the Grad-CAM PNG for the top finding) so the PDF
  report can be regenerated from History; the history **detail** endpoint
  returns them, the **list** endpoint never does. Records saved before this
  existed simply have no `images` field and their PDF says so. History
  reads are owner-only — another user's record id returns 404.
- **DB-down behaviour**: if MongoDB is unreachable the backend still starts
  and inference still works; the history save is skipped with a logged
  warning (`analysis_id: null`) and auth/history endpoints return a clear
  503 instead of crashing.

## Open-source AI reports — Ollama + Phi-3.5 Mini

Reports are written **only** by a real open-source LLM running **locally on
your own PC**. The old deterministic template generator has been **removed**
— there is no offline report path and no fallback. If the LLM cannot write
the report, the analysis fails with a clear error and nothing is saved
(see "If Ollama is off" below).

- **Ollama** (https://ollama.com) is the runner program — it downloads,
  serves and runs local models through an OpenAI-compatible API at
  `http://localhost:11434/v1`. It installs as a normal Windows app and
  auto-starts with Windows.
- **Phi-3.5 Mini** is the model — a small open model by Microsoft
  (**~2.3 GB** at the default Q4 quantization). It was chosen for a
  CPU-only PC with **8 GB RAM and no GPU** (an i5 5th gen runs it fine);
  7B+ models would be too slow on that hardware, so they are not the
  default here.
- The LLM writes **closed-book**: it receives only the flagged findings and
  the retrieved knowledge-base passages, at temperature 0, with citations.

**If Ollama is off**, unreachable or errors, `/api/v1/analyze` returns a
clear **503** ("AI report generation is unavailable … No report was
generated or saved") and **no analysis is stored**. There is deliberately
no substitute report — a template/fake report on real data is worse than
an honest error. Start Ollama and retry.

**Setup** — by hand:

1. Install Ollama from https://ollama.com/download
2. `ollama pull phi3.5`
3. Nothing else is required: the backend defaults already are
   ```
   GENERATOR=llm
   LLM_BASE_URL=http://localhost:11434/v1
   LLM_API_KEY=ollama
   LLM_MODEL=phi3.5
   LLM_TIMEOUT=600
   ```
   (Set them in `backend/.env` only to override — e.g. a different model
   or a cloud OpenAI-compatible API. `LLM_API_KEY=ollama` is a placeholder
   — Ollama ignores the key, but the OpenAI-compatible client requires a
   non-empty value. Any `GENERATOR` value other than `llm` makes the
   backend refuse to start.)
4. Restart the backend. Every report's provider reads `llm:phi3.5`.

**Honest timing note:** on an i5 / 8 GB RAM / no-GPU PC, one AI report
takes roughly **20–40 seconds** (the chest X-ray inference itself stays
fast — it is only the report prose that waits on the local model).

*Proposal alignment:* the FYP proposal specifies the report-generation step
generically (an LLM writing the report from retrieved context, via the
group's RAG work) and names no specific model or vendor — the local
Ollama + Phi-3.5 Mini choice is a configuration decision for this
hardware, not a proposal requirement. A cloud OpenAI-compatible API can be
configured with the same `.env` variables instead.

## Pipeline (POST /api/v1/analyze)
image -> preprocess (resize 224x224 -> normalize — the training-aligned default; the checkpoint's training config used a pre-resized `processed_224` cache with no enhancement step. Optional proposal-step-2 enhancement — median denoise + CLAHE — is available via `PREPROCESS_ENHANCE=true` for demonstration) -> CNN scores -> flagged findings -> knowledge retrieval (cosine similarity >= `RETRIEVAL_MIN_SCORE`) -> report -> JSON.
Agar kisi finding ke liye threshold se upar koi context nahi mila to text suppress hota hai aur "manual evaluation required" dikhta hai.
Grad-CAM: `POST /api/v1/gradcam?label=...` (frontend mein score row click karne par).

## Models — v2 active hai (2026-12-07)

Registry mein do trained models hain, dono DenseNet-121 / 14 classes
(checkpoints ki `class_names` tarteeb dono mein bilkul aik jaisi hai):

- **v2 — ACTIVE.** Group ka naya trained model (14,881 records; held-out
  test par group ki supplied evaluation: macro AUROC 0.806 — tafseel
  `EVALUATION.md` Part 2 mein). Threshold: **single global 0.5** — saari
  14 classes ke liye aik hi threshold (owner ka final faisla, 2026-12-08;
  usi din report, poster, standee aur presentation bhi isi rule ke
  mutabiq update kar diye gaye). Model asal mein validation-tuned
  **per-class thresholds** ke sath aya tha (Cardiomegaly 0.65, Pneumonia
  0.50, baqi 0.10–0.35); 2026-12-08 ko pehle 0.5 ship hua, phir documents
  se match karne ke liye per-class kuch dair wapas aya, aur aakhir mein
  owner ne 0.5 ko hi final kar diya — poori kahani EVALUATION.md Part 2
  ki decision note mein hai, aur tuned values wahan record ke tor par
  mehfooz hain. Aik imaandar note: 0.5 par bhi v2 na-ashna
  (out-of-distribution) tasveeron par kuch findings zyada flag kar sakta
  hai — Commons sanity set par false positives tuned thresholds ke 49 ke
  muqable mein 17 hue aur normals 1/4 saaf hui (EVALUATION.md Part 2(c))
  — demo se pehle parh lein.
- **v1 — retained.** Pehla model, single 0.5 threshold. **Rollback:** Models
  & Knowledge page par v1 ko `Activate` kar dein (ya
  `model_registry/active.json` mein `"active_model": "v1"` likh kar
  backend restart kar dein). Koi code change nahi chahiye.

## Model update kaise karein (backend/frontend code change nahi)
1. Naya folder `model_registry/v2/` banayein: `model.pth` (`model_state_dict` + ordered `class_names` [+ `metadata`]) aur `config.json` (`architecture`, `checkpoint`, `input_size`, `mean`, `std`, `threshold`, optional `class_thresholds`, `description`).
2. Frontend ke **Models & Knowledge** page par `Activate` dabayein (ya `POST /api/v1/models/activate {"version":"v2"}`). Restart nahi chahiye.
3. Agar load fail ho to purana model active rehta hai (safe rollback).
4. Class list checkpoint se aati hai, isliye classes ki tadaad/tarteeb badal sakti hai; frontend `predictions` list par iterate karta hai.
5. **Nayi architecture** (e.g. EfficientNet-B4): ya to `app/inference/adapters.py` mein `register_architecture(name, build, gradcam_layer)` add karein, ya model folder mein `adapter.py` rakhein (`build_model(num_classes, config)` + optional `gradcam_layer(model)`) aur `ALLOW_MODEL_PLUGINS=true` set karein (kyunke ye code execute karta hai).
Built-in: `densenet121`, `efficientnet_b0`.
Ek ya zyada model path ke liye `MODEL_REGISTRY_DIR` env se registry kahin bhi rakh sakte hain.

## RAG — how it is wired
Retrieval-Augmented Generation is **on by default** and needs no extra setup:
at backend startup the retriever (`backend/app/rag/retriever.py`) indexes every
`backend/knowledge_base/*.md` file (15 documents / 60 chunks) using **dense
embeddings by default** — `EMBEDDER=sentence-transformers` with
all-MiniLM-L6-v2, whose weights are **bundled in `backend/models/`** so the
package works fully offline. `EMBEDDER=tfidf` selects the dependency-free
TF-IDF embedder instead, and if the sentence-transformers package or weights
are ever unavailable the retriever falls back to TF-IDF with a warning rather
than crashing (`GET /api/v1/knowledge` always shows the embedder actually
running). In `POST /api/v1/analyze`, each flagged finding
(score ≥ its threshold) is queried against the index; only contexts with cosine
similarity ≥ `RETRIEVAL_MIN_SCORE` (default **0.35**, calibrated on this
knowledge base: the 14 label queries score 0.43–0.86 against their own
documents with MiniLM, an unrelated query scores ~0.11; for TF-IDF use 0.15)
are attached to the finding
(`grounded: true`) and quoted in the generated report with a citation. A flagged
finding with **no** context above the threshold gets no invented text — its
report section says "manual clinical evaluation required", the context is marked
suppressed in the report notes, and `manual_review_required` is set.
Check it live: `GET /api/v1/knowledge` returns the indexed counts. After editing
knowledge-base files, re-index without restarting from the frontend's
**Models & Knowledge** page (**Re-index** button) or via
`POST /api/v1/knowledge/reload` (sends `X-Admin-Token` if `ADMIN_TOKEN` is set).

## Knowledge base / LLM
- `backend/knowledge_base/*.md` (front-matter: `title`, `labels`, `source`). The files were **rewritten on 2026-12-06** as proper clinical reference summaries (definition, chest-X-ray features, clinical context, caveats) grounded in standard radiology teaching and the ChestX-ray14 label definitions (Wang et al., 2017; Irvin et al., 2019) — no fabricated citations or statistics. They are educational references for this prototype, not a clinical guideline. Edit karein, phir UI se *Re-index*.
- Embedder: `EMBEDDER=sentence-transformers` (default; all-MiniLM-L6-v2 weights bundled in `backend/models/`, `RETRIEVAL_MIN_SCORE=0.35` calibrated — see the RAG section) ya `EMBEDDER=tfidf` (offline, tab `RETRIEVAL_MIN_SCORE=0.15`). Note: the proposal's suggested 0.75 for embeddings was measured against this KB and would leave 12 of 14 findings with no retrieved context, which is why 0.35 is shipped.
- Report: sirf `GENERATOR=llm` — report hamesha asal Generative AI (default: local Ollama + Phi-3.5, `LLM_BASE_URL=http://localhost:11434/v1`, `LLM_API_KEY=ollama`, `LLM_MODEL=phi3.5`, temperature 0, closed-book prompt). Template generator **remove ho chuka hai** — koi fallback nahi; Ollama band ho to analyze clear 503 error deta hai aur kuch save nahi hota.

## API
`GET /health` · `GET /api/v1/model` · `GET /api/v1/models` · `POST /api/v1/models/activate` · `POST /api/v1/models/reload` · `GET /api/v1/knowledge` · `POST /api/v1/knowledge/reload` · `POST /api/v1/predict` · `POST /api/v1/analyze` · `POST /api/v1/gradcam`
Auth: `POST /api/v1/auth/register` · `POST /api/v1/auth/login` · `GET /api/v1/auth/me`
History (login required): `GET /api/v1/history?limit=&offset=` · `GET /api/v1/history/stats` · `GET /api/v1/history/{id}` · `DELETE /api/v1/history/{id}`
Admin endpoints ke liye `ADMIN_TOKEN` set karein (header `X-Admin-Token`).

## Evaluation
See **EVALUATION.md** (package root): a measured sanity-check evaluation of
the shipped model on 16 labelled Wikimedia Commons chest X-rays (per-label
AUC / precision / recall / F1 at the 0.5 threshold, plus the enhanced-vs-
training-aligned preprocessing comparison), produced by
`backend/evaluation/evaluate.py` with the raw scores kept in
`backend/evaluation/results_commons20*.json`. It is a sanity check, not a
ChestX-ray14 test-split benchmark — the report says so plainly, including
that the proposal's ≥85% target is not confirmed by it.

## Project status
Complete: inference + Grad-CAM + RAG reports, user accounts (JWT),
MongoDB history.
Training parity (resolved 2026-12-06): the checkpoint's own metadata
(`original_training_config`) documents training on a pre-resized
`processed_224` cache (1024->224) with affine/contrast-jitter augmentation
only — no median filter, no CLAHE. Inference now defaults to exactly that
pipeline (plain resize + ImageNet normalization, `PREPROCESS_ENHANCE=false`);
the proposal-step-2 enhancement remains available as an opt-in toggle.
Measured effect on the bundled sample X-ray: enhancement ON gave
Cardiomegaly 89.85% / Effusion 60.24% / Hernia 51.74% (3 flagged); the
training-aligned pipeline gives Cardiomegaly 91.62% / Effusion 46.74%
(1 flagged) — see EVALUATION.md for the full score table.
