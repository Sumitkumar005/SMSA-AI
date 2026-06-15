import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import type { Summary } from "../api/types";
import { PageHeader } from "../components/PageHeader";

export default function Analytics() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [series, setSeries] = useState<any[]>([]);
  const [top, setTop] = useState<any[]>([]);

  useEffect(() => {
    api.summary().then(setSummary);
    api.timeseries(7).then(setSeries);
    api.topNonCompliant(8).then(setTop);
  }, []);

  const pie = summary
    ? [
        { name: "Compliance", value: summary.compliant, color: "#34d399" },
        { name: "Non-Compliance", value: summary.non_compliant, color: "#fb7185" },
      ]
    : [];

  return (
    <div>
      <PageHeader title="Analytics" subtitle="Compliance trends and worst-performing shops" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-4 font-semibold text-white">Daily Compliance vs Non-Compliance</h2>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={series}>
              <defs>
                <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#34d399" stopOpacity={0.5} />
                  <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#fb7185" stopOpacity={0.5} />
                  <stop offset="95%" stopColor="#fb7185" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
              <XAxis dataKey="day" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  background: "#111827",
                  border: "1px solid #ffffff15",
                  borderRadius: 12,
                  color: "#e2e8f0",
                }}
              />
              <Area type="monotone" dataKey="Compliance" stroke="#34d399" fill="url(#g1)" />
              <Area type="monotone" dataKey="Non-Compliance" stroke="#fb7185" fill="url(#g2)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 font-semibold text-white">Current Split</h2>
          {pie.length && (pie[0].value || pie[1].value) ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={pie} dataKey="value" innerRadius={60} outerRadius={95} paddingAngle={3}>
                  {pie.map((p) => (
                    <Cell key={p.name} fill={p.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "#111827",
                    border: "1px solid #ffffff15",
                    borderRadius: 12,
                    color: "#e2e8f0",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="grid h-[280px] place-items-center text-sm text-slate-500">
              No detections yet.
            </div>
          )}
        </div>
      </div>

      <div className="card mt-6 p-5">
        <h2 className="mb-4 font-semibold text-white">Top Non-Compliant Shops</h2>
        {top.length ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={top} layout="vertical" margin={{ left: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" horizontal={false} />
              <XAxis type="number" stroke="#64748b" fontSize={12} allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="shop_name"
                stroke="#64748b"
                fontSize={12}
                width={140}
              />
              <Tooltip
                cursor={{ fill: "#ffffff08" }}
                contentStyle={{
                  background: "#111827",
                  border: "1px solid #ffffff15",
                  borderRadius: 12,
                  color: "#e2e8f0",
                }}
              />
              <Bar dataKey="count" fill="#fb7185" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="grid h-40 place-items-center text-sm text-slate-500">
            No non-compliance events recorded yet.
          </div>
        )}
      </div>
    </div>
  );
}
