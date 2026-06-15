# SMAA-AI — Complete Project Guide

> A plain-English walkthrough of **what this project is, why it exists, how every piece works,
> and how to run, use, and extend it.** Read top to bottom — no prior AI knowledge assumed.

---

## 1. The problem in one paragraph

A company sells a product (think **Coca-Cola bottles**) into hundreds of small shops. They want to
make sure every shop is actually **following the agreed rules** — for example "the shelf must always
show at least 5 Coke bottles." Today a human has to physically visit each shop and count. That is
slow, expensive, and inconsistent across **200 shops**.

**SMAA-AI automates that check.** A camera looks at the shelf, the AI **counts the product**, and the
system decides whether that shop is in **Compliance** (following the rule) or **Non-Compliance**
(breaking it) — automatically, in real time, on a dashboard.

This is a well-known industry use case called **"retail shelf / planogram compliance."**
(A *planogram* is just the official plan for how products should sit on a shelf.)

---

## 2. What the system actually does (the "story")

```
  A camera/photo of a shop shelf
              │
              ▼
  ┌───────────────────────────┐
  │  1. SEE   — AI looks at    │   "There are 3 bottles in this picture."
  │     the image (YOLOv8)     │
  └───────────────────────────┘
              │
              ▼
  ┌───────────────────────────┐
  │  2. JUDGE — compare the    │   "The rule says at least 5. We found 3."
  │     count to the rule      │
  └───────────────────────────┘
              │
              ▼
  ┌───────────────────────────┐
  │  3. RECORD — save result   │   status = Non-Compliance
  │     + raise an alert       │   reason = "Only 3 of 5 required facings."
  └───────────────────────────┘
              │
              ▼
  ┌───────────────────────────┐
  │  4. SHOW — push it live    │   Dashboard turns that shop's box RED instantly.
  │     to the dashboard       │
  └───────────────────────────┘
```

Those four steps — **See → Judge → Record → Show** — are the heart of everything below.

---

## 3. The big picture (architecture)

```
            ┌─────────────────────────── YOUR BROWSER ───────────────────────────┐
            │   React dashboard (Dashboard, Shops, Live Monitor, Rules, ...)      │
            └───────────────┬───────────────────────────────┬────────────────────┘
                            │  REST API calls (/api/...)     │  WebSocket (live updates)
                            ▼                                ▼
            ┌──────────────────────────── BACKEND (FastAPI) ─────────────────────┐
            │                                                                    │
            │   Routers ──► Worker ──► [ YOLOv8 detect ] ──► [ Rules engine ]     │
            │      │                         (SEE)               (JUDGE)          │
            │      │                                                │             │
            │      └──────────────────────────► MongoDB ◄──────────┘ (RECORD)     │
            │                                  (database)                         │
            └────────────────────────────────────────────────────────────────────┘
```

Three programs run at the same time:

| Part | Technology | Job |
|------|-----------|-----|
| **Frontend** | React + Vite + TypeScript | The website you look at. Buttons, charts, the shop grid. |
| **Backend**  | Python + FastAPI | The brain. Runs the AI, applies rules, talks to the database. |
| **Database** | MongoDB | The memory. Stores shops, rules, every detection, every alert. |

They talk over **HTTP** (normal request/response, e.g. "give me all shops") and **WebSocket**
(a live channel that lets the backend *push* new results to the browser the moment they happen).

---

## 4. The technology choices (and *why* each one)

| Choice | What it is | Why we picked it |
|--------|-----------|------------------|
| **YOLOv8** (Ultralytics) | An AI model that finds and labels objects in an image. "YOLO" = *You Only Look Once*. | Industry standard for counting things in photos. Fast, accurate, and comes **pre-trained** so it already knows ~80 everyday objects (including `bottle`). |
| **FastAPI** | A Python framework for building web APIs. | Modern, very fast, automatic interactive docs at `/docs`, and natively supports the `async` style needed for live streaming. |
| **MongoDB** | A "NoSQL" database that stores flexible JSON-like documents. | Our data (a detection has a list of boxes, varying fields) fits documents better than rigid tables. Runs locally with one command. |
| **OpenCV** | A computer-vision library. | Reads video files / webcam / camera streams and lets us **draw the boxes** on the saved image. |
| **React + Vite + Tailwind** | Tools to build a fast, good-looking website. | React = the UI; Vite = instant dev server; Tailwind = styling; Recharts = the graphs. |
| **WebSocket** | A two-way live connection between browser and server. | So the dashboard updates **instantly** when a detection happens, without you refreshing. |

> **Why YOLOv8 instead of TensorFlow/Keras?** You mentioned those as options. They work, but for
> *counting objects in a photo* YOLOv8 is simpler, faster, and more accurate out of the box. Under
> the hood YOLOv8 uses PyTorch (another deep-learning engine). You don't have to manage any of that —
> it's one `pip install`.

---

## 5. Key words explained (glossary)

- **Detection** — one run of the AI on one image. Produces: a count, the boxes it drew, and a verdict.
- **Facing** — one visible unit of a product on the shelf (retail term). "5 facings" = 5 bottles visible.
- **Compliance / Non-Compliance** — the two verdicts. Compliance = rule satisfied. Non-Compliance = rule broken.
- **Rule** — the condition we check, e.g. "at least 5 facings." Each shop+product can have its own.
- **Alert** — a record automatically created whenever a shop goes Non-Compliance.
- **Bounding box** — the rectangle the AI draws around each object it found.
- **Confidence** — how sure the AI is (0–1). We ignore anything below 0.35 by default.
- **Inference** — the act of running the AI model on an input. ("First inference downloads the model.")
- **Seeding** — filling an empty database with starter data (our 200 demo shops) the first time it runs.

---

## 6. The three core ideas, in depth

### 6.1 SEE — how the AI counts the product
File: [backend/app/services/detector.py](../backend/app/services/detector.py)

- We load the YOLOv8 model **once** and keep it in memory (loading it every time would be slow).
- Given an image, the model returns every object it found with a label (`person`, `bottle`, …),
  a confidence score, and a box.
- We **keep only the labels we care about** (default: `bottle`) and **count** them.
- That count is the number we judge against the rule.

> The pre-trained model knows a *generic* `bottle`, not the **Coca-Cola brand** specifically.
> That's perfect for a demo. Section 11 explains how to teach it the actual brand.

### 6.2 JUDGE — how compliance is decided
File: [backend/app/services/compliance.py](../backend/app/services/compliance.py)

A rule has a **type** and a **threshold (number)**. We support three types:

| Rule type | Meaning | Example | Verdict logic |
|-----------|---------|---------|---------------|
| `MIN_FACINGS` | Shelf must show at least N units | threshold 5 | count ≥ 5 → Compliance |
| `MAX_DAILY`   | Don't exceed a daily total | threshold 100 | today's running total ≤ 100 → Compliance |
| `STOCK_OUT`   | Shelf must not be empty | — | count > 0 → Compliance |

The engine returns the **status** + a human reason like *"Only 3 of 5 required facings on shelf."*
Adding a new rule type later is literally **one new function** — the design is built to extend.

### 6.3 RECORD & SHOW — saving and broadcasting
File: [backend/app/services/worker.py](../backend/app/services/worker.py)

For each frame the worker: runs detection → applies the rule → **draws the boxes and saves the image**
→ writes a `detection` document to MongoDB → (if Non-Compliance) writes an `alert` → **broadcasts**
the result over WebSocket so every open dashboard updates live.

The heavy AI work is pushed to a background thread so the server stays responsive.

---

## 7. How a single request flows (end to end example)

You upload a shelf photo for *Shop-001* in **Live Monitor**:

1. Browser sends the image to `POST /api/ingest/image` ([routers/ingest.py](../backend/app/routers/ingest.py)).
2. The image bytes are decoded into a picture ([services/video.py](../backend/app/services/video.py)).
3. The **worker** runs YOLOv8 → "3 bottles."
4. It looks up Shop-001's rule → "MIN_FACINGS, need 5."
5. The **compliance engine** decides → "3 < 5 → Non-Compliance."
6. It draws red boxes, saves `media/xxxx.jpg`, writes the detection + an alert to MongoDB.
7. It broadcasts the result; the dashboard's Shop-001 cell turns **red** instantly.
8. The response (count, status, reason, image URL) returns to the Live Monitor page, which shows
   the annotated picture and the verdict.

That exact flow was tested and confirmed working during the build.

---

## 8. The database (what we store)

MongoDB holds 5 **collections** (like folders of documents):

| Collection | One document = | Key fields |
|------------|----------------|-----------|
| `shops` | A shop | code, name, city, region, optional camera URL |
| `products` | A product/SKU we monitor | sku, name, which AI classes map to it |
| `rules` | A compliance rule | shop_id, product_id, type, threshold, active |
| `detections` | One AI result | shop_id, count, status, reason, boxes, image URL, time |
| `alerts` | A Non-Compliance event | shop_id, reason, count, time |

On first startup the backend **auto-seeds** 200 demo shops, 2 Coke products, and a default
`MIN_FACINGS` (threshold 5) rule on every shop — so the app is immediately usable.
See [backend/app/seed.py](../backend/app/seed.py).

---

## 9. The screens (what each page does)

| Page | File | What you do there |
|------|------|-------------------|
| **Dashboard** | [Dashboard.tsx](../frontend/src/pages/Dashboard.tsx) | Top numbers (KPIs), a 200-shop colored grid (green=Compliance, red=Non-Compliance, grey=not checked yet), and a live feed of detections. |
| **Shops** | [Shops.tsx](../frontend/src/pages/Shops.tsx) | Searchable, filterable table of all shops and their latest status. |
| **Shop Detail** | [ShopDetail.tsx](../frontend/src/pages/ShopDetail.tsx) | One shop's latest annotated frame, its rules, and full detection history. |
| **Live Monitor** | [LiveMonitor.tsx](../frontend/src/pages/LiveMonitor.tsx) | **The demo.** Upload a photo/video or use your webcam → see the AI count + verdict live. |
| **Compliance Rules** | [Rules.tsx](../frontend/src/pages/Rules.tsx) | Change a shop's rule type/threshold and save. |
| **Analytics** | [Analytics.tsx](../frontend/src/pages/Analytics.tsx) | Charts: daily trend, compliance split, worst-performing shops. |

---

## 10. How to run it (step by step)

### What you need installed
- **Python 3.12+**, **Node.js 18+**, and **Docker Desktop** (used to run MongoDB easily).

### Step 1 — Start the database
```powershell
docker run -d -p 27017:27017 --name smaa-mongo mongo:7
```
(Already created once? Just start it again: `docker start smaa-mongo`.)

### Step 2 — Start the backend
```powershell
cd c:\smaa-ai\backend
.\.venv\Scripts\activate
uvicorn app.main:app --reload --port 8000
```
First run downloads the AI model file `yolov8n.pt` (~6 MB) — needs internet once.
- Check it's alive: open http://localhost:8000/docs

### Step 3 — Start the frontend
```powershell
cd c:\smaa-ai\frontend
npm run dev
```
- Open the app: **http://localhost:5173**

> Prefer one command for everything? `docker compose up --build` from `c:\smaa-ai` runs all three
> (database + backend + frontend) together. Frontend then lives on http://localhost:8080.

---

## 11. How to try the full demo (5 minutes)

1. Open http://localhost:5173 → **Dashboard** shows the 200-shop grid (all grey = not checked yet).
2. Go to **Live Monitor** → pick a shop → **Image** → upload a shelf photo with bottles
   (or use **Webcam → Start camera → Capture & detect**).
3. You'll see the **annotated image**, the **count**, and a **Compliance / Non-Compliance** badge.
   The Dashboard grid + live feed update instantly.
4. Go to **Compliance Rules** → raise that shop's **Min facings** above the count you just saw → **Save**.
5. Re-run the same shop in Live Monitor → the status now **flips to Non-Compliance**, and an
   **alert** is recorded.
6. Open **Analytics** to see the trend and the split fill in.

---

## 12. Making it detect *real* Coca-Cola (not just "bottle")

Right now the AI detects any generic bottle. To detect the **specific brand**:

1. Take photos of shelves with the product and **label** them (mark each Coke) using a free tool like
   [Roboflow](https://roboflow.com). Export in "YOLO" format with a class name like `coca_cola`.
2. **Train** (fine-tune) the model on those labels:
   ```bash
   yolo detect train data=coke.yaml model=yolov8n.pt epochs=50 imgsz=640
   ```
3. Point the backend at the new brain — **no code change**, just edit `backend/.env`:
   ```env
   MODEL_PATH=./weights/coke.pt
   TARGET_CLASSES=coca_cola
   ```

That's the whole upgrade path from "demo" to "production brand detection."

---

## 13. Scaling from a laptop demo to 200 live CCTV cameras

The demo processes one upload at a time, in the app itself. For 200 cameras streaming 24/7 you add a
**queue in the middle** (Apache **Kafka**, or its lighter cousin **Redpanda**):

```
[200 RTSP cameras] → ingest workers → Kafka "frames" → many AI workers → Kafka "results" → DB + dashboard
```

- **Why a queue?** It absorbs bursts, never loses a frame if a worker restarts, and lets you add more
  AI workers (or GPUs) to go faster — each shop's stream stays in order.
- **What changes in our code?** Only one file: [services/worker.py](../backend/app/services/worker.py).
  The detector, rules engine, database, and dashboard are **reused unchanged**. We built that seam on purpose.
- **RTSP** is the protocol real CCTV cameras (Hikvision, Dahua, etc.) use. The backend already has an
  `/api/ingest/rtsp` endpoint demonstrating it.

The full diagram and config notes are in the main [README.md](../README.md#scaling-to-200-live-shops-kafka--rtsp).

---

## 14. Project folder map

```
smaa-ai/
├─ README.md                 ← quick start + scaling + fine-tuning
├─ docs/PROJECT_GUIDE.md     ← this document
├─ docker-compose.yml        ← run everything with one command
│
├─ backend/                  ← the Python brain
│  ├─ requirements.txt       ← list of Python libraries
│  ├─ .env                   ← settings (DB address, model, thresholds)
│  └─ app/
│     ├─ main.py             ← starts the server, wires everything together
│     ├─ config.py           ← reads settings from .env
│     ├─ db.py               ← connects to MongoDB
│     ├─ seed.py             ← creates the 200 demo shops on first run
│     ├─ ws_manager.py       ← manages live WebSocket connections
│     ├─ models/             ← shapes of our data (validation)
│     ├─ services/           ← detector (SEE), compliance (JUDGE), worker, video
│     └─ routers/            ← the API endpoints (URLs the frontend calls)
│
└─ frontend/                 ← the website
   └─ src/
      ├─ pages/              ← the 6 screens
      ├─ components/         ← reusable UI pieces (badges, cards, layout)
      ├─ api/               ← code that calls the backend
      ├─ hooks/             ← useWebSocket (the live connection)
      └─ state/             ← shares live detections across pages
```

---

## 15. Frequently asked questions

**Q: Where does the AI "knowledge" come from?**
From the pre-trained `yolov8n.pt` file (downloaded on first run). It already learned to recognize ~80
common objects from a big public dataset called COCO. We just use its `bottle` knowledge.

**Q: Is any of the data real?**
The 200 shops and their statuses are **demo/seed data** so the dashboard looks alive immediately.
The detections become real the moment you upload an image or use the webcam.

**Q: Does it need internet?**
Only **once**, to download the ~6 MB model file. After that it runs fully offline (except the web font).

**Q: Where are the annotated images stored?**
In `backend/media/`. They're served back to the dashboard at URLs like `/media/xxxx.jpg`.

**Q: How do I reset the data?**
Stop the backend, delete the MongoDB container (`docker rm -f smaa-mongo`), recreate it, restart the
backend — it re-seeds the 200 shops automatically.

**Q: What was verified to actually work?**
The AI detecting and counting objects, the Compliance and Non-Compliance verdicts, the status flipping
when a rule changes, alerts being created, the analytics charts, the live dashboard, and the saved
annotated images — all tested during the build.

---

## 16. One-line summary

> **SMAA-AI watches shop shelves with AI, counts the product, and tells you which shops are following
> the rules — live, across hundreds of stores — replacing slow manual checks.**
