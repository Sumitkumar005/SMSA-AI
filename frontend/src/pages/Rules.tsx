import { useEffect, useMemo, useState } from "react";
import { Save } from "lucide-react";
import { api } from "../api/client";
import type { Product, Rule, RuleType, Shop } from "../api/types";
import { PageHeader } from "../components/PageHeader";

const RULE_TYPES: { value: RuleType; label: string; help: string }[] = [
  { value: "MIN_FACINGS", label: "Min facings", help: "≥ threshold units must be on the shelf" },
  { value: "MAX_DAILY", label: "Max daily", help: "daily total must stay ≤ threshold" },
  { value: "STOCK_OUT", label: "Stock-out", help: "at least one unit must be present" },
];

export default function Rules() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shopId, setShopId] = useState("");
  const [rules, setRules] = useState<Rule[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.listShops(), api.listProducts()]).then(([s, p]) => {
      setShops(s);
      setProducts(p);
      if (s[0]) setShopId(s[0].id);
    });
  }, []);

  useEffect(() => {
    if (shopId) api.listRules({ shop_id: shopId }).then(setRules);
  }, [shopId]);

  const productName = useMemo(() => {
    const m: Record<string, string> = {};
    products.forEach((p) => (m[p.id] = p.name));
    return m;
  }, [products]);

  const patch = (id: string, body: Partial<Rule>) =>
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...body } : r)));

  const save = async (rule: Rule) => {
    setSavingId(rule.id);
    try {
      await api.updateRule(rule.id, {
        type: rule.type,
        threshold: rule.threshold,
        active: rule.active,
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Compliance Rules"
        subtitle="Tune the thresholds that decide Compliance vs Non-Compliance, per shop and product."
      />

      <div className="mb-4 max-w-sm">
        <label className="label">Shop</label>
        <select className="input" value={shopId} onChange={(e) => setShopId(e.target.value)}>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} · {s.name}
            </option>
          ))}
        </select>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/5 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Product</th>
              <th className="px-5 py-3">Rule type</th>
              <th className="px-5 py-3">Threshold</th>
              <th className="px-5 py-3">Active</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {rules.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                  No rules for this shop.
                </td>
              </tr>
            ) : (
              rules.map((r) => (
                <tr key={r.id} className="border-b border-white/5 last:border-0">
                  <td className="px-5 py-3 text-slate-200">{productName[r.product_id] ?? r.product_id}</td>
                  <td className="px-5 py-3">
                    <select
                      className="input max-w-[160px]"
                      value={r.type}
                      onChange={(e) => patch(r.id, { type: e.target.value as RuleType })}
                    >
                      {RULE_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-5 py-3">
                    <input
                      type="number"
                      min={0}
                      className="input max-w-[100px]"
                      value={r.threshold}
                      disabled={r.type === "STOCK_OUT"}
                      onChange={(e) => patch(r.id, { threshold: Number(e.target.value) })}
                    />
                  </td>
                  <td className="px-5 py-3">
                    <button
                      onClick={() => patch(r.id, { active: !r.active })}
                      className={`relative h-6 w-11 rounded-full transition ${
                        r.active ? "bg-brand-600" : "bg-slate-600"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
                          r.active ? "left-[22px]" : "left-0.5"
                        }`}
                      />
                    </button>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button className="btn-primary" onClick={() => save(r)} disabled={savingId === r.id}>
                      <Save size={15} /> {savingId === r.id ? "Saving…" : "Save"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Tip: raise “Min facings” above the count your last detection found, re-run the shop in Live
        Monitor, and watch the status flip to <span className="text-rose-300">Non-Compliance</span>.
      </p>
    </div>
  );
}
