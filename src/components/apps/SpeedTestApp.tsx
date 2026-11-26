import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Gauge,
  Globe,
  Play,
  Square,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { getLocale } from "../../lib/i18n";
import {
  clearSpeedHistory,
  fetchNetworkMeta,
  loadSpeedHistory,
  measureDownload,
  measurePing,
  measureUpload,
  saveSpeedResult,
  type NetworkMeta,
  type SpeedTestResult,
} from "../../lib/speedTestEngine";
import { cn, formatDigits } from "../../lib/utils";

type Phase = "idle" | "ping" | "download" | "upload" | "done" | "error";

export function SpeedTestApp({ lang }: { lang: "fa" | "en" }) {
  const t = getLocale(lang).speedtest;
  const [phase, setPhase] = useState<Phase>("idle");
  const [liveGaugeMbps, setLiveGaugeMbps] = useState(0);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [jitterMs, setJitterMs] = useState<number | null>(null);
  const [downMbps, setDownMbps] = useState<number | null>(null);
  const [upMbps, setUpMbps] = useState<number | null>(null);
  const [meta, setMeta] = useState<NetworkMeta>({});
  const [history, setHistory] = useState<SpeedTestResult[]>(() =>
    loadSpeedHistory()
  );
  const [online, setOnline] = useState(() => navigator.onLine);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const ctrl = new AbortController();
    fetchNetworkMeta(ctrl.signal).then(setMeta);

    return () => {
      ctrl.abort();
      abortRef.current?.abort();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const isRunning = phase === "ping" || phase === "download" || phase === "upload";

  const stopTest = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPhase("idle");
  };

  const runTest = async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setPingMs(null);
    setJitterMs(null);
    setDownMbps(null);
    setUpMbps(null);
    setLiveGaugeMbps(0);

    try {
      setPhase("ping");
      const { pingMs: p, jitterMs: j } = await measurePing(ctrl.signal, 5);
      setPingMs(p);
      setJitterMs(j);

      setPhase("download");
      // Quick warm-up 1MB then 5MB stream for accurate Mbps
      const warm = await measureDownload(ctrl.signal, 1_000_000, (v) =>
        setLiveGaugeMbps(v)
      );
      const bytesToFetch = warm > 40 ? 8_000_000 : 4_000_000;
      const dl = await measureDownload(ctrl.signal, bytesToFetch, (v) =>
        setLiveGaugeMbps(v)
      );
      setDownMbps(dl);

      setPhase("upload");
      setLiveGaugeMbps(0);
      let ul = 0;
      try {
        ul = await measureUpload(ctrl.signal, 1_500_000, (v) =>
          setLiveGaugeMbps(v)
        );
      } catch {
        ul = 0;
      }
      setUpMbps(ul);
      setLiveGaugeMbps(dl);
      setPhase("done");

      const result: SpeedTestResult = {
        id: `st_${Date.now()}`,
        timestamp: Date.now(),
        pingMs: p,
        jitterMs: j,
        downloadMbps: dl,
        uploadMbps: ul,
        ip: meta.ip,
        location: [meta.city, meta.country].filter(Boolean).join(", "),
      };
      setHistory(saveSpeedResult(result));
    } catch (err) {
      if ((err as DOMException)?.name === "AbortError") return;
      setPhase("error");
    } finally {
      abortRef.current = null;
    }
  };

  // Logarithmic speedometer arc mapping (0..500 Mbps)
  const normalizedGauge = Math.min(
    1,
    liveGaugeMbps <= 0 ? 0 : Math.log10(liveGaugeMbps + 1) / Math.log10(501)
  );
  const arcLen = 251.2; // semi-circle r=80
  const dashOffset = arcLen * (1 - normalizedGauge);

  const phaseText =
    phase === "ping"
      ? t.phasePing
      : phase === "download"
        ? t.phaseDown
        : phase === "upload"
          ? t.phaseUp
          : phase === "done"
            ? t.phaseDone
            : phase === "error"
              ? t.error
              : t.ready;

  return (
    <div
      dir={lang === "fa" ? "rtl" : "ltr"}
      className="glass-scroll flex h-full flex-col gap-3.5 overflow-y-auto p-4"
    >
      {/* Top Status Bar: Online + IP + Connection */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/8 bg-black/[0.03] px-3 py-2 text-[11px] dark:border-white/10 dark:bg-white/[0.04]">
        <div className="flex items-center gap-2 font-bold">
          {online ? (
            <Wifi className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-rose-400" />
          )}
          <span className={online ? "text-emerald-400" : "text-rose-400"}>
            {online ? t.online : t.offline}
          </span>
          {meta.effectiveType && (
            <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-glass-secondary">
              {meta.effectiveType}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[10px] text-glass-muted" dir="ltr">
          <Globe className="h-3 w-3 text-sky-400" />
          <span>{meta.ip || "—"}</span>
          {meta.country && (
            <span className="rounded bg-white/10 px-1 text-[9px] text-glass-secondary">
              {meta.country}
            </span>
          )}
        </div>
      </div>

      {/* Animated SVG Speedometer Gauge */}
      <div className="relative flex flex-col items-center justify-center py-2">
        <svg viewBox="0 0 200 116" className="w-56 overflow-visible">
          <defs>
            <linearGradient id="st-gauge-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="55%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#a78bfa" />
            </linearGradient>
          </defs>
          {/* Track */}
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Progress Arc */}
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="url(#st-gauge-grad)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={arcLen}
            strokeDashoffset={dashOffset}
            style={{ transition: "stroke-dashoffset 180ms ease-out" }}
          />
        </svg>

        <div className="-mt-14 flex flex-col items-center">
          <span
            dir="ltr"
            className="font-mono text-3xl font-extrabold tracking-tight text-glass-primary"
          >
            {formatDigits(liveGaugeMbps.toFixed(1), lang)}
          </span>
          <span className="text-[11px] font-bold uppercase tracking-wider text-glass-muted">
            Mbps
          </span>
          <span className="mt-1 text-[11px] font-medium text-sky-400">
            {phaseText}
          </span>
        </div>

        <div className="mt-4">
          {isRunning ? (
            <button
              type="button"
              onClick={stopTest}
              className="inline-flex items-center gap-2 rounded-full bg-rose-500/90 px-5 py-2 text-xs font-bold text-white shadow-lg transition-transform hover:bg-rose-500 active:scale-95 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              {t.stop}
            </button>
          ) : (
            <button
              type="button"
              onClick={runTest}
              disabled={!online}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 px-6 py-2 text-xs font-bold text-white shadow-lg transition-transform hover:brightness-110 active:scale-95 disabled:opacity-40 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {phase === "done" ? t.retest : t.start}
            </button>
          )}
        </div>
      </div>

      {/* 4 Metric Tiles */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <MetricTile
          icon={<Activity className="h-3.5 w-3.5 text-amber-400" />}
          label={t.ping}
          value={pingMs !== null ? `${formatDigits(pingMs, lang)}` : "—"}
          unit="ms"
          active={phase === "ping"}
        />
        <MetricTile
          icon={<Gauge className="h-3.5 w-3.5 text-violet-400" />}
          label={t.jitter}
          value={jitterMs !== null ? `${formatDigits(jitterMs, lang)}` : "—"}
          unit="ms"
        />
        <MetricTile
          icon={<ArrowDown className="h-3.5 w-3.5 text-emerald-400" />}
          label={t.download}
          value={downMbps !== null ? formatDigits(downMbps.toFixed(1), lang) : "—"}
          unit="Mbps"
          active={phase === "download"}
        />
        <MetricTile
          icon={<ArrowUp className="h-3.5 w-3.5 text-sky-400" />}
          label={t.upload}
          value={
            upMbps !== null
              ? upMbps > 0
                ? formatDigits(upMbps.toFixed(1), lang)
                : "—"
              : "—"
          }
          unit="Mbps"
          active={phase === "upload"}
        />
      </div>

      {/* Recent Tests History */}
      {history.length > 0 && (
        <div className="rounded-2xl border border-black/8 bg-black/[0.025] p-3 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold text-glass-secondary">
              {t.history}
            </span>
            <button
              type="button"
              onClick={() => {
                clearSpeedHistory();
                setHistory([]);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-semibold text-glass-muted hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              {t.clear}
            </button>
          </div>
          <div className="flex flex-col gap-1.5">
            {history.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl bg-white/5 px-2.5 py-1.5 text-[11px]"
              >
                <span className="text-[10px] text-glass-muted">
                  {new Date(item.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <div className="flex items-center gap-3 font-mono text-[11px]" dir="ltr">
                  <span className="text-amber-400">{item.pingMs} ms</span>
                  <span className="font-bold text-emerald-400">
                    ↓ {item.downloadMbps.toFixed(1)}
                  </span>
                  {item.uploadMbps > 0 && (
                    <span className="text-sky-400">
                      ↑ {item.uploadMbps.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricTile({
  icon,
  label,
  value,
  unit,
  active,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1 rounded-2xl border border-black/8 bg-black/[0.03] px-2 py-2.5 text-center transition-all dark:border-white/10 dark:bg-white/[0.04]",
        active && "ring-2 ring-sky-400/70"
      )}
    >
      <div className="flex items-center gap-1 text-[10px] font-bold text-glass-muted">
        {icon}
        <span>{label}</span>
      </div>
      <div className="font-mono text-sm font-extrabold text-glass-primary" dir="ltr">
        {value}{" "}
        <span className="text-[10px] font-semibold text-glass-muted">
          {unit}
        </span>
      </div>
    </div>
  );
}
