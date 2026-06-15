"""Shop CRUD + per-shop compliance summary."""
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, HTTPException, Query

from app.db import detections as detections_col
from app.db import shops as shops_col
from app.models.common import serialize, serialize_many
from app.models.schemas import ShopCreate, ShopUpdate

router = APIRouter(prefix="/api/shops", tags=["shops"])


def _oid(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid id")


async def _latest_status(shop_id: str) -> dict:
    doc = await detections_col().find_one({"shop_id": shop_id}, sort=[("timestamp", -1)])
    if not doc:
        return {"status": "Unknown", "count": None, "last_seen": None}
    return {"status": doc["status"], "count": doc["count"], "last_seen": doc["timestamp"]}


@router.get("")
async def list_shops(
    q: str | None = None,
    status: str | None = Query(default=None, description="Filter by latest status"),
    limit: int = 500,
):
    query: dict = {}
    if q:
        query["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"code": {"$regex": q, "$options": "i"}},
            {"city": {"$regex": q, "$options": "i"}},
        ]
    docs = await shops_col().find(query).sort("code", 1).to_list(length=limit)
    out = serialize_many(docs)
    for s in out:
        s.update(await _latest_status(s["id"]))
    if status:
        out = [s for s in out if s["status"] == status]
    return out


@router.post("", status_code=201)
async def create_shop(body: ShopCreate):
    if await shops_col().find_one({"code": body.code}):
        raise HTTPException(status_code=409, detail="Shop code already exists")
    res = await shops_col().insert_one(body.model_dump())
    return serialize(await shops_col().find_one({"_id": res.inserted_id}))


@router.get("/{shop_id}")
async def get_shop(shop_id: str):
    doc = await shops_col().find_one({"_id": _oid(shop_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Shop not found")
    out = serialize(doc)
    out.update(await _latest_status(shop_id))
    return out


@router.patch("/{shop_id}")
async def update_shop(shop_id: str, body: ShopUpdate):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if updates:
        await shops_col().update_one({"_id": _oid(shop_id)}, {"$set": updates})
    doc = await shops_col().find_one({"_id": _oid(shop_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Shop not found")
    return serialize(doc)


@router.delete("/{shop_id}", status_code=204)
async def delete_shop(shop_id: str):
    await shops_col().delete_one({"_id": _oid(shop_id)})
