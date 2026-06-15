"""Compliance rules engine.

Given a shop, a product and a freshly measured `count`, evaluate the active rule
and return a Compliance / Non-Compliance verdict with a human-readable reason.

Adding a new rule type = add one entry to `_EVALUATORS`.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone

from app.config import settings  # noqa: F401  (kept for future per-shop overrides)
from app.db import detections as detections_col
from app.models.schemas import ComplianceStatus, RuleType


@dataclass
class Verdict:
    status: ComplianceStatus
    reason: str
    threshold: int | None
    rule_id: str | None


def _eval_min_facings(count: int, threshold: int) -> tuple[ComplianceStatus, str]:
    if count >= threshold:
        return ComplianceStatus.COMPLIANCE, f"{count} facings on shelf (>= {threshold} required)."
    return ComplianceStatus.NON_COMPLIANCE, f"Only {count} of {threshold} required facings on shelf."


def _eval_stock_out(count: int, threshold: int) -> tuple[ComplianceStatus, str]:
    if count > 0:
        return ComplianceStatus.COMPLIANCE, f"Product in stock ({count} on shelf)."
    return ComplianceStatus.NON_COMPLIANCE, "Shelf is empty — stock-out detected."


# MAX_DAILY is handled separately because it needs the day's running total.
_EVALUATORS = {
    RuleType.MIN_FACINGS: _eval_min_facings,
    RuleType.STOCK_OUT: _eval_stock_out,
}


async def _daily_total(shop_id: str, product_id: str | None, count: int) -> int:
    """Sum today's detected counts for this shop+product, including the current one."""
    start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    query: dict = {"shop_id": shop_id, "timestamp": {"$gte": start}}
    if product_id:
        query["product_id"] = product_id
    agg = detections_col().aggregate([
        {"$match": query},
        {"$group": {"_id": None, "total": {"$sum": "$count"}}},
    ])
    prior = 0
    async for row in agg:
        prior = row.get("total", 0)
    return prior + count


async def evaluate(rule: dict | None, count: int, shop_id: str, product_id: str | None) -> Verdict:
    """Evaluate the (optional) active rule for a measured count."""
    if not rule or not rule.get("active", True):
        return Verdict(ComplianceStatus.UNKNOWN, "No active rule configured.", None, None)

    rule_id = str(rule.get("_id")) if rule.get("_id") else rule.get("id")
    rtype = RuleType(rule["type"])
    threshold = int(rule.get("threshold", 1))

    if rtype == RuleType.MAX_DAILY:
        total = await _daily_total(shop_id, product_id, count)
        if total <= threshold:
            status = ComplianceStatus.COMPLIANCE
            reason = f"Daily total {total} within limit of {threshold}."
        else:
            status = ComplianceStatus.NON_COMPLIANCE
            reason = f"Daily total {total} exceeds limit of {threshold}."
        return Verdict(status, reason, threshold, rule_id)

    evaluator = _EVALUATORS[rtype]
    status, reason = evaluator(count, threshold)
    return Verdict(status, reason, threshold, rule_id)
