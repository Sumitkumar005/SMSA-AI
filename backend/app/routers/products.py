"""Product (SKU) CRUD."""
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, HTTPException

from app.db import products as products_col
from app.models.common import serialize, serialize_many
from app.models.schemas import ProductCreate

router = APIRouter(prefix="/api/products", tags=["products"])


def _oid(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid id")


@router.get("")
async def list_products():
    return serialize_many(await products_col().find().sort("name", 1).to_list(length=200))


@router.post("", status_code=201)
async def create_product(body: ProductCreate):
    if await products_col().find_one({"sku": body.sku}):
        raise HTTPException(status_code=409, detail="SKU already exists")
    res = await products_col().insert_one(body.model_dump())
    return serialize(await products_col().find_one({"_id": res.inserted_id}))


@router.delete("/{product_id}", status_code=204)
async def delete_product(product_id: str):
    await products_col().delete_one({"_id": _oid(product_id)})
