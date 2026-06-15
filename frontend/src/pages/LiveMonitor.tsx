import { useEffect, useRef, useState } from "react";
import { Camera, Upload, Film, Loader2, Play, Square } from "lucide-react";
import { api } from "../api/client";
import type { Detection, Product, Shop } from "../api/types";
import { StatusBadge } from "../components/StatusBadge";
import { PageHeader } from "../components/PageHeader";
import { useLive } from "../state/LiveContext";

type Mode = "image" | "video" | "webcam";

export default function LiveMonitor() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shopId, setShopId] = useState("");
  const [productId, setProductId] = useState("");
  const [mode, setMode] = useState<Mode>("image");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Detection | null>(null);
  const { subscribe } = useLive();

  useEffect(() => {
    Promise.all([api.listShops(), api.listProducts()]).then(([s, p]) => {
      setShops(s);
      setProducts(p);
      if (s[0]) setShopId(s[0].id);
      if (p[0]) setProductId(p[0].id);
    });
  }, []);

  // Stream video results for the selected shop into the result panel.
  useEffect(() => {
    return subscribe((d) => {
      if (d.shop_id === shopId) setResult(d);
    });
  }, [shopId, subscribe]);

  const baseForm = () => {
    const fd = new FormData();
    fd.append("shop_id", shopId);
    if (productId) fd.append("product_id", productId);
    return fd;
  };

  const onImage = async (file: File) => {
    setError("");
    setBusy(true);
    try {
      const fd = baseForm();
      fd.append("source", "upload");
      fd.append("file", file);
      setResult(await api.ingestImage(fd));
    } catch (e: any) {
      setError(String(e.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const onVideo = async (file: File) => {
    setError("");
    setBusy(true);
    try {
      const fd = baseForm();
      fd.append("file", file);
      await api.ingestVideo(fd);
      // Results now stream over WebSocket into `result`.
    } catch (e: any) {
      setError(String(e.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Live Monitor"
        subtitle="Upload a shelf photo / video or use your webcam — YOLOv8 counts the product and the rules engine decides compliance."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Controls */}
        <div className="card flex flex-col gap-4 p-5 lg:col-span-2">
          <div>
            <label className="label">Shop</label>
            <select className="input" value={shopId} onChange={(e) => setShopId(e.target.value)}>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Product</label>
            <select className="input" value={productId} onChange={(e) => setProductId(e.target.value)}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-1 rounded-xl border border-white/10 bg-ink-900/40 p-1">
            {(
              [
                ["image", "Image", Upload],
                ["video", "Video", Film],
                ["webcam", "Webcam", Camera],
              ] as [Mode, string, any][]
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  mode === m ? "bg-brand-600 text-white" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>

          {mode === "image" && (
            <FilePicker
              accept="image/*"
              hint="Drop a shelf photo or click to choose"
              disabled={busy || !shopId}
              onPick={onImage}
            />
          )}
          {mode === "video" && (
            <FilePicker
              accept="video/*"
              hint="Drop a shelf video — frames stream as they're processed"
              disabled={busy || !shopId}
              onPick={onVideo}
            />
          )}
          {mode === "webcam" && (
            <Webcam disabled={!shopId} onShot={onImage} busy={busy} />
          )}

          {busy && (
            <div className="flex items-center gap-2 text-sm text-brand-400">
              <Loader2 className="animate-spin" size={16} /> Processing…
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
              {error}
            </div>
          )}
        </div>

        {/* Result panel */}
        <div className="card p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-white">Detection Result</h2>
            {result && <StatusBadge status={result.status} />}
          </div>
          {result ? (
            <div>
              <img
                src={result.frame_url ?? ""}
                alt="Annotated"
                className="w-full rounded-xl border border-white/10"
              />
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <Metric label="Detected Count" value={result.count} />
                <Metric label="Threshold" value={result.threshold ?? "—"} />
                <Metric label="Source" value={result.source} />
              </div>
              <p className="mt-3 text-sm text-slate-400">{result.reason}</p>
            </div>
          ) : (
            <div className="grid h-80 place-items-center text-sm text-slate-500">
              Results will appear here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/5 bg-ink-900/40 py-3">
      <div className="text-xl font-bold text-white">{value}</div>
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
    </div>
  );
}

function FilePicker({
  accept,
  hint,
  disabled,
  onPick,
}: {
  accept: string;
  hint: string;
  disabled?: boolean;
  onPick: (f: File) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <label
      className={`grid cursor-pointer place-items-center rounded-xl border-2 border-dashed border-white/15 px-4 py-10 text-center text-sm transition hover:border-brand-500 hover:bg-white/[0.02] ${
        disabled ? "pointer-events-none opacity-50" : ""
      }`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const f = e.dataTransfer.files?.[0];
        if (f) onPick(f);
      }}
    >
      <Upload className="mb-2 text-slate-500" size={22} />
      <span className="text-slate-400">{hint}</span>
      <input
        ref={ref}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}

function Webcam({
  disabled,
  busy,
  onShot,
}: {
  disabled?: boolean;
  busy?: boolean;
  onShot: (f: File) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [streaming, setStreaming] = useState(false);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStreaming(true);
    } catch {
      alert("Could not access webcam.");
    }
  };

  const stop = () => {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setStreaming(false);
  };

  useEffect(() => () => stop(), []);

  const capture = () => {
    const v = videoRef.current;
    if (!v) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) onShot(new File([blob], "webcam.jpg", { type: "image/jpeg" }));
    }, "image/jpeg");
  };

  return (
    <div className="flex flex-col gap-3">
      <video
        ref={videoRef}
        className="w-full rounded-xl border border-white/10 bg-black"
        muted
        playsInline
      />
      <div className="flex gap-2">
        {!streaming ? (
          <button className="btn-primary flex-1" onClick={start} disabled={disabled}>
            <Play size={16} /> Start camera
          </button>
        ) : (
          <>
            <button className="btn-primary flex-1" onClick={capture} disabled={busy}>
              <Camera size={16} /> Capture & detect
            </button>
            <button className="btn-ghost" onClick={stop}>
              <Square size={16} /> Stop
            </button>
          </>
        )}
      </div>
    </div>
  );
}
