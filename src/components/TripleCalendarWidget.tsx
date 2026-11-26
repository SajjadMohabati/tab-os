import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  dateToTriple,
  getDayOccasion,
  getHijriMonthLength,
  getJalaliMonthLength,
  getSaturdayOffset,
  GREGORIAN_MONTHS_EN,
  GREGORIAN_MONTHS_FA,
  GREGORIAN_MONTHS_SHORT_EN,
  HIJRI_MONTHS_EN,
  HIJRI_MONTHS_FA,
  hijriToGregorian,
  JALALI_MONTHS_EN,
  JALALI_MONTHS_FA,
  SATURDAY_WEEKDAYS_EN,
  SATURDAY_WEEKDAYS_FA,
  SUNDAY_WEEKDAYS_EN,
  SUNDAY_WEEKDAYS_FA,
  toGregorian,
  toHijri,
  toJalali,
} from "../lib/calendarEngine";
import { getLocale } from "../lib/i18n";
import { cn, formatDigits } from "../lib/utils";

interface TripleCalendarWidgetProps {
  lang: "fa" | "en";
  calendarType: "jalali" | "gregorian" | "hijri";
  onChangeCalendarType: (type: "jalali" | "gregorian" | "hijri") => void;
}

interface CalendarDayCell {
  day: number;
  gregDate: Date;
  jalali: { jy: number; jm: number; jd: number };
  hijri: { hy: number; hm: number; hd: number };
  isToday: boolean;
  isWeekend: boolean;
  occasion: { fa: string; en: string; holiday?: boolean } | null;
}

export function TripleCalendarWidget({
  lang,
  calendarType,
  onChangeCalendarType,
}: TripleCalendarWidgetProps) {
  const t = getLocale(lang).calendar;
  const today = useMemo(() => new Date(), []);
  const todayTriple = useMemo(() => dateToTriple(today), [today]);

  const [viewJy, setViewJy] = useState(todayTriple.jalali.jy);
  const [viewJm, setViewJm] = useState(todayTriple.jalali.jm);
  const [viewGy, setViewGy] = useState(todayTriple.gregorian.gy);
  const [viewGm, setViewGm] = useState(todayTriple.gregorian.gm); // 1..12
  const [viewHy, setViewHy] = useState(todayTriple.hijri.hy);
  const [viewHm, setViewHm] = useState(todayTriple.hijri.hm); // 1..12

  const [selectedCell, setSelectedCell] = useState<CalendarDayCell | null>(
    null
  );
  const [showConverter, setShowConverter] = useState(false);

  // Converter state
  const [convSource, setConvSource] = useState<"jalali" | "gregorian" | "hijri">(
    "jalali"
  );
  const [convY, setConvY] = useState(String(todayTriple.jalali.jy));
  const [convM, setConvM] = useState(String(todayTriple.jalali.jm));
  const [convD, setConvD] = useState(String(todayTriple.jalali.jd));

  const switchConvSource = (src: "jalali" | "gregorian" | "hijri") => {
    setConvSource(src);
    if (src === "jalali") {
      setConvY(String(todayTriple.jalali.jy));
      setConvM(String(todayTriple.jalali.jm));
      setConvD(String(todayTriple.jalali.jd));
    } else if (src === "gregorian") {
      setConvY(String(todayTriple.gregorian.gy));
      setConvM(String(todayTriple.gregorian.gm));
      setConvD(String(todayTriple.gregorian.gd));
    } else {
      setConvY(String(todayTriple.hijri.hy));
      setConvM(String(todayTriple.hijri.hm));
      setConvD(String(todayTriple.hijri.hd));
    }
  };

  const convertedTriple = useMemo(() => {
    const y = parseInt(convY, 10);
    const m = parseInt(convM, 10);
    const d = parseInt(convD, 10);
    if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;
    try {
      let g: { gy: number; gm: number; gd: number };
      if (convSource === "jalali") {
        g = toGregorian(y, m, d);
      } else if (convSource === "hijri") {
        g = hijriToGregorian(y, m, d);
      } else {
        g = { gy: y, gm: m, gd: d };
      }
      return {
        gregorian: g,
        jalali: toJalali(g.gy, g.gm, g.gd),
        hijri: toHijri(g.gy, g.gm, g.gd),
      };
    } catch {
      return null;
    }
  }, [convSource, convY, convM, convD]);

  const handlePrev = () => {
    setSelectedCell(null);
    if (calendarType === "jalali") {
      if (viewJm === 1) {
        setViewJm(12);
        setViewJy((y) => y - 1);
      } else setViewJm((m) => m - 1);
    } else if (calendarType === "gregorian") {
      if (viewGm === 1) {
        setViewGm(12);
        setViewGy((y) => y - 1);
      } else setViewGm((m) => m - 1);
    } else {
      if (viewHm === 1) {
        setViewHm(12);
        setViewHy((y) => y - 1);
      } else setViewHm((m) => m - 1);
    }
  };

  const handleNext = () => {
    setSelectedCell(null);
    if (calendarType === "jalali") {
      if (viewJm === 12) {
        setViewJm(1);
        setViewJy((y) => y + 1);
      } else setViewJm((m) => m + 1);
    } else if (calendarType === "gregorian") {
      if (viewGm === 12) {
        setViewGm(1);
        setViewGy((y) => y + 1);
      } else setViewGm((m) => m + 1);
    } else {
      if (viewHm === 12) {
        setViewHm(1);
        setViewHy((y) => y + 1);
      } else setViewHm((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewJy(todayTriple.jalali.jy);
    setViewJm(todayTriple.jalali.jm);
    setViewGy(todayTriple.gregorian.gy);
    setViewGm(todayTriple.gregorian.gm);
    setViewHy(todayTriple.hijri.hy);
    setViewHm(todayTriple.hijri.hm);
    setSelectedCell(null);
  };

  // Build month grid with all 3 calendar systems computed per cell
  const { cells, firstOffset, subtitle } = useMemo(() => {
    let length = 30;
    let firstG: { gy: number; gm: number; gd: number };

    if (calendarType === "jalali") {
      length = getJalaliMonthLength(viewJy, viewJm);
      firstG = toGregorian(viewJy, viewJm, 1);
    } else if (calendarType === "gregorian") {
      length = new Date(viewGy, viewGm, 0).getDate();
      firstG = { gy: viewGy, gm: viewGm, gd: 1 };
    } else {
      length = getHijriMonthLength(viewHy, viewHm);
      firstG = hijriToGregorian(viewHy, viewHm, 1);
    }

    const offset =
      calendarType === "gregorian"
        ? new Date(firstG.gy, firstG.gm - 1, firstG.gd).getDay()
        : getSaturdayOffset(firstG.gy, firstG.gm, firstG.gd);

    const list: CalendarDayCell[] = [];
    for (let d = 1; d <= length; d++) {
      const g =
        calendarType === "jalali"
          ? toGregorian(viewJy, viewJm, d)
          : calendarType === "gregorian"
            ? { gy: viewGy, gm: viewGm, gd: d }
            : hijriToGregorian(viewHy, viewHm, d);
      const dt = new Date(g.gy, g.gm - 1, g.gd);
      const j = toJalali(g.gy, g.gm, g.gd);
      const h = toHijri(g.gy, g.gm, g.gd);
      const isToday =
        g.gy === todayTriple.gregorian.gy &&
        g.gm === todayTriple.gregorian.gm &&
        g.gd === todayTriple.gregorian.gd;
      const isWeekend =
        calendarType === "gregorian" ? dt.getDay() === 0 : dt.getDay() === 5;
      const occasion = getDayOccasion(j, h);
      list.push({
        day: d,
        gregDate: dt,
        jalali: j,
        hijri: h,
        isToday,
        isWeekend,
        occasion,
      });
    }

    // Build cross-calendar month range subtitle (e.g. "جمادی‌الثانی - رجب • Nov - Dec")
    const first = list[0];
    const last = list[list.length - 1];
    let sub = "";
    if (first && last) {
      const hijriSpan =
        first.hijri.hm === last.hijri.hm
          ? lang === "fa"
            ? HIJRI_MONTHS_FA[first.hijri.hm - 1]
            : HIJRI_MONTHS_EN[first.hijri.hm - 1]
          : `${lang === "fa" ? HIJRI_MONTHS_FA[first.hijri.hm - 1] : HIJRI_MONTHS_EN[first.hijri.hm - 1]} - ${lang === "fa" ? HIJRI_MONTHS_FA[last.hijri.hm - 1] : HIJRI_MONTHS_EN[last.hijri.hm - 1]}`;

      const gregSpan =
        first.gregDate.getMonth() === last.gregDate.getMonth()
          ? GREGORIAN_MONTHS_SHORT_EN[first.gregDate.getMonth()]
          : `${GREGORIAN_MONTHS_SHORT_EN[first.gregDate.getMonth()]} - ${GREGORIAN_MONTHS_SHORT_EN[last.gregDate.getMonth()]}`;

      const jalaliSpan =
        first.jalali.jm === last.jalali.jm
          ? lang === "fa"
            ? JALALI_MONTHS_FA[first.jalali.jm - 1]
            : JALALI_MONTHS_EN[first.jalali.jm - 1]
          : `${lang === "fa" ? JALALI_MONTHS_FA[first.jalali.jm - 1] : JALALI_MONTHS_EN[first.jalali.jm - 1]} - ${lang === "fa" ? JALALI_MONTHS_FA[last.jalali.jm - 1] : JALALI_MONTHS_EN[last.jalali.jm - 1]}`;

      if (calendarType === "jalali") {
        sub = `${hijriSpan}  •  ${gregSpan}`;
      } else if (calendarType === "gregorian") {
        sub = `${jalaliSpan}  •  ${hijriSpan}`;
      } else {
        sub = `${jalaliSpan}  •  ${gregSpan}`;
      }
    }

    return { cells: list, firstOffset: offset, subtitle: sub };
  }, [calendarType, viewJy, viewJm, viewGy, viewGm, viewHy, viewHm, todayTriple, lang]);

  const headerTitle =
    calendarType === "jalali"
      ? `${lang === "fa" ? JALALI_MONTHS_FA[viewJm - 1] : JALALI_MONTHS_EN[viewJm - 1]} ${formatDigits(viewJy, lang)}`
      : calendarType === "gregorian"
        ? `${lang === "fa" ? GREGORIAN_MONTHS_FA[viewGm - 1] : GREGORIAN_MONTHS_EN[viewGm - 1]} ${formatDigits(viewGy, lang)}`
        : `${lang === "fa" ? HIJRI_MONTHS_FA[viewHm - 1] : HIJRI_MONTHS_EN[viewHm - 1]} ${formatDigits(viewHy, lang)}`;

  const weekdayHeaders =
    calendarType === "gregorian"
      ? lang === "fa"
        ? SUNDAY_WEEKDAYS_FA
        : SUNDAY_WEEKDAYS_EN
      : lang === "fa"
        ? SATURDAY_WEEKDAYS_FA
        : SATURDAY_WEEKDAYS_EN;

  const activeInfo = useMemo(() => {
    if (selectedCell) return selectedCell;
    const foundToday = cells.find((c) => c.isToday);
    return foundToday || cells[0];
  }, [selectedCell, cells]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
      className="liquid-glass flex flex-col rounded-[28px] p-4"
    >
      {/* Calendar Type Switcher (شمسی | میلادی | قمری) with Liquid Glide Pill */}
      <div className="mb-3 grid grid-cols-3 gap-1 rounded-2xl bg-black/15 p-1 dark:bg-white/6">
        {(["jalali", "gregorian", "hijri"] as const).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => {
              onChangeCalendarType(type);
              setSelectedCell(null);
            }}
            className={cn(
              "relative min-h-9 rounded-xl text-[11px] font-bold transition-colors cursor-pointer",
              calendarType === type
                ? "text-slate-950 dark:text-white"
                : "text-glass-muted hover:text-glass-primary"
            )}
          >
            {calendarType === type && (
              <motion.span
                layoutId="cal-mode-pill"
                transition={{ type: "spring", stiffness: 460, damping: 30 }}
                className="pointer-events-none absolute inset-0 rounded-xl bg-white/85 shadow-sm dark:bg-white/20"
              />
            )}
            <span className="relative z-10">
              {type === "jalali"
                ? t.jalali
                : type === "gregorian"
                  ? t.gregorian
                  : t.hijri}
            </span>
          </button>
        ))}
      </div>

      {showConverter ? (
        /* Built-in Triple Date Converter */
        <div className="flex flex-col gap-3 py-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-glass-primary">
              {t.dateConverter}
            </span>
            <button
              type="button"
              onClick={() => setShowConverter(false)}
              className="liquid-pill min-h-9 rounded-full px-3 text-[11px] font-bold text-glass-secondary cursor-pointer"
            >
              {t.backToCalendar}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/10 p-1 dark:bg-white/6">
            {(["jalali", "gregorian", "hijri"] as const).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => switchConvSource(src)}
                className={cn(
                  "min-h-8 rounded-lg text-[11px] font-bold cursor-pointer",
                  convSource === src
                    ? "bg-white/20 text-glass-primary"
                    : "text-glass-muted"
                )}
              >
                {src === "jalali"
                  ? t.jalali
                  : src === "gregorian"
                    ? t.gregorian
                    : t.hijri}
              </button>
            ))}
          </div>

          <div dir="ltr" className="grid grid-cols-3 gap-2">
            <input
              type="number"
              value={convY}
              onChange={(e) => setConvY(e.target.value)}
              placeholder={t.yearPlaceholder}
              className="liquid-input h-10 rounded-xl px-2.5 text-center text-xs font-bold outline-none"
            />
            <input
              type="number"
              min={1}
              max={12}
              value={convM}
              onChange={(e) => setConvM(e.target.value)}
              placeholder={t.monthPlaceholder}
              className="liquid-input h-10 rounded-xl px-2.5 text-center text-xs font-bold outline-none"
            />
            <input
              type="number"
              min={1}
              max={31}
              value={convD}
              onChange={(e) => setConvD(e.target.value)}
              placeholder={t.dayPlaceholder}
              className="liquid-input h-10 rounded-xl px-2.5 text-center text-xs font-bold outline-none"
            />
          </div>

          {convertedTriple && (
            <div className="flex flex-col gap-1.5 rounded-2xl border border-white/15 bg-white/6 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-glass-muted">{t.jalali}:</span>
                <span className="font-bold text-glass-primary">
                  {formatDigits(convertedTriple.jalali.jd, lang)}{" "}
                  {lang === "fa"
                    ? JALALI_MONTHS_FA[convertedTriple.jalali.jm - 1]
                    : JALALI_MONTHS_EN[convertedTriple.jalali.jm - 1]}{" "}
                  {formatDigits(convertedTriple.jalali.jy, lang)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-glass-muted">{t.gregorian}:</span>
                <span dir="ltr" className="font-bold text-glass-primary">
                  {convertedTriple.gregorian.gd}{" "}
                  {GREGORIAN_MONTHS_EN[convertedTriple.gregorian.gm - 1]}{" "}
                  {convertedTriple.gregorian.gy}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-glass-muted">{t.hijri}:</span>
                <span className="font-bold text-glass-primary">
                  {formatDigits(convertedTriple.hijri.hd, lang)}{" "}
                  {lang === "fa"
                    ? HIJRI_MONTHS_FA[convertedTriple.hijri.hm - 1]
                    : HIJRI_MONTHS_EN[convertedTriple.hijri.hm - 1]}{" "}
                  {formatDigits(convertedTriple.hijri.hy, lang)}
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Month Header + Arrows */}
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Prev Month"
              className="liquid-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-glass-secondary cursor-pointer"
            >
              {lang === "fa" ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>

            <div className="min-w-0 text-center">
              <div className="truncate text-sm font-extrabold text-glass-primary">
                {headerTitle}
              </div>
              <div className="truncate text-[10px] font-medium text-glass-muted">
                {subtitle}
              </div>
            </div>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next Month"
              className="liquid-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-glass-secondary cursor-pointer"
            >
              {lang === "fa" ? (
                <ChevronLeft className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="mb-1 grid grid-cols-7 gap-1 text-center">
            {weekdayHeaders.map((wd, idx) => {
              const isHol =
                calendarType === "gregorian" ? idx === 0 : idx === 6;
              return (
                <div
                  key={wd + idx}
                  className={cn(
                    "py-0.5 text-[10px] font-bold",
                    isHol ? "text-rose-400" : "text-glass-muted"
                  )}
                >
                  {wd}
                </div>
              );
            })}
          </div>

          {/* Calendar Grid with Smooth Month Fade-Slide */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${calendarType}_${viewJy}_${viewJm}_${viewGy}_${viewGm}_${viewHy}_${viewHm}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-7 gap-1"
            >
              {Array.from({ length: firstOffset }).map((_, i) => (
                <div key={`e_${i}`} className="h-9" />
              ))}

              {cells.map((cell) => {
                const isSelected = selectedCell?.day === cell.day;
                const isHoliday = cell.isWeekend || cell.occasion?.holiday;

                return (
                  <motion.button
                    key={cell.day}
                    type="button"
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.86 }}
                    transition={{ type: "spring", stiffness: 500, damping: 24 }}
                    onClick={() => setSelectedCell(cell)}
                    style={
                      cell.isToday
                        ? {
                            backgroundColor: "var(--lg-accent)",
                            boxShadow:
                              "0 4px 16px -2px color-mix(in srgb, var(--lg-accent) 70%, transparent)",
                          }
                        : undefined
                    }
                    className={cn(
                      "relative flex h-9 w-full flex-col items-center justify-center rounded-full text-xs font-semibold transition-colors cursor-pointer",
                      cell.isToday
                        ? "font-extrabold text-slate-950"
                        : isSelected
                          ? "bg-white/25 ring-1 ring-white/60 text-glass-primary"
                          : isHoliday
                            ? "text-rose-400 hover:bg-white/12"
                            : "text-glass-primary hover:bg-white/12"
                    )}
                  >
                    <span>{formatDigits(cell.day, lang)}</span>
                    {cell.occasion && !cell.isToday && (
                      <span className="absolute bottom-1 h-1 w-1 rounded-full bg-amber-300" />
                    )}
                  </motion.button>
                );
              })}
            </motion.div>
          </AnimatePresence>

          {/* Selected Day Triple-Calendar Detail Strip */}
          {activeInfo && (
            <div className="mt-3 flex flex-col gap-1.5 border-t border-white/12 pt-2.5 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-1 text-glass-secondary">
                <span className="font-bold text-glass-primary">
                  {formatDigits(activeInfo.jalali.jd, lang)}{" "}
                  {lang === "fa"
                    ? JALALI_MONTHS_FA[activeInfo.jalali.jm - 1]
                    : JALALI_MONTHS_EN[activeInfo.jalali.jm - 1]}{" "}
                  {formatDigits(activeInfo.jalali.jy, lang)}
                </span>
                <span className="text-glass-muted">
                  {formatDigits(activeInfo.hijri.hd, lang)}{" "}
                  {lang === "fa"
                    ? HIJRI_MONTHS_FA[activeInfo.hijri.hm - 1]
                    : HIJRI_MONTHS_EN[activeInfo.hijri.hm - 1]}
                </span>
                <span dir="ltr" className="text-glass-muted">
                  {activeInfo.gregDate.getDate()}{" "}
                  {GREGORIAN_MONTHS_SHORT_EN[activeInfo.gregDate.getMonth()]}{" "}
                  {activeInfo.gregDate.getFullYear()}
                </span>
              </div>

              {activeInfo.occasion && (
                <div className="flex items-center gap-1.5 rounded-xl bg-white/8 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 dark:text-amber-200">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    {lang === "fa"
                      ? activeInfo.occasion.fa
                      : activeInfo.occasion.en}
                  </span>
                </div>
              )}

              <div className="mt-1 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowConverter(true)}
                  className="liquid-pill inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold text-glass-secondary cursor-pointer"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  {t.dateConverter}
                </button>

                <button
                  type="button"
                  onClick={goToday}
                  className="liquid-pill min-h-9 rounded-full px-3 text-[11px] font-bold accent-text cursor-pointer"
                >
                  {t.today}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}
