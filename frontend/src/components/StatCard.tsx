import type { ReactNode } from "react";

export function StatCard({
  label,
  value,
  icon,
  accent = "text-brand-500",
  sub,
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  accent?: string;
  sub?: string;
}) {
  return (
    <div className="card flex items-center gap-4 p-5">
      <div className={`grid h-12 w-12 place-items-center rounded-xl bg-white/5 ${accent}`}>
        {icon}
      </div>
      <div>
        <div className="text-2xl font-bold text-white">{value}</div>
        <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>
        {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
      </div>
    </div>
  );
}
