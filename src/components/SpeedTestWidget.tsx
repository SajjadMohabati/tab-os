import { memo, useRef, useState } from "react";
import {
  Activity,
  ArrowDown,
  Maximize2,
  Play,
  Square,
  Wifi,
  WifiOff,
} from "lucide-react";
import { getLocale } from "../lib/i18n";
import {
  getBrowserConnectionInfo,
  loadSpeedHistory,
  measureDownload,
  measurePing,
  saveSpeedResult,
} from "../lib/speedTestEngine";
import { formatDigits } from "../lib/utils";

interface SpeedTestWidgetProps {
  lang: "fa" | "en";
  onOpenFullApp: () => void;
}

/**
 * Compact Zero-Idle-CPU Speed Test & Network Desktop Widget.
 * Never polls in the background — only measures on user click!
 */
export const SpeedTestWidget = memo(function SpeedTestWidget({
  lang,
  onOpenFullApp,
}: SpeedTestWidgetProps) {
  const t = getLocale(lang).speedtest;
  const lastSaved = loadSpeedHistory()[0];
  const conn = getBrowserConnectionInfo();

  const [running, setRunning] = useState(false);
  const [pingMs, setPingMs] = useState<number | null>(
    lastSaved ? lastSaved.pingMs : null
  );
  const [downMbps, setDownMbps] = useState<number | null>(
    lastSaved ? lastSaved.downloadMbps : null
  );
  const abortRef = useRef<AbortController | null>(null);
  const online = navigator.onLine;

  const handleQuickTest = async () => {
    if (running) {
      abortRef.current?.abort();
      abortRef.current = null;
      setRunning(false);
      return;
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setRunning(true);
    try {
      const { pingMs: p, jitterMs: j } = await measurePing(ctrl.signal, 3);
      setPingMs(p);
      const dl = await measureDownload(ctrl.signal, 2_000_000, (v) =>
        setDownMbps(Math.round(v * 10) / 10)
      );
      setDownMbps(dl);
      saveSpeedResult({
        id: `st_${Date.now()}`,
        timestamp: Date.now(),
        pingMs: p,
        jitterMs: j,
        downloadMbps: dl,
        uploadMbps: 0,
      });
    } catch {
      // aborted or offline
    } finally {
      abortRef.current = null;
      setRunning(false);
    }
  };

  return (
    <div
      dir={lang === "fa" ? "rtl" : "ltr"}
      className="liquid-glass flex flex-col gap-3 rounded-[26px] p-4 shadow-xl"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {online ? (
            <Wifi className="h-4 w-4 text-emerald-400" />
          ) : (
            <WifiOff className="h-4 w-4 text-rose-400" />
          )}
          <span className="text-xs font-extrabold text-glass-primary">
            {t.title}
          </span>
          {conn.effectiveType && (
            <span className="rounded-md bg-white/12 px-1.5 py-0.5 font-mono text-[9px] font-bold text-glass-secondary">
              {conn.effectiveType}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenFullApp}
          title={t.openFull}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-glass-secondary hover:bg-white/20 hover:text-glass-primary cursor-pointer"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-white/8 px-3 py-2 text-center">
          <div className="flex items-center justify-center gap-1 text-[10px] font-semibold text-glass-muted">
            <ArrowDown className="h-3 w-3 text-emerald-400" />
            <span>{t.download}</span>
          </div>
          <div
            dir="ltr"
            className="mt-0.5 font-mono text-base font-extrabold text-glass-primary"
          >
            {downMbps !== null ? formatDigits(downMbps.toFixed(1), lang) : "—"}{" "}
            <span className="text-[10px] font-semibold text-glass-muted">
              Mbps
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white/8 px-3 py-2 text-center">
          <div className="flex items-center justify-center gap-1 text-[10px] font-semibold text-glass-muted">
            <Activity className="h-3 w-3 text-amber-400" />
            <span>{t.ping}</span>
          </div>
          <div
            dir="ltr"
            className="mt-0.5 font-mono text-base font-extrabold text-glass-primary"
          >
            {pingMs !== null ? formatDigits(pingMs, lang) : "—"}{" "}
            <span className="text-[10px] font-semibold text-glass-muted">
              ms
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleQuickTest}
        disabled={!online}
        className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-sky-500/90 to-emerald-500/90 text-xs font-bold text-white shadow transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-40 cursor-pointer"
      >
        {running ? (
          <>
            <Square className="h-3 w-3 fill-current" />
            <span>{t.stop}</span>
          </>
        ) : (
          <>
            <Play className="h-3 w-3 fill-current" />
            <span>{t.quickTest}</span>
          </>
        )}
      </button>
    </div>
  );
});
