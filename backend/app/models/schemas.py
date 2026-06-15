"""Pydantic v2 schemas for the API surface.

Mongo stores an ObjectId `_id`; on the way out we expose it as a string `id`
(see app.models.common.serialize).
"""
from datetime import datetime
from enum import Enum

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Shops
# ---------------------------------------------------------------------------
class ShopBase(BaseModel):
    code: str = Field(..., examples=["SHOP-001"])
    name: str
    city: str = ""
    region: str = ""
    rtsp_url: str | None = None


class ShopCreate(ShopBase):
    pass


class ShopUpdate(BaseModel):
    name: str | None = None
    city: str | None = None
    region: str | None = None
    rtsp_url: str | None = None


# ---------------------------------------------------------------------------
# Products (the SKUs we monitor on the shelf)
# ---------------------------------------------------------------------------
class ProductBase(BaseModel):
    sku: str = Field(..., examples=["COKE-330"])
    name: str = Field(..., examples=["Coca-Cola 330ml"])
    # COCO/custom class names this product maps to in the detector
    detect_classes: list[str] = Field(default_factory=lambda: ["bottle"])


class ProductCreate(ProductBase):
    pass


# ---------------------------------------------------------------------------
# Compliance rules
# ---------------------------------------------------------------------------
class RuleType(str, Enum):
    MIN_FACINGS = "MIN_FACINGS"   # at least `threshold` units must be visible
    MAX_DAILY = "MAX_DAILY"       # cumulative daily count must stay <= `threshold`
    STOCK_OUT = "STOCK_OUT"       # at least one unit must be present (threshold ignored)


class RuleBase(BaseModel):
    shop_id: str
    product_id: str
    type: RuleType = RuleType.MIN_FACINGS
    threshold: int = 1
    active: bool = True


class RuleCreate(RuleBase):
    pass


class RuleUpdate(BaseModel):
    type: RuleType | None = None
    threshold: int | None = None
    active: bool | None = None


# ---------------------------------------------------------------------------
# Detections (one evaluated frame)
# ---------------------------------------------------------------------------
class ComplianceStatus(str, Enum):
    COMPLIANCE = "Compliance"
    NON_COMPLIANCE = "Non-Compliance"
    UNKNOWN = "Unknown"  # no active rule configured for the shop/product


class Box(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float
    cls: str
    conf: float


class Detection(BaseModel):
    id: str | None = None
    shop_id: str
    product_id: str | None = None
    count: int = 0
    status: ComplianceStatus = ComplianceStatus.UNKNOWN
    reason: str = ""
    rule_id: str | None = None
    threshold: int | None = None
    frame_url: str | None = None
    boxes: list[Box] = Field(default_factory=list)
    source: str = "upload"  # upload | webcam | rtsp
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class Alert(BaseModel):
    id: str | None = None
    shop_id: str
    product_id: str | None = None
    detection_id: str | None = None
    reason: str = ""
    count: int = 0
    threshold: int | None = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)
