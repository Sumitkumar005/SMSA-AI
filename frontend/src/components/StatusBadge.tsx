import type { Status } from "../api/types";

const styles: Record<Status, string> = {
  Compliance: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  "Non-Compliance": "bg-rose-500/15 text-rose-300 border-rose-500/30",
  Unknown: "bg-slate-500/15 text-slate-400 border-slate-500/30",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
