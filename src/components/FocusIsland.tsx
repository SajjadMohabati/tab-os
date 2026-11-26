import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { getLocale } from "../lib/i18n";
import { cn, formatDigits } from "../lib/utils";

interface FocusIslandProps {
  visible: boolean;
  onClose: () => void;
  lang: "fa" | "en";
}

function playCrystalChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6 soft crystal arpeggio
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.0001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.95);
    });
  } catch {
    // ignore if autoplay blocked
  }
}

export function FocusIsland({ visible, onClose, lang }: FocusIslandProps) {
  const loc = getLocale(lang);
  const t = loc.focus;
  const [totalSec, setTotalSec] = useState(25 * 60);
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [running, setRunning] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const chimePlayedRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    if (!running) return;
    const id = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (!chimePlayedRef.current) {
            chimePlayedRef.current = true;
            playCrystalChime();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [visible, running]);

  const setPreset = (minutes: number) => {
    chimePlayedRef.current = false;
    setTotalSec(minutes * 60);
    setRemainingSec(minutes * 60);
    setRunning(true);
  };

  const progress = totalSec > 0 ? 1 - remainingSec / totalSec : 1;
  const mins = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const secs = String(remainingSec % 60).padStart(2, "0");
  const radius = 12;
  const circumference = 2 * Math.PI * radius;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -32, scale: 0.85 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -28, scale: 0.85 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          onMouseEnter={() => setExpanded(true)}
          onMouseLeave={() => setExpanded(false)}
          className="liquid-glass fixed left-1/2 top-14 z-40 flex -translate-x-1/2 flex-col items-center rounded-full px-3.5 py-2 shadow-2xl"
        >
          <div className="flex items-center gap-3">
            {/* Circular Progress Ring */}
            <div className="relative flex h-8 w-8 items-center justify-center">
              <svg className="h-8 w-8 -rotate-90" viewBox="0 0 32 32">
                <circle
                  cx="16"
                  cy="16"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="16"
                  cy="16"
                  r={radius}
                  fill="none"
                  stroke="var(--lg-accent)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - progress)}
                  className="transition-all duration-700"
                />
              </svg>
              <Sparkles className="absolute h-3 w-3 accent-text" />
            </div>

            {/* Countdown */}
            <div className="flex items-center gap-2">
              <span
                dir="ltr"
                className="font-mono text-sm font-extrabold tracking-wider text-glass-primary"
              >
                {formatDigits(mins, lang)}:{formatDigits(secs, lang)}
              </span>
              <span className="hidden text-[11px] font-semibold text-glass-muted sm:inline">
                {remainingSec === 0 ? t.done : t.deepFocus}
              </span>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (remainingSec === 0) setPreset(totalSec / 60);
                  else setRunning((r) => !r);
                }}
                aria-label={running ? "Pause" : "Play"}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/14 text-glass-primary hover:bg-white/25 cursor-pointer"
              >
                {running ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setPreset(totalSec / 60)}
                aria-label="Reset"
                className="flex h-8 w-8 items-center justify-center rounded-full text-glass-secondary hover:bg-white/15 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full text-glass-muted hover:bg-white/15 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Smooth Hover Expansion for Quick Presets (25m / 50m / 5m) */}
          <AnimatePresence>
            {expanded && (
              <motion.div
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: "auto", marginTop: 8 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.18 }}
                className="flex items-center gap-1.5 overflow-hidden"
              >
                {[
                  { m: 25, label: t.m25 },
                  { m: 50, label: t.m50 },
                  { m: 5, label: t.m5Break },
                ].map((p) => (
                  <button
                    key={p.m}
                    type="button"
                    onClick={() => setPreset(p.m)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer",
                      totalSec === p.m * 60
                        ? "bg-white/25 text-glass-primary"
                        : "bg-white/8 text-glass-muted hover:bg-white/16"
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
