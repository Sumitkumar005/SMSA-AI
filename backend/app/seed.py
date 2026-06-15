"""Seed demo data: 200 shops, a couple of products, and sample compliance rules.

Idempotent — only seeds when the collections are empty.
"""
import random

from app.db import products, rules, shops
from app.models.schemas import RuleType

_CITIES = [
    ("New York", "East"), ("Los Angeles", "West"), ("Chicago", "Midwest"),
    ("Houston", "South"), ("Phoenix", "West"), ("Philadelphia", "East"),
    ("San Antonio", "South"), ("San Diego", "West"), ("Dallas", "South"),
    ("Seattle", "West"),
]


async def seed_if_empty() -> None:
    if await shops().count_documents({}) > 0:
        return

    # Products
    product_docs = [
        {"sku": "COKE-330", "name": "Coca-Cola 330ml", "detect_classes": ["bottle"]},
        {"sku": "COKE-1L", "name": "Coca-Cola 1L", "detect_classes": ["bottle"]},
    ]
    prod_res = await products().insert_many(product_docs)
    coke_id = str(prod_res.inserted_ids[0])

    # 200 shops
    shop_docs = []
    for i in range(1, 201):
        city, region = random.choice(_CITIES)
        shop_docs.append({
            "code": f"SHOP-{i:03d}",
            "name": f"{city} Store #{i}",
            "city": city,
            "region": region,
            "rtsp_url": None,
        })
    shop_res = await shops().insert_many(shop_docs)

    # A MIN_FACINGS rule for Coke on every shop (threshold 5 by default).
    rule_docs = [
        {
            "shop_id": str(sid),
            "product_id": coke_id,
            "type": RuleType.MIN_FACINGS.value,
            "threshold": 5,
            "active": True,
        }
        for sid in shop_res.inserted_ids
    ]
    await rules().insert_many(rule_docs)
