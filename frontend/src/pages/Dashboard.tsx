import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Store, ShieldCheck, ShieldAlert, Bell, Activity } from "lucide-react";
import { api } from "../api/client";
import type { Detection, Shop, Summary } from "../api/types";
import { StatCard } from "../components/StatCard";
import { StatusBadge } from "../components/StatusBadge";
import { PageHeader } from "../components/PageHeader";
import { useLive } from "../state/LiveContext";

export default function Dashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const { feed, lastByShop } = useLive();

  const load = async () => {
    const [s, sh] = await Promise.all([api.summary(), api.listShops()]);
    setSummary(s);
    setShops(sh);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  // Live-patch shop statuses as detections arrive.
  const shopsLive = useMemo(() => {
    return shops.map((s) => {
      const live = lastByShop[s.id];
      return live ? { ...s, status: live.status, count: live.count } : s;
    });
  }, [shops, lastByShop]);

  return (
    <div>
      <PageHeader
        title="Compliance Overview"
        subtitle="Real-time shelf monitoring across all shops"
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total Shops" value={summary?.total_shops ?? "—"} icon={<Store size={22} />} />
        <StatCard
          label="Compliance"
          value={summary?.compliant ?? "—"}
          icon={<ShieldCheck size={22} />}
          accent="text-emerald-400"
        />
        <StatCard
          label="Non-Compliance"
          value={summary?.non_compliant ?? "—"}
          icon={<ShieldAlert size={22} />}
          accent="text-rose-400"
        />
        <StatCard
          label="Compliance Rate"
          value={summary ? `${summary.compliance_rate}%` : "—"}
          icon={<Activity size={22} />}
          accent="text-brand-500"
        />
        <StatCard
          label="Open Alerts"
          value={summary?.open_alerts ?? "—"}
          icon={<Bell size={22} />}
          accent="text-amber-400"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Shop status grid */}
        <div className="card p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-white">Shop Status Grid</h2>
            <Link to="/shops" className="text-sm text-brand-500 hover:underline">
              View all
            </Link>
          </div>
          {loading ? (
            <div className="py-12 text-center text-slate-500">Loading shops…</div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {shopsLive.slice(0, 200).map((s) => (
                <Link
                  key={s.id}
                  to={`/shops/${s.id}`}
                  title={`${s.name} · ${s.status}${s.count != null ? ` · ${s.count}` : ""}`}
                  className={`h-5 w-5 rounded-md transition hover:scale-125 ${
                    s.status === "Compliance"
                      ? "bg-emerald-500/70"
                      : s.status === "Non-Compliance"
                      ? "bg-rose-500/70"
                      : "bg-slate-600/40"
                  }`}
                />
              ))}
            </div>
          )}
          <div className="mt-4 flex gap-4 text-xs text-slate-400">
            <Legend className="bg-emerald-500/70" label="Compliance" />
            <Legend className="bg-rose-500/70" label="Non-Compliance" />
            <Legend className="bg-slate-600/40" label="Not monitored yet" />
          </div>
        </div>

        {/* Live feed */}
        <div className="card flex flex-col p-5">
          <h2 className="mb-4 font-semibold text-white">Live Detection Feed</h2>
          {feed.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-12 text-center text-sm text-slate-500">
              Run a detection in <Link to="/live" className="mx-1 text-brand-500 hover:underline">Live Monitor</Link> to see events here.
            </div>
          ) : (
            <ul className="flex flex-col gap-2 overflow-auto" style={{ maxHeight: 360 }}>
              {feed.map((d) => (
                <FeedRow key={d.id} d={d} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-3 w-3 rounded ${className}`} /> {label}
    </span>
  );
}

function FeedRow({ d }: { d: Detection }) {
  return (
    <li className="flex items-center justify-between rounded-xl border border-white/5 bg-ink-900/40 px-3 py-2">
      <div className="min-w-0">
        <div className="truncate text-sm text-slate-200">{d.reason || "Detection"}</div>
        <div className="text-xs text-slate-500">
          count {d.count} · {new Date(d.timestamp).toLocaleTimeString()}
        </div>
      </div>
      <StatusBadge status={d.status} />
    </li>
  );
}
