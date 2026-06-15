import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, MapPin } from "lucide-react";
import { api } from "../api/client";
import type { Detection, Rule, Shop } from "../api/types";
import { StatusBadge } from "../components/StatusBadge";
import { PageHeader } from "../components/PageHeader";
import { useLive } from "../state/LiveContext";

export default function ShopDetail() {
  const { id = "" } = useParams();
  const [shop, setShop] = useState<Shop | null>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const { subscribe } = useLive();

  const load = async () => {
    const [s, d, r] = await Promise.all([
      api.getShop(id),
      api.listDetections({ shop_id: id, limit: 30 }),
      api.listRules({ shop_id: id }),
    ]);
    setShop(s);
    setDetections(d);
    setRules(r);
  };

  useEffect(() => {
    load();
  }, [id]);

  // Prepend live detections for this shop.
  useEffect(() => {
    return subscribe((d) => {
      if (d.shop_id === id) setDetections((prev) => [d, ...prev].slice(0, 30));
    });
  }, [id, subscribe]);

  const latest = detections[0];

  return (
    <div>
      <Link to="/shops" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-400 hover:text-slate-200">
        <ArrowLeft size={16} /> Back to shops
      </Link>

      <PageHeader
        title={shop?.name ?? "Shop"}
        subtitle={shop ? `${shop.code}` : ""}
        actions={shop && <StatusBadge status={shop.status} />}
      />

      {shop && (
        <div className="mb-6 flex items-center gap-2 text-sm text-slate-400">
          <MapPin size={15} /> {shop.city || "—"} · {shop.region || "—"}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Latest annotated frame */}
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-4 font-semibold text-white">Latest Annotated Frame</h2>
          {latest?.frame_url ? (
            <div>
              <img
                src={latest.frame_url}
                alt="Latest detection"
                className="w-full rounded-xl border border-white/10"
              />
              <p className="mt-3 text-sm text-slate-400">{latest.reason}</p>
            </div>
          ) : (
            <div className="grid h-64 place-items-center text-sm text-slate-500">
              No detections yet for this shop. Run one in{" "}
              <Link to="/live" className="mx-1 text-brand-500 hover:underline">
                Live Monitor
              </Link>
              .
            </div>
          )}
        </div>

        {/* Rules */}
        <div className="card p-5">
          <h2 className="mb-4 font-semibold text-white">Compliance Rules</h2>
          {rules.length === 0 ? (
            <p className="text-sm text-slate-500">No rules configured.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {rules.map((r) => (
                <li key={r.id} className="rounded-xl border border-white/5 bg-ink-900/40 p-3 text-sm">
                  <div className="font-medium text-slate-200">{r.type}</div>
                  <div className="text-xs text-slate-500">
                    threshold {r.threshold} · {r.active ? "active" : "inactive"}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* History */}
      <div className="card mt-6 overflow-hidden">
        <h2 className="border-b border-white/5 px-5 py-4 font-semibold text-white">Detection History</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Time</th>
              <th className="px-5 py-3">Count</th>
              <th className="px-5 py-3">Reason</th>
              <th className="px-5 py-3">Source</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {detections.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                  No history yet.
                </td>
              </tr>
            ) : (
              detections.map((d) => (
                <tr key={d.id} className="border-t border-white/5 hover:bg-white/[0.02]">
                  <td className="px-5 py-3 text-slate-400">
                    {new Date(d.timestamp).toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-slate-200">{d.count}</td>
                  <td className="px-5 py-3 text-slate-400">{d.reason}</td>
                  <td className="px-5 py-3 text-xs uppercase text-slate-500">{d.source}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={d.status} />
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
