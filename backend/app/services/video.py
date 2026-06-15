"""OpenCV helpers: sample frames from a video/RTSP source and annotate frames."""
from __future__ import annotations

import os
import uuid
from collections.abc import Iterator

import cv2
import numpy as np

from app.config import settings


def _ensure_media_dir() -> str:
    os.makedirs(settings.media_dir, exist_ok=True)
    return settings.media_dir


def sample_frames(path: str, every_seconds: float | None = None) -> Iterator[np.ndarray]:
    """Yield one BGR frame every `every_seconds` from a video file or RTSP url."""
    every = every_seconds if every_seconds is not None else settings.sample_every_seconds
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise ValueError(f"Could not open video source: {path}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    step = max(1, int(round(fps * every)))
    idx = 0
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            if idx % step == 0:
                yield frame
            idx += 1
    finally:
        cap.release()


def decode_image(data: bytes) -> np.ndarray:
    """Decode raw image bytes (e.g. a webcam snapshot or uploaded photo) into BGR."""
    arr = np.frombuffer(data, dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None:
        raise ValueError("Could not decode image bytes")
    return frame


def annotate_and_save(frame: np.ndarray, boxes: list[dict], status: str, count: int) -> str:
    """Draw boxes + a status banner, save as JPEG under MEDIA_DIR, return its filename."""
    _ensure_media_dir()
    img = frame.copy()
    ok = status == "Compliance"
    color = (80, 200, 120) if ok else (60, 60, 235)  # BGR: green / red

    for b in boxes:
        p1 = (int(b["x1"]), int(b["y1"]))
        p2 = (int(b["x2"]), int(b["y2"]))
        cv2.rectangle(img, p1, p2, color, 2)
        label = f"{b['cls']} {b['conf']:.2f}"
        cv2.putText(img, label, (p1[0], max(0, p1[1] - 6)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1, cv2.LINE_AA)

    banner = f"{status}  |  count: {count}"
    cv2.rectangle(img, (0, 0), (img.shape[1], 34), color, -1)
    cv2.putText(img, banner, (10, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.7,
                (255, 255, 255), 2, cv2.LINE_AA)

    fname = f"{uuid.uuid4().hex}.jpg"
    cv2.imwrite(os.path.join(settings.media_dir, fname), img)
    return fname
