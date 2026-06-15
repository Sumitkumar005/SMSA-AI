"""Read access to detection events and alerts."""
from fastapi import APIRouter, Query

from app.db import alerts as alerts_col
from app.db import detections as detections_col
from app.models.common import serialize_many

router = APIRouter(prefix="/api", tags=["detections"])


@router.get("/detections")
async def list_detections(
    shop_id: str | None = None,
    status: str | None = None,
    limit: int = Query(default=100, le=1000),
):
    query: dict = {}
    if shop_id:
        query["shop_id"] = shop_id
    if status:
        query["status"] = status
    docs = await detections_col().find(query).sort("timestamp", -1).to_list(length=limit)
    return serialize_many(docs)


@router.get("/alerts")
async def list_alerts(shop_id: str | None = None, limit: int = Query(default=100, le=1000)):
    query: dict = {"shop_id": shop_id} if shop_id else {}
    docs = await alerts_col().find(query).sort("timestamp", -1).to_list(length=limit)
    return serialize_many(docs)
