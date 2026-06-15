# SMAA-AI — Retail Shelf Compliance Monitoring

AI-powered system that watches shop camera feeds, **detects and counts a target product**
(e.g. Coca-Cola bottles) on the shelf with **YOLOv8**, runs each count through a **configurable
rules engine**, and labels every shop **Compliance** or **Non-Compliance** on a live dashboard.

Built to demo on a laptop today, with a documented path to **RTSP CCTV + Kafka** for 200-shop scale.

---

## What it does

- **Detect + count** the product in any frame (uploaded photo/video, webcam, or RTSP stream).
- **Evaluate compliance** per shop+product with rules: `MIN_FACINGS`, `MAX_DAILY`, `STOCK_OUT`.
- **Live dashboard**: 200-shop status grid, KPIs, real-time detection feed (WebSocket).
- **Per-shop history**, annotated frames, alerts, and **analytics** (trends, top non-compliant shops).

## Architecture

```
[Upload image/video | webcam | (optional) RTSP]
        │  POST /api/ingest/*
        ▼
   FastAPI ─► asyncio worker ─► YOLOv8 detect+count ─► Compliance rules engine
        │                                                     │
        │                                  status = Compliance | Non-Compliance + reason
        │                                                     │
        ├──────► MongoDB (shops, products, rules, detections, alerts)
        │                                                     │
        └──────► WebSocket broadcast ─► React dashboard (count, status, annotated frame)
```

**Stack:** FastAPI · Motor (async MongoDB) · Ultralytics YOLOv8 · OpenCV · React + Vite + TypeScript +
Tailwind + Recharts.

---

## Quick start

### Option A — Docker (everything, incl. MongoDB)

```bash
docker compose up --build
```

- Dashboard: http://localhost:8080
- API docs:  http://localhost:8000/docs

> First backend start downloads `yolov8n.pt` (~6 MB) — needs internet once.

### Option B — Run locally (dev)

**1. MongoDB** — start a local instance. Easiest via Docker:

```bash
docker run -d -p 27017:27017 --name smaa-mongo mongo:7
```

(or install MongoDB Community Server and run `mongod`)

**2. Backend**

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows  (use: source .venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
copy .env.example .env          # cp on macOS/Linux
uvicorn app.main:app --reload --port 8000
```

On first launch it auto-creates indexes and **seeds 200 demo shops**, 2 products, and a
`MIN_FACINGS` rule (threshold 5) per shop.

**3. Frontend**

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173  (proxies /api + /media to :8000)
```

---

## Try it (end-to-end)

1. Open the dashboard → you'll see the 200-shop grid (grey = not yet monitored).
2. Go to **Live Monitor**, pick a shop, choose **Image** and upload a shelf photo with bottles
   (or use **Webcam** → *Start camera* → *Capture & detect*).
3. The result panel shows the **annotated frame**, the **detected count**, and a
   **Compliance / Non-Compliance** badge. The dashboard grid + live feed update instantly.
4. Go to **Compliance Rules**, raise the shop's **Min facings** above the count you just saw,
   **Save**, then re-run that shop → status flips to **Non-Compliance** and an alert is recorded.
5. **Analytics** shows the daily trend, current split, and top non-compliant shops.

---

## Configuration (`backend/.env`)

| Var | Default | Meaning |
|-----|---------|---------|
| `MONGO_URI` | `mongodb://localhost:27017` | MongoDB connection |
| `MODEL_PATH` | `yolov8n.pt` | YOLO weights (swap for fine-tuned Coke model) |
| `TARGET_CLASSES` | `bottle` | Class name(s) counted as "the product" |
| `CONFIDENCE` | `0.35` | Min detection confidence |
| `SAMPLE_EVERY_SECONDS` | `2.0` | Frame sampling rate for videos/RTSP |

---

## Detecting actual Coca-Cola (fine-tuning)

The pretrained `yolov8n.pt` is trained on COCO and only knows a **generic `bottle`** class — great for
the demo, but it can't tell Coke from any other bottle. To detect a specific branded SKU:

1. Collect & label shelf images of the product (e.g. with [Roboflow](https://roboflow.com)) →
   export in YOLO format with a class like `coca_cola`.
2. Fine-tune:
   ```bash
   yolo detect train data=coke.yaml model=yolov8n.pt epochs=50 imgsz=640
   ```
3. Point the backend at the new weights and class — **no code change**:
   ```env
   MODEL_PATH=./weights/coke.pt
   TARGET_CLASSES=coca_cola
   ```

---

## Scaling to 200 live shops (Kafka + RTSP)

The MVP processes frames in-process via an asyncio worker. For 200 concurrent CCTV streams, swap that
single step for a streaming pipeline — the detector, compliance engine, and DB layer stay identical:

```
[RTSP ingest workers] ──produce──► Kafka topic "frames" (key = shop_id)
                                         │
                          [detector consumer group]  ← scale horizontally (N pods/GPUs)
                                         │ detect + evaluate compliance
                                         ▼
                                  Kafka topic "results" ──► persist (MongoDB) + WebSocket fan-out
```

- **Partitioning:** key frames by `shop_id` so each shop's stream stays ordered; add partitions to scale.
- **Ingest:** replace the upload endpoint with RTSP reader workers (`cv2.VideoCapture(rtsp_url)`),
  one per camera or pooled — the `/api/ingest/rtsp` endpoint already demonstrates RTSP processing.
- **Inference:** run the detector consumers on GPU nodes; YOLOv8 batches frames for throughput.
- **Backpressure & durability:** Kafka buffers bursts and survives consumer restarts; use a local
  **Redpanda** container as a drop-in Kafka for dev.

`backend/app/services/worker.py` is the single seam to change — everything downstream is reused.

---

## Project layout

```
backend/app
  ├─ main.py            FastAPI app, CORS, routers, static media, startup seed
  ├─ config.py          env-driven settings
  ├─ db.py              Motor client + indexes
  ├─ models/            Pydantic schemas
  ├─ services/          detector (YOLOv8), video (OpenCV), compliance engine, worker
  └─ routers/           shops, products, rules, detections, analytics, ingest (+WS)
frontend/src
  ├─ pages/             Dashboard, Shops, ShopDetail, LiveMonitor, Rules, Analytics
  ├─ components/        StatusBadge, StatCard, Layout, PageHeader
  ├─ api/               typed client + types
  ├─ hooks/             useWebSocket
  └─ state/             LiveContext (shared live detection stream)
```

## API surface

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/shops` | list shops with latest status |
| GET | `/api/analytics/summary` | dashboard KPIs |
| GET | `/api/analytics/timeseries` | daily compliance trend |
| POST | `/api/ingest/image` | detect one image/webcam frame (sync) |
| POST | `/api/ingest/video` | detect a video (streams over WS) |
| POST | `/api/ingest/rtsp` | register an RTSP stream |
| WS | `/api/ingest/ws` | live detection events |
| GET/POST/PATCH | `/api/rules` | configure compliance rules |

Full interactive docs at `/docs`.
