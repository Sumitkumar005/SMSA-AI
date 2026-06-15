"""Shared helpers for serialising MongoDB documents to JSON-friendly dicts."""
from typing import Any


def serialize(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    """Convert a Mongo document's ObjectId `_id` into a string `id` field."""
    if doc is None:
        return None
    out = dict(doc)
    if "_id" in out:
        out["id"] = str(out.pop("_id"))
    return out


def serialize_many(docs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [serialize(d) for d in docs]
