"""MongoDB connection (Motor async driver) and collection helpers."""
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.config import settings

_client: AsyncIOMotorClient | None = None


def get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(settings.mongo_uri, uuidRepresentation="standard")
    return _client


def get_db() -> AsyncIOMotorDatabase:
    return get_client()[settings.mongo_db]


# Convenience collection accessors
def shops():
    return get_db()["shops"]


def products():
    return get_db()["products"]


def rules():
    return get_db()["rules"]


def detections():
    return get_db()["detections"]


def alerts():
    return get_db()["alerts"]


async def ensure_indexes() -> None:
    await shops().create_index("code", unique=True)
    await products().create_index("sku", unique=True)
    await rules().create_index([("shop_id", 1), ("product_id", 1)])
    await detections().create_index([("shop_id", 1), ("timestamp", -1)])
    await detections().create_index("timestamp")
    await alerts().create_index([("shop_id", 1), ("timestamp", -1)])


async def close_client() -> None:
    global _client
    if _client is not None:
        _client.close()
        _client = None
