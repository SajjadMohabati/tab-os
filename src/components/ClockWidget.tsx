import { memo, useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ClockColorTheme, ClockConfig, ClockFontId } from "../types";
import {
  dateToTriple,
  GREGORIAN_MONTHS_SHORT_EN,
  HIJRI_MONTHS_EN,
  HIJRI_MONTHS_FA,
  JALALI_MONTHS_EN,
  JALALI_MONTHS_FA,
  WEEKDAYS_FULL_EN,
  WEEKDAYS_FULL_FA,
} from "../lib/calendarEngine";
import { fmt, getLocale } from "../lib/i18n";
import { cn, formatDigits } from "../lib/utils";

interface ClockWidgetProps {
  lang: "fa" | "en";
  clock24h: boolean;
  showSeconds: boolean;
  clock: ClockConfig;
  onToggle24h: () => void;
  onOpenCalendar?: () => void;
  onCustomizeClock?: () => void;
}

const FONT_STACKS: Record<ClockFontId, string> = {
  vazirmatn: '"Vazirmatn", -apple-system, BlinkMacSystemFont, sans-serif',
  "sf-rounded":
    '"SF Pro Rounded", "Vazirmatn", ui-rounded, -apple-system, sans-serif',
  "sf-thin":
    '"SF Pro Display", "Vazirmatn", -apple-system, BlinkMacSystemFont, sans-serif',
  "serif-editorial": 'Georgia, "Times New Roman", "Vazirmatn", serif',
  "mono-code":
    '"JetBrains Mono", "SF Mono", ui-monospace, "Vazirmatn", monospace',
};

function getDigitColorStyle(
  theme: ClockColorTheme,
  customColor: string,
  glow: number
): React.CSSProperties {
  const glowPx = Math.round((glow / 100) * 34);
  const glowAlpha = (glow / 100) * 0.52;

  if (theme === "aurora") {
    return {
      backgroundImage:
        "linear-gradient(135deg, #ecfdf5 0%, #6ee7b7 38%, #38bdf8 75%, #818cf8 100%)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
      filter:
        glow > 0
          ? `drop-shadow(0 0 ${glowPx}px rgba(52, 211, 153, ${glowAlpha}))`
          : undefined,
    };
  }
  if (theme === "prism") {
    return {
      backgroundImage:
        "linear-gradient(135deg, #fff7ed 0%, #fdba74 32%, #f472b6 68%, #a78bfa 100%)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
      filter:
        glow > 0
          ? `drop-shadow(0 0 ${glowPx}px rgba(244, 114, 182, ${glowAlpha}))`
          : undefined,
    };
  }
  if (theme === "chrome") {
    return {
      backgroundImage:
        "linear-gradient(180deg, #ffffff 0%, #e2e8f0 45%, #94a3b8 55%, #f8fafc 100%)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
      filter:
        glow > 0
          ? `drop-shadow(0 8px ${glowPx}px rgba(255, 255, 255, ${glowAlpha * 0.65}))`
          : undefined,
    };
  }
  if (theme === "accent") {
    return {
      color: "var(--lg-accent)",
      filter:
        glow > 0
          ? `drop-shadow(0 0 ${glowPx}px color-mix(in srgb, var(--lg-accent) ${Math.round(glowAlpha * 100)}%, transparent))`
          : undefined,
    };
  }
  if (theme === "custom") {
    return {
      color: customColor,
      filter:
        glow > 0
          ? `drop-shadow(0 0 ${glowPx}px ${customColor}88)`
          : undefined,
    };
  }
  // Crystal White (default Apple optical white)
  return {
    backgroundImage:
      "linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(241,245,249,0.92) 60%, rgba(203,213,225,0.72) 100%)",
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
    filter:
      glow > 0
        ? `drop-shadow(0 6px ${glowPx}px rgba(255, 255, 255, ${glowAlpha * 0.55}))`
        : undefined,
  };
}

export const ClockWidget = memo(function ClockWidget({
  lang,
  clock24h,
  showSeconds,
  clock,
  onToggle24h,
  onOpenCalendar,
  onCustomizeClock,
}: ClockWidgetProps) {
  const [now, setNow] = useState(() => new Date());
  const ts = getLocale(lang).studio;

  const needsSecondTick =
    showSeconds || clock.style === "analog" || clock.style === "ring-orbital";

  useEffect(() => {
    let timerId: number | undefined;

    const scheduleNext = () => {
      if (document.hidden) return;
      const current = new Date();
      setNow(current);
      const delay = needsSecondTick
        ? 1000 - current.getMilliseconds() + 15
        : (60 - current.getSeconds()) * 1000 - current.getMilliseconds() + 50;
      timerId = window.setTimeout(scheduleNext, Math.max(250, delay));
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (timerId !== undefined) {
          window.clearTimeout(timerId);
          timerId = undefined;
        }
      } else {
        scheduleNext();
      }
    };

    scheduleNext();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [needsSecondTick]);

  const rawHours = now.getHours();
  const displayHours = clock24h ? rawHours : rawHours % 12 || 12;
  const digitLang: "fa" | "en" = clock.persianDigits ? "fa" : "en";
  const hh = formatDigits(String(displayHours).padStart(2, "0"), digitLang);
  const mm = formatDigits(String(now.getMinutes()).padStart(2, "0"), digitLang);
  const ss = formatDigits(String(now.getSeconds()).padStart(2, "0"), digitLang);
  const ampm = !clock24h ? (rawHours >= 12 ? "PM" : "AM") : "";

  const triple = dateToTriple(now);
  const weekday =
    lang === "fa"
      ? WEEKDAYS_FULL_FA[triple.weekdayIndex]
      : WEEKDAYS_FULL_EN[triple.weekdayIndex];

  const jalaliText =
    lang === "fa"
      ? `${weekday}، ${formatDigits(triple.jalali.jd, "fa")} ${JALALI_MONTHS_FA[triple.jalali.jm - 1]} ${formatDigits(triple.jalali.jy, "fa")}`
      : `${weekday}, ${triple.jalali.jd} ${JALALI_MONTHS_EN[triple.jalali.jm - 1]} ${triple.jalali.jy}`;

  const hijriText =
    lang === "fa"
      ? `${formatDigits(triple.hijri.hd, "fa")} ${HIJRI_MONTHS_FA[triple.hijri.hm - 1]}`
      : `${triple.hijri.hd} ${HIJRI_MONTHS_EN[triple.hijri.hm - 1]}`;

  const gregText = `${GREGORIAN_MONTHS_SHORT_EN[triple.gregorian.gm - 1]} ${triple.gregorian.gd}, ${triple.gregorian.gy}`;

  const autoGreeting =
    rawHours >= 5 && rawHours < 12
      ? ts.greetingMorning
      : rawHours >= 12 && rawHours < 17
        ? ts.greetingAfternoon
        : rawHours >= 17 && rawHours < 21
          ? ts.greetingEvening
          : ts.greetingNight;

  const greetingText = clock.customGreeting.trim() || autoGreeting;

  const dayPct = Math.round(
    ((rawHours * 3600 + now.getMinutes() * 60 + now.getSeconds()) / 86400) * 100
  );

  const weightClass = {
    light: "font-light",
    semibold: "font-semibold",
    extrabold: "font-extrabold",
  }[clock.weight];

  const baseFontStyle: React.CSSProperties = {
    fontFamily: FONT_STACKS[clock.font],
    fontVariantNumeric: "tabular-nums",
    letterSpacing: `${clock.letterSpacing}px`,
  };

  const digitColorStyle = getDigitColorStyle(
    clock.colorTheme,
    clock.customColor,
    clock.glow
  );

  const responsiveFontSize = `clamp(44px, 14vw, ${clock.fontSize}px)`;

  // Analog / Orbital geometry
  const secProgress = now.getSeconds() / 60;
  const secDeg = now.getSeconds() * 6;
  const minDeg = now.getMinutes() * 6 + now.getSeconds() * 0.1;
  const hourDeg = (rawHours % 12) * 30 + now.getMinutes() * 0.5;

  const dateParts: Array<{ id: string; text: string; ltr?: boolean }> = [];
  if (clock.showJalali) dateParts.push({ id: "j", text: jalaliText });
  if (clock.showHijri) dateParts.push({ id: "h", text: hijriText });
  if (clock.showGregorian)
    dateParts.push({ id: "g", text: gregText, ltr: true });

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="group/clock relative flex flex-col items-center text-center select-none"
    >
      {/* Quick Floating Customize Trigger on Hover */}
      {onCustomizeClock && (
        <button
          type="button"
          onClick={onCustomizeClock}
          title={ts.customizeClockTooltip}
          aria-label={ts.customizeClockTooltip}
          className="liquid-pill absolute -top-9 end-0 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-glass-secondary opacity-0 transition-all duration-200 hover:text-glass-primary group-hover/clock:opacity-100 focus:opacity-100 cursor-pointer"
        >
          <SlidersHorizontal className="h-3 w-3 accent-text" />
          <span>{ts.customizeClockTooltip}</span>
        </button>
      )}

      {/* Optional Greeting / Custom Tagline */}
      {clock.showGreeting && (
        <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-glass-secondary sm:text-sm">
          <span
            style={{ backgroundColor: "var(--lg-accent)" }}
            className="h-1.5 w-1.5 rounded-full shadow-[0_0_8px_var(--lg-accent)]"
          />
          <span>{greetingText}</span>
        </div>
      )}

      {/* =========================================================
          6 ARCHITECTURAL CLOCK DESIGNS
         ========================================================= */}

      {/* 1. FLIP GLASS (Iconic Mechanical Split-Flap in Apple Liquid Glass) */}
      {clock.style === "flip-glass" && (
        <div
          dir="ltr"
          onClick={onToggle24h}
          style={baseFontStyle}
          className="flex items-center justify-center gap-2.5 cursor-pointer sm:gap-3.5"
        >
          <FlipGlassCard
            value={hh}
            fontSize={`clamp(44px, 12vw, ${Math.round(clock.fontSize * 0.92)}px)`}
            weightClass={weightClass}
            colorStyle={digitColorStyle}
            subTag={ampm}
          />

          <div className="animate-colon flex flex-col gap-3 py-2">
            <span
              style={{ backgroundColor: "var(--lg-accent)" }}
              className="h-2.5 w-2.5 rounded-full shadow-[0_0_12px_var(--lg-accent)]"
            />
            <span
              style={{ backgroundColor: "var(--lg-accent)" }}
              className="h-2.5 w-2.5 rounded-full shadow-[0_0_12px_var(--lg-accent)]"
            />
          </div>

          <FlipGlassCard
            value={mm}
            fontSize={`clamp(44px, 12vw, ${Math.round(clock.fontSize * 0.92)}px)`}
            weightClass={weightClass}
            colorStyle={digitColorStyle}
          />

          {showSeconds && (
            <div className="hidden sm:block">
              <FlipGlassCard
                value={ss}
                fontSize={`clamp(22px, 4vw, ${Math.round(clock.fontSize * 0.36)}px)`}
                weightClass="font-bold"
                colorStyle={{ color: "var(--lg-accent)" }}
                compact
              />
            </div>
          )}
        </div>
      )}

      {/* 2. APPLE iOS 26 LIQUID GLASS NUMERALS */}
      {clock.style === "liquid-glass" && (
        <div
          dir="ltr"
          onClick={onToggle24h}
          style={{ ...baseFontStyle, fontSize: responsiveFontSize }}
          className={cn(
            "relative flex items-baseline justify-center leading-none cursor-pointer",
            weightClass
          )}
        >
          {/* Ambient soft halo behind numerals */}
          {clock.glow > 10 && (
            <div
              style={{
                background:
                  "radial-gradient(60% 60% at 50% 50%, color-mix(in srgb, var(--lg-accent) 26%, transparent), transparent 72%)",
                opacity: clock.glow / 100,
              }}
              className="pointer-events-none absolute -inset-8 -z-10 blur-2xl"
            />
          )}
          <span
            style={{
              ...digitColorStyle,
              WebkitTextStroke: "1px rgba(255,255,255,0.22)",
            }}
          >
            {hh}
          </span>
          <span className="animate-colon mx-1.5 accent-text">:</span>
          <span
            style={{
              ...digitColorStyle,
              WebkitTextStroke: "1px rgba(255,255,255,0.22)",
            }}
          >
            {mm}
          </span>
          {showSeconds && (
            <span className="ms-2.5 text-[0.28em] font-bold accent-text opacity-90">
              {ss}
            </span>
          )}
          {ampm && (
            <span className="ms-2 text-[0.2em] font-bold tracking-widest text-glass-muted">
              {ampm}
            </span>
          )}
        </div>
      )}

      {/* 3. OLED DEV TERMINAL CLOCK */}
      {clock.style === "neon-terminal" && (
        <div
          dir="ltr"
          onClick={onToggle24h}
          className="liquid-glass flex flex-col items-center gap-2 rounded-[26px] px-7 py-5 cursor-pointer sm:px-9"
        >
          <div className="flex w-full items-center justify-between gap-6 font-mono text-[10px] font-bold text-glass-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              SYS.CLOCK
            </span>
            <span>{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
          </div>

          <div
            style={{
              ...baseFontStyle,
              fontFamily: FONT_STACKS["mono-code"],
              fontSize: `clamp(38px, 11vw, ${Math.round(clock.fontSize * 0.85)}px)`,
            }}
            className={cn("flex items-baseline leading-none", weightClass)}
          >
            <span style={digitColorStyle}>{hh}</span>
            <span className="animate-colon mx-1 accent-text">:</span>
            <span style={digitColorStyle}>{mm}</span>
            {showSeconds && (
              <>
                <span className="mx-1 opacity-40">:</span>
                <span className="accent-text">{ss}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* 4. LIVE ORBITAL RING CLOCK */}
      {clock.style === "ring-orbital" && (
        <div
          dir="ltr"
          onClick={onToggle24h}
          className="liquid-glass relative flex h-56 w-56 items-center justify-center rounded-full p-4 cursor-pointer sm:h-64 sm:w-64"
        >
          <svg
            viewBox="0 0 200 200"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
          >
            <circle
              cx="100"
              cy="100"
              r="88"
              fill="none"
              stroke="rgba(255,255,255,0.10)"
              strokeWidth="3"
            />
            <circle
              cx="100"
              cy="100"
              r="88"
              fill="none"
              stroke="var(--lg-accent)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 88}
              strokeDashoffset={2 * Math.PI * 88 * (1 - secProgress)}
              className="transition-all duration-700 ease-linear"
            />
          </svg>

          <div className="flex flex-col items-center">
            <div
              style={{
                ...baseFontStyle,
                fontSize: `clamp(36px, 8vw, ${Math.min(62, Math.round(clock.fontSize * 0.65))}px)`,
              }}
              className={cn("flex items-baseline leading-none", weightClass)}
            >
              <span style={digitColorStyle}>{hh}</span>
              <span className="animate-colon mx-0.5 accent-text">:</span>
              <span style={digitColorStyle}>{mm}</span>
            </div>
            {showSeconds && (
              <span className="mt-2 rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs font-bold accent-text">
                {ss}s
              </span>
            )}
          </div>
        </div>
      )}

      {/* 5. LUXURY GLASS ANALOG + DIGITAL */}
      {clock.style === "analog" && (
        <div
          dir="ltr"
          onClick={onToggle24h}
          className="flex flex-col items-center gap-5 cursor-pointer sm:flex-row sm:gap-7"
        >
          <div className="liquid-glass relative flex h-40 w-40 items-center justify-center rounded-full p-2.5">
            <svg viewBox="0 0 100 100" className="h-full w-full">
              {Array.from({ length: 60 }).map((_, i) => {
                const major = i % 5 === 0;
                return (
                  <line
                    key={i}
                    x1="50"
                    y1={major ? "6" : "8"}
                    x2="50"
                    y2={major ? "13" : "10.5"}
                    stroke="currentColor"
                    strokeWidth={major ? "1.8" : "0.7"}
                    strokeLinecap="round"
                    opacity={major ? 0.85 : 0.28}
                    transform={`rotate(${i * 6} 50 50)`}
                  />
                );
              })}
              <line
                x1="50"
                y1="50"
                x2="50"
                y2="27"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                transform={`rotate(${hourDeg} 50 50)`}
              />
              <line
                x1="50"
                y1="50"
                x2="50"
                y2="16"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.92"
                transform={`rotate(${minDeg} 50 50)`}
              />
              {showSeconds && (
                <line
                  x1="50"
                  y1="58"
                  x2="50"
                  y2="13"
                  stroke="var(--lg-accent)"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  transform={`rotate(${secDeg} 50 50)`}
                />
              )}
              <circle cx="50" cy="50" r="3" fill="var(--lg-accent)" />
            </svg>
          </div>

          <div
            style={{
              ...baseFontStyle,
              fontSize: `clamp(40px, 10vw, ${Math.round(clock.fontSize * 0.82)}px)`,
            }}
            className={cn("flex items-baseline leading-none", weightClass)}
          >
            <span style={digitColorStyle}>{hh}</span>
            <span className="animate-colon mx-1 accent-text">:</span>
            <span style={digitColorStyle}>{mm}</span>
          </div>
        </div>
      )}

      {/* 6. SCULPTED EDITORIAL STACKED */}
      {clock.style === "stacked" && (
        <div
          dir="ltr"
          onClick={onToggle24h}
          style={{ ...baseFontStyle, fontSize: responsiveFontSize }}
          className={cn(
            "relative flex flex-col items-center leading-[0.86] cursor-pointer",
            weightClass
          )}
        >
          <span
            style={{
              ...digitColorStyle,
              WebkitTextStroke: "1px rgba(255,255,255,0.18)",
            }}
          >
            {hh}
          </span>
          <span
            style={{
              ...digitColorStyle,
              opacity: 0.9,
              WebkitTextStroke: "1px rgba(255,255,255,0.18)",
            }}
          >
            {mm}
          </span>
          {showSeconds && (
            <span className="mt-2 rounded-full bg-white/10 px-3 py-0.5 font-mono text-xs font-bold accent-text">
              {ss}
            </span>
          )}
        </div>
      )}

      {/* =========================================================
          CUSTOMIZABLE DATE & DAY PROGRESS STRIP
         ========================================================= */}
      {dateParts.length > 0 && (
        <div className="mt-5">
          {clock.dateStyle === "split" ? (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {dateParts.map((part) => (
                <button
                  key={part.id}
                  type="button"
                  onClick={onOpenCalendar}
                  dir={part.ltr ? "ltr" : undefined}
                  className="liquid-pill rounded-full px-3.5 py-1.5 text-xs font-semibold text-glass-primary cursor-pointer"
                >
                  {part.text}
                </button>
              ))}
            </div>
          ) : clock.dateStyle === "minimal" ? (
            <button
              type="button"
              onClick={onOpenCalendar}
              className="inline-flex flex-wrap items-center justify-center gap-2.5 text-xs font-semibold text-glass-secondary transition-colors hover:text-glass-primary cursor-pointer"
            >
              {dateParts.map((part, idx) => (
                <span key={part.id} className="inline-flex items-center gap-2.5">
                  {idx > 0 && <span className="opacity-35">•</span>}
                  <span dir={part.ltr ? "ltr" : undefined}>{part.text}</span>
                </span>
              ))}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCalendar}
              className="liquid-pill inline-flex flex-wrap items-center justify-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-glass-primary cursor-pointer"
            >
              {dateParts.map((part, idx) => (
                <span key={part.id} className="inline-flex items-center gap-2">
                  {idx > 0 && <span className="opacity-30">•</span>}
                  <span
                    dir={part.ltr ? "ltr" : undefined}
                    className={
                      idx === 0
                        ? "font-bold"
                        : idx === 1
                          ? "text-glass-secondary"
                          : "text-[11px] text-glass-muted"
                    }
                  >
                    {part.text}
                  </span>
                </span>
              ))}
            </button>
          )}
        </div>
      )}

      {/* Optional Ultra-Subtle Day Progress Bar */}
      {clock.showDayProgress && (
        <div
          title={fmt(ts.dayProgressLabel, {
            pct: formatDigits(dayPct, lang),
          })}
          className="mt-3 flex items-center gap-2.5"
        >
          <div className="h-1 w-32 overflow-hidden rounded-full bg-white/10">
            <div
              style={{
                width: `${dayPct}%`,
                backgroundColor: "var(--lg-accent)",
              }}
              className="h-full rounded-full shadow-[0_0_10px_var(--lg-accent)] transition-all duration-1000"
            />
          </div>
          <span className="font-mono text-[10px] font-bold text-glass-muted">
            {formatDigits(dayPct, lang)}%
          </span>
        </div>
      )}
    </motion.div>
  );
});

/* Mechanical Split-Flap Apple Liquid Glass Card */
function FlipGlassCard({
  value,
  fontSize,
  weightClass,
  colorStyle,
  subTag,
  compact = false,
}: {
  value: string;
  fontSize: string;
  weightClass: string;
  colorStyle: React.CSSProperties;
  subTag?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "liquid-glass relative flex items-center justify-center overflow-hidden shadow-2xl",
        compact
          ? "min-w-[54px] rounded-[18px] px-3 py-2.5"
          : "min-w-[96px] rounded-[26px] px-5 py-3.5 sm:min-w-[132px] sm:rounded-[30px] sm:px-7 sm:py-4"
      )}
    >
      {/* Top optical glass bevel */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/10 to-transparent" />

      {/* Mechanical split-flap horizontal seam */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-[1.5px] -translate-y-1/2 bg-black/45 shadow-[0_1px_0_rgba(255,255,255,0.16)]" />

      {/* Subtle side hinge pins */}
      {!compact && (
        <>
          <span className="pointer-events-none absolute start-1.5 top-1/2 z-20 h-3 w-1 -translate-y-1/2 rounded-full bg-white/25" />
          <span className="pointer-events-none absolute end-1.5 top-1/2 z-20 h-3 w-1 -translate-y-1/2 rounded-full bg-white/25" />
        </>
      )}

      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ opacity: 0.35, y: -10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.96 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          style={{ ...colorStyle, fontSize }}
          className={cn("relative z-10 leading-none", weightClass)}
        >
          {value}
        </motion.span>
      </AnimatePresence>

      {subTag && (
        <span className="absolute bottom-2 end-2.5 z-20 font-mono text-[10px] font-extrabold tracking-widest text-glass-muted">
          {subTag}
        </span>
      )}
    </div>
  );
}
