export type Status = "Compliance" | "Non-Compliance" | "Unknown";

export interface Shop {
  id: string;
  code: string;
  name: string;
  city: string;
  region: string;
  rtsp_url?: string | null;
  status: Status;
  count: number | null;
  last_seen: string | null;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  detect_classes: string[];
}

export type RuleType = "MIN_FACINGS" | "MAX_DAILY" | "STOCK_OUT";

export interface Rule {
  id: string;
  shop_id: string;
  product_id: string;
  type: RuleType;
  threshold: number;
  active: boolean;
}

export interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cls: string;
  conf: number;
}

export interface Detection {
  id: string;
  shop_id: string;
  product_id?: string | null;
  count: number;
  status: Status;
  reason: string;
  rule_id?: string | null;
  threshold?: number | null;
  frame_url?: string | null;
  boxes: Box[];
  source: string;
  timestamp: string;
}

export interface Alert {
  id: string;
  shop_id: string;
  reason: string;
  count: number;
  threshold?: number | null;
  timestamp: string;
}

export interface Summary {
  total_shops: number;
  monitored_shops: number;
  compliant: number;
  non_compliant: number;
  compliance_rate: number;
  open_alerts: number;
}
