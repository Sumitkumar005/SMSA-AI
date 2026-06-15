"""SMAA-AI backend entrypoint: FastAPI app, CORS, routers, static media, startup seed."""
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.db import close_client, ensure_indexes
from app.routers import analytics, detections, ingest, products, rules, shops
from app.seed import seed_if_empty


@asynccontextmanager
async def lifespan(app: FastAPI):
    os.makedirs(settings.media_dir, exist_ok=True)
    await ensure_indexes()
    await seed_if_empty()
    yield
    await close_client()


app = FastAPI(title="SMAA-AI — Retail Shelf Compliance", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve annotated frames.
os.makedirs(settings.media_dir, exist_ok=True)
app.mount("/media", StaticFiles(directory=settings.media_dir), name="media")

for r in (shops.router, products.router, rules.router, detections.router,
          analytics.router, ingest.router):
    app.include_router(r)


@app.get("/health", tags=["meta"])
async def health():
    return {"status": "ok", "model": settings.model_path, "targets": settings.target_class_list}
