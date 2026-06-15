import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { api } from "../api/client";
import type { Shop, Status } from "../api/types";
import { StatusBadge } from "../components/StatusBadge";
import { PageHeader } from "../components/PageHeader";
import { useLive } from "../state/LiveContext";

const FILTERS: (Status | "All")[] = ["All", "Compliance", "Non-Compliance", "Unknown"];

export default function Shops() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Status | "All">("All");
  const [loading, setLoading] = useState(true);
  const { lastByShop } = useLive();

  useEffect(() => {
    api.listShops().then((s) => {
      setShops(s);
      setLoading(false);
    });
  }, []);

  const rows = useMemo(() => {
    return shops
      .map((s) => {
        const live = lastByShop[s.id];
        return live ? { ...s, status: live.status, count: live.count } : s;
      })
      .filter((s) => (filter === "All" ? true : s.status === filter))
      .filter((s) =>
        q
          ? `${s.name} ${s.code} ${s.city}`.toLowerCase().includes(q.toLowerCase())
          : true
      );
  }, [shops, q, filter, lastByShop]);

  return (
    <div>
      <PageHeader title="Shops" subtitle={`${shops.length} shops monitored`} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 text-slate-500" size={16} />
          <input
            className="input pl-9"
            placeholder="Search by name, code or city…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="flex gap-1 rounded-xl border border-white/10 bg-ink-900/40 p-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filter === f ? "bg-brand-600 text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/5 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Code</th>
              <th className="px-5 py-3">Shop</th>
              <th className="px-5 py-3">City</th>
              <th className="px-5 py-3">Last Count</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                  No shops match.
                </td>
              </tr>
            ) : (
              rows.slice(0, 300).map((s) => (
                <tr key={s.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]">
                  <td className="px-5 py-3 font-mono text-xs text-slate-400">{s.code}</td>
                  <td className="px-5 py-3">
                    <Link to={`/shops/${s.id}`} className="font-medium text-slate-100 hover:text-brand-500">
                      {s.name}
                    </Link>
                  </td>
                  <td className="px-5 py-3 text-slate-400">{s.city}</td>
                  <td className="px-5 py-3 text-slate-300">{s.count ?? "—"}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={s.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
