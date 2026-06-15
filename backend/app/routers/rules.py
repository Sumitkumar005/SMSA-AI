"""Compliance rule CRUD (per shop + product)."""
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, HTTPException

from app.db import rules as rules_col
from app.models.common import serialize, serialize_many
from app.models.schemas import RuleCreate, RuleUpdate

router = APIRouter(prefix="/api/rules", tags=["rules"])


def _oid(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid id")


@router.get("")
async def list_rules(shop_id: str | None = None, product_id: str | None = None):
    query: dict = {}
    if shop_id:
        query["shop_id"] = shop_id
    if product_id:
        query["product_id"] = product_id
    return serialize_many(await rules_col().find(query).to_list(length=1000))


@router.post("", status_code=201)
async def create_rule(body: RuleCreate):
    doc = body.model_dump()
    doc["type"] = doc["type"].value if hasattr(doc["type"], "value") else doc["type"]
    res = await rules_col().insert_one(doc)
    return serialize(await rules_col().find_one({"_id": res.inserted_id}))


@router.patch("/{rule_id}")
async def update_rule(rule_id: str, body: RuleUpdate):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if "type" in updates and hasattr(updates["type"], "value"):
        updates["type"] = updates["type"].value
    if updates:
        await rules_col().update_one({"_id": _oid(rule_id)}, {"$set": updates})
    doc = await rules_col().find_one({"_id": _oid(rule_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Rule not found")
    return serialize(doc)


@router.delete("/{rule_id}", status_code=204)
async def delete_rule(rule_id: str):
    await rules_col().delete_one({"_id": _oid(rule_id)})
