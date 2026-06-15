import type { Alert, Detection, Product, Rule, Shop, Summary } from "./types";

// Dev server proxies /api and /media to the FastAPI backend (see vite.config.ts).
const BASE = "";

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText} — ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  // Shops
  listShops: (params?: { q?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.status) qs.set("status", params.status);
    return http<Shop[]>(`/api/shops?${qs.toString()}`);
  },
  getShop: (id: string) => http<Shop>(`/api/shops/${id}`),

  // Products
  listProducts: () => http<Product[]>(`/api/products`),

  // Rules
  listRules: (params?: { shop_id?: string }) => {
    const qs = new URLSearchParams();
    if (params?.shop_id) qs.set("shop_id", params.shop_id);
    return http<Rule[]>(`/api/rules?${qs.toString()}`);
  },
  updateRule: (id: string, body: Partial<Pick<Rule, "type" | "threshold" | "active">>) =>
    http<Rule>(`/api/rules/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  createRule: (body: Omit<Rule, "id">) =>
    http<Rule>(`/api/rules`, { method: "POST", body: JSON.stringify(body) }),

  // Detections + alerts
  listDetections: (params?: { shop_id?: string; status?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.shop_id) qs.set("shop_id", params.shop_id);
    if (params?.status) qs.set("status", params.status);
    if (params?.limit) qs.set("limit", String(params.limit));
    return http<Detection[]>(`/api/detections?${qs.toString()}`);
  },
  listAlerts: (params?: { shop_id?: string }) => {
    const qs = new URLSearchParams();
    if (params?.shop_id) qs.set("shop_id", params.shop_id);
    return http<Alert[]>(`/api/alerts?${qs.toString()}`);
  },

  // Analytics
  summary: () => http<Summary>(`/api/analytics/summary`),
  timeseries: (days = 7) =>
    http<{ day: string; Compliance: number; "Non-Compliance": number }[]>(
      `/api/analytics/timeseries?days=${days}`
    ),
  topNonCompliant: (limit = 8) =>
    http<{ shop_id: string; shop_name: string; count: number }[]>(
      `/api/analytics/top-noncompliant?limit=${limit}`
    ),

  // Ingest (multipart — no JSON content-type)
  ingestImage: (form: FormData) =>
    fetch(`/api/ingest/image`, { method: "POST", body: form }).then(async (r) => {
      if (!r.ok) throw new Error(await r.text());
      return r.json() as Promise<Detection>;
    }),
  ingestVideo: (form: FormData) =>
    fetch(`/api/ingest/video`, { method: "POST", body: form }).then(async (r) => {
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    }),
};
