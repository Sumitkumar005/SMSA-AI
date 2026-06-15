"""Aggregated analytics for the dashboard."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter

from app.db import alerts as alerts_col
from app.db import detections as detections_col
from app.db import shops as shops_col

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/summary")
async def summary():
    """Top-line KPIs: total shops, monitored shops, compliance/non-compliance counts."""
    total_shops = await shops_col().count_documents({})

    # Latest detection per shop -> count by status.
    pipeline = [
        {"$sort": {"timestamp": -1}},
        {"$group": {"_id": "$shop_id", "status": {"$first": "$status"}}},
        {"$group": {"_id": "$status", "n": {"$sum": 1}}},
    ]
    by_status = {row["_id"]: row["n"] async for row in detections_col().aggregate(pipeline)}
    monitored = sum(by_status.values())
    compliant = by_status.get("Compliance", 0)
    non_compliant = by_status.get("Non-Compliance", 0)
    rate = round(100 * compliant / monitored, 1) if monitored else 0.0

    open_alerts = await alerts_col().count_documents({})

    return {
        "total_shops": total_shops,
        "monitored_shops": monitored,
        "compliant": compliant,
        "non_compliant": non_compliant,
        "compliance_rate": rate,
        "open_alerts": open_alerts,
    }


@router.get("/timeseries")
async def timeseries(days: int = 7):
    """Daily compliance vs non-compliance counts for the last `days` days."""
    start = datetime.now(timezone.utc) - timedelta(days=days)
    pipeline = [
        {"$match": {"timestamp": {"$gte": start}}},
        {"$group": {
            "_id": {
                "day": {"$dateToString": {"format": "%Y-%m-%d", "date": "$timestamp"}},
                "status": "$status",
            },
            "n": {"$sum": 1},
        }},
    ]
    buckets: dict[str, dict] = {}
    async for row in detections_col().aggregate(pipeline):
        day = row["_id"]["day"]
        status = row["_id"]["status"]
        b = buckets.setdefault(day, {"day": day, "Compliance": 0, "Non-Compliance": 0})
        b[status] = row["n"]
    return sorted(buckets.values(), key=lambda b: b["day"])


@router.get("/top-noncompliant")
async def top_noncompliant(limit: int = 10):
    """Shops with the most non-compliance detections."""
    pipeline = [
        {"$match": {"status": "Non-Compliance"}},
        {"$group": {"_id": "$shop_id", "n": {"$sum": 1}}},
        {"$sort": {"n": -1}},
        {"$limit": limit},
    ]
    rows = [row async for row in detections_col().aggregate(pipeline)]
    out = []
    from bson import ObjectId  # local import keeps module import light
    for r in rows:
        shop = None
        try:
            shop = await shops_col().find_one({"_id": ObjectId(r["_id"])})
        except Exception:
            pass
        out.append({
            "shop_id": r["_id"],
            "shop_name": shop["name"] if shop else r["_id"],
            "count": r["n"],
        })
    return out
