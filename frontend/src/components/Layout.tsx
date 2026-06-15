import { NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard,
  Store,
  Video,
  SlidersHorizontal,
  BarChart3,
  ScanEye,
} from "lucide-react";

const nav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/shops", label: "Shops", icon: Store },
  { to: "/live", label: "Live Monitor", icon: Video },
  { to: "/rules", label: "Compliance Rules", icon: SlidersHorizontal },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
];

export function Layout({ connected }: { connected: boolean }) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-ink-800/60 px-4 py-6 md:flex">
        <div className="mb-8 flex items-center gap-2 px-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white">
            <ScanEye size={20} />
          </div>
          <div>
            <div className="text-sm font-bold text-white">SMAA-AI</div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500">
              Shelf Compliance
            </div>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-brand-600/20 text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/5 px-3 py-2 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-400" : "bg-rose-400"}`}
          />
          <span className="text-slate-400">
            {connected ? "Live stream connected" : "Reconnecting…"}
          </span>
        </div>
      </aside>

      <main className="flex-1 px-5 py-6 md:px-8">
        <Outlet />
      </main>
    </div>
  );
}
