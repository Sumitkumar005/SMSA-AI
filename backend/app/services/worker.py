"""Processing pipeline: frame -> YOLO detect -> compliance -> persist -> broadcast.

For the MVP this runs in-process: heavy CV work is pushed to a thread pool so the
event loop stays responsive, and each result is broadcast over WebSocket. The
README documents how to swap this loop for a Kafka producer/consumer at scale.
"""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone

import numpy as np

from app.db import alerts as alerts_col
from app.db import detections as detections_col
from app.db import rules as rules_col
from app.models.common import serialize
from app.models.schemas import ComplianceStatus
from app.services import compliance, detector, video
from app.ws_manager import manager


async def _active_rule(shop_id: str, product_id: str | None) -> dict | None:
    query: dict = {"shop_id": shop_id, "active": True}
    if product_id:
        query["product_id"] = product_id
    return await rules_col().find_one(query)


async def process_frame(
    frame: np.ndarray,
    shop_id: str,
    product_id: str | None,
    target_classes: list[str] | None,
    source: str = "upload",
) -> dict:
    """Detect, evaluate compliance, persist and broadcast a single frame."""
    loop = asyncio.get_running_loop()

    # Heavy, blocking work off the event loop.
    result = await loop.run_in_executor(None, detector.detect, frame, target_classes)
    rule = await _active_rule(shop_id, product_id)
    verdict = await compliance.evaluate(rule, result.count, shop_id, product_id)

    frame_name = await loop.run_in_executor(
        None, video.annotate_and_save, frame, result.boxes, verdict.status.value, result.count
    )

    doc = {
        "shop_id": shop_id,
        "product_id": product_id,
        "count": result.count,
        "status": verdict.status.value,
        "reason": verdict.reason,
        "rule_id": verdict.rule_id,
        "threshold": verdict.threshold,
        "frame_url": f"/media/{frame_name}",
        "boxes": result.boxes,
        "source": source,
        "timestamp": datetime.now(timezone.utc),
    }
    res = await detections_col().insert_one(doc)
    doc["_id"] = res.inserted_id
    out = serialize(doc)

    if verdict.status == ComplianceStatus.NON_COMPLIANCE:
        await alerts_col().insert_one({
            "shop_id": shop_id,
            "product_id": product_id,
            "detection_id": out["id"],
            "reason": verdict.reason,
            "count": result.count,
            "threshold": verdict.threshold,
            "timestamp": doc["timestamp"],
        })

    await manager.broadcast({"type": "detection", "data": out})
    return out


async def process_video(
    path: str,
    shop_id: str,
    product_id: str | None,
    target_classes: list[str] | None,
    source: str = "upload",
) -> int:
    """Iterate sampled frames of a video/RTSP source through the pipeline.

    Returns the number of frames processed. Runs as a background task.
    """
    processed = 0
    loop = asyncio.get_running_loop()
    # video.sample_frames is a blocking generator; pull frames in the executor.
    gen = video.sample_frames(path)
    while True:
        frame = await loop.run_in_executor(None, lambda: next(gen, None))
        if frame is None:
            break
        await process_frame(frame, shop_id, product_id, target_classes, source)
        processed += 1
    await manager.broadcast({"type": "done", "data": {"shop_id": shop_id, "frames": processed}})
    return processed
