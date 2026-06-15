"""YOLOv8 product detector.

Loads an Ultralytics model once (lazy singleton) and counts instances of the
configured target classes in a single frame (numpy BGR image from OpenCV).

The pretrained `yolov8n.pt` is trained on COCO, which has a generic `bottle`
class but no "Coca-Cola" brand class. Point MODEL_PATH at fine-tuned weights and
set TARGET_CLASSES to your custom class name to detect a specific SKU instead.
"""
from __future__ import annotations

import threading
from dataclasses import dataclass

import numpy as np

from app.config import settings

_model = None
_model_lock = threading.Lock()


@dataclass
class DetectionResult:
    count: int
    boxes: list[dict]  # {x1,y1,x2,y2,cls,conf}


def _load_model():
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                # Imported lazily so the app can start even before weights download.
                from ultralytics import YOLO

                _model = YOLO(settings.model_path)
    return _model


def detect(frame: np.ndarray, target_classes: list[str] | None = None) -> DetectionResult:
    """Run detection on one BGR frame and count the target classes."""
    targets = [t.lower() for t in (target_classes or settings.target_class_list)]
    model = _load_model()
    results = model.predict(frame, conf=settings.confidence, verbose=False)

    boxes: list[dict] = []
    count = 0
    for r in results:
        names = r.names  # {class_id: name}
        if r.boxes is None:
            continue
        for b in r.boxes:
            cls_id = int(b.cls[0])
            cls_name = str(names.get(cls_id, cls_id)).lower()
            conf = float(b.conf[0])
            if targets and cls_name not in targets:
                continue
            x1, y1, x2, y2 = (float(v) for v in b.xyxy[0].tolist())
            boxes.append(
                {"x1": x1, "y1": y1, "x2": x2, "y2": y2, "cls": cls_name, "conf": conf}
            )
            count += 1
    return DetectionResult(count=count, boxes=boxes)
