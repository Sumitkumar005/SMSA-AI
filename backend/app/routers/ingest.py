"""Ingest endpoints: image/video upload, webcam frame, optional RTSP, plus the
live WebSocket stream that pushes detections to the dashboard."""
import asyncio
import os
import tempfile

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, WebSocket, WebSocketDisconnect

from app.services import video, worker
from app.ws_manager import manager

router = APIRouter(prefix="/api/ingest", tags=["ingest"])

_IMAGE_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
_VIDEO_EXTS = {".mp4", ".mov", ".avi", ".mkv", ".webm"}


def _classes(target_classes: str | None) -> list[str] | None:
    if not target_classes:
        return None
    return [c.strip().lower() for c in target_classes.split(",") if c.strip()]


@router.post("/image")
async def ingest_image(
    shop_id: str = Form(...),
    product_id: str | None = Form(default=None),
    target_classes: str | None = Form(default=None),
    source: str = Form(default="upload"),
    file: UploadFile = File(...),
):
    """Single image or webcam snapshot -> one detection result (synchronous)."""
    data = await file.read()
    try:
        frame = video.decode_image(data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return await worker.process_frame(frame, shop_id, product_id, _classes(target_classes), source)


@router.post("/video")
async def ingest_video(
    shop_id: str = Form(...),
    product_id: str | None = Form(default=None),
    target_classes: str | None = Form(default=None),
    file: UploadFile = File(...),
):
    """Video upload -> sampled frames processed in the background; results stream over WS."""
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in _VIDEO_EXTS:
        raise HTTPException(status_code=400, detail=f"Unsupported video type: {ext}")

    fd, tmp_path = tempfile.mkstemp(suffix=ext)
    with os.fdopen(fd, "wb") as f:
        f.write(await file.read())

    async def _run():
        try:
            await worker.process_video(tmp_path, shop_id, product_id, _classes(target_classes), "upload")
        finally:
            try:
                os.remove(tmp_path)
            except OSError:
                pass

    asyncio.create_task(_run())
    return {"status": "processing", "message": "Video accepted; results will stream over WebSocket."}


@router.post("/rtsp")
async def ingest_rtsp(
    shop_id: str = Form(...),
    rtsp_url: str = Form(...),
    product_id: str | None = Form(default=None),
    target_classes: str | None = Form(default=None),
):
    """Register a live RTSP CCTV stream for processing (best-effort, background)."""
    async def _run():
        try:
            await worker.process_video(rtsp_url, shop_id, product_id, _classes(target_classes), "rtsp")
        except Exception as e:  # RTSP can fail to open; report via WS
            await manager.broadcast({"type": "error", "data": {"shop_id": shop_id, "error": str(e)}})

    asyncio.create_task(_run())
    return {"status": "processing", "message": "RTSP stream registered."}


@router.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await manager.connect(ws)
    try:
        while True:
            # We don't expect client messages, but keep the socket alive.
            await ws.receive_text()
    except WebSocketDisconnect:
        await manager.disconnect(ws)
    except Exception:
        await manager.disconnect(ws)
