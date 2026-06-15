import { createContext, useContext, useState, type ReactNode } from "react";
import type { Detection } from "../api/types";
import { useWebSocket, type WsEvent } from "../hooks/useWebSocket";

interface LiveState {
  connected: boolean;
  feed: Detection[]; // most recent first
  lastByShop: Record<string, Detection>;
  subscribe: (fn: (d: Detection) => void) => () => void;
}

const Ctx = createContext<LiveState | null>(null);

export function LiveProvider({ children }: { children: ReactNode }) {
  const [feed, setFeed] = useState<Detection[]>([]);
  const [lastByShop, setLastByShop] = useState<Record<string, Detection>>({});
  const subs = useState<Set<(d: Detection) => void>>(() => new Set())[0];

  const onEvent = (e: WsEvent) => {
    if (e.type !== "detection") return;
    const d = e.data as Detection;
    setFeed((prev) => [d, ...prev].slice(0, 50));
    setLastByShop((prev) => ({ ...prev, [d.shop_id]: d }));
    subs.forEach((fn) => fn(d));
  };

  const { connected } = useWebSocket(onEvent);

  const subscribe = (fn: (d: Detection) => void) => {
    subs.add(fn);
    return () => subs.delete(fn);
  };

  return (
    <Ctx.Provider value={{ connected, feed, lastByShop, subscribe }}>{children}</Ctx.Provider>
  );
}

export function useLive() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLive must be used within LiveProvider");
  return ctx;
}
