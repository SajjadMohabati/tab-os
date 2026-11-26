import { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  Clock,
  Code2,
  Command,
  Globe,
  History,
  LayoutGrid,
  Moon,
  Move,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
  Timer,
} from "lucide-react";
import { Popover } from "radix-ui";
import type { DesktopWidgetItem, DesktopWidgetType } from "../types";
import {
  dateToTriple,
  GREGORIAN_MONTHS_SHORT_EN,
  JALALI_MONTHS_FA,
} from "../lib/calendarEngine";
import { getLocale } from "../lib/i18n";
import { cn, formatDigits } from "../lib/utils";

interface DesktopTopBarProps {
  lang: "fa" | "en";
  theme: "dark" | "light";
  isOverviewOpen: boolean;
  isSyncing: boolean;
  editMode: boolean;
  widgets: DesktopWidgetItem[];
  onToggleOverview: () => void;
  onToggleEditMode: () => void;
  onToggleWidget: (type: DesktopWidgetType) => void;
  onResetWidgets: () => void;
  onOpenCalendar: () => void;
  onOpenPalette: () => void;
  onOpenDevTools: () => void;
  onToggleFocus: () => void;
  onSyncChrome: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onOpenStudio: () => void;
}

export function DesktopTopBar({
  lang,
  theme,
  isOverviewOpen,
  isSyncing,
  editMode,
  widgets,
  onToggleOverview,
  onToggleEditMode,
  onToggleWidget,
  onResetWidgets,
  onOpenCalendar,
  onOpenPalette,
  onOpenDevTools,
  onToggleFocus,
  onSyncChrome,
  onToggleLang,
  onToggleTheme,
  onOpenStudio,
}: DesktopTopBarProps) {
  const loc = getLocale(lang);
  const tb = loc.topbar;
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(id);
  }, []);

  const triple = dateToTriple(now);
  const hh = formatDigits(String(now.getHours()).padStart(2, "0"), lang);
  const mm = formatDigits(String(now.getMinutes()).padStart(2, "0"), lang);
  const centerDate =
    lang === "fa"
      ? `${formatDigits(triple.jalali.jd, "fa")} ${JALALI_MONTHS_FA[triple.jalali.jm - 1]}  •  ${hh}:${mm}`
      : `${GREGORIAN_MONTHS_SHORT_EN[triple.gregorian.gm - 1]} ${triple.gregorian.gd}  •  ${hh}:${mm}`;

  const widgetDefs: Array<{
    type: DesktopWidgetType;
    label: string;
    icon: typeof Clock;
  }> = [
    { type: "clock", label: tb.widgetClock, icon: Clock },
    { type: "search", label: tb.widgetSearch, icon: Search },
    { type: "calendar", label: tb.widgetCalendar, icon: Calendar },
    { type: "activity", label: tb.widgetActivity, icon: History },
  ];

  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-11 items-center justify-between border-b border-white/10 bg-black/25 px-3 text-xs backdrop-blur-2xl dark:bg-black/35 sm:px-4">
      {/* Start: OS Menu, Apps Overview & Widgets Manager */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenPalette}
          title={loc.brandTooltip}
          className="flex h-8 items-center gap-2 rounded-full px-2 font-bold text-glass-primary transition-colors hover:bg-white/12 cursor-pointer"
        >
          <img
            src="./icons/icon48.png"
            alt="TabOS"
            className="h-5 w-5 rounded-[5px] shadow-sm"
          />
          <span className="hidden sm:inline">{loc.appTitle}</span>
        </button>

        <button
          type="button"
          onClick={onToggleOverview}
          className={cn(
            "flex h-8 items-center gap-1.5 rounded-full px-2.5 font-semibold transition-colors cursor-pointer",
            isOverviewOpen
              ? "bg-white/20 text-glass-primary"
              : "text-glass-secondary hover:bg-white/10 hover:text-glass-primary"
          )}
        >
          <LayoutGrid className="h-3.5 w-3.5 accent-text" />
          <span>{tb.appsBtn}</span>
        </button>

        {/* Widgets Popover (+ Add/Remove Widgets & Arrange Mode) */}
        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              className="flex h-8 items-center gap-1.5 rounded-full px-2.5 font-semibold text-glass-secondary transition-colors hover:bg-white/10 hover:text-glass-primary cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 accent-text" />
              <span>{tb.widgetsBtn}</span>
            </button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              sideOffset={8}
              align="start"
              dir={lang === "fa" ? "rtl" : "ltr"}
              className="liquid-glass-modal z-50 w-64 rounded-[22px] p-3 text-glass-primary shadow-2xl outline-none"
            >
              <div className="mb-2 px-1 text-xs font-extrabold text-glass-secondary">
                {tb.widgetsTitle}
              </div>

              <div className="flex flex-col gap-1">
                {widgetDefs.map((w) => {
                  const Icon = w.icon;
                  const active = Boolean(
                    widgets.find((item) => item.type === w.type)?.enabled
                  );
                  return (
                    <button
                      key={w.type}
                      type="button"
                      onClick={() => onToggleWidget(w.type)}
                      className={cn(
                        "flex min-h-10 items-center justify-between rounded-xl px-3 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "bg-white/18 text-glass-primary"
                          : "text-glass-muted hover:bg-white/10 hover:text-glass-primary"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-4 w-4 accent-text" />
                        {w.label}
                      </span>
                      {active && <Check className="h-3.5 w-3.5 accent-text" />}
                    </button>
                  );
                })}
              </div>

              <div className="my-2 h-px bg-white/12" />

              <button
                type="button"
                onClick={onResetWidgets}
                className="flex min-h-9 w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-glass-muted hover:bg-white/10 hover:text-glass-primary cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {tb.resetWidgets}
              </button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        {/* Arrange Desktop Toggle */}
        <button
          type="button"
          onClick={onToggleEditMode}
          className={cn(
            "hidden h-8 items-center gap-1.5 rounded-full px-2.5 font-semibold transition-colors md:inline-flex cursor-pointer",
            editMode
              ? "bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/50"
              : "text-glass-secondary hover:bg-white/10 hover:text-glass-primary"
          )}
        >
          <Move className="h-3.5 w-3.5" />
          <span>{editMode ? tb.doneEditing : tb.editDesktop}</span>
        </button>
      </div>

      {/* Center: GNOME-style Date & Time Pill */}
      <button
        type="button"
        onClick={onOpenCalendar}
        className="hidden h-8 items-center rounded-full px-3 text-xs font-bold text-glass-primary transition-colors hover:bg-white/12 md:inline-flex cursor-pointer"
      >
        {centerDate}
      </button>

      {/* End: System Tray */}
      <div className="flex items-center gap-0.5 sm:gap-1">
        <button
          type="button"
          onClick={onOpenPalette}
          title={loc.dock.commandPalette}
          className="flex h-8 w-8 items-center justify-center rounded-full text-glass-secondary hover:bg-white/12 hover:text-glass-primary cursor-pointer"
        >
          <Command className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenDevTools}
          title={loc.dock.devTools}
          className="flex h-8 w-8 items-center justify-center rounded-full text-glass-secondary hover:bg-white/12 hover:text-glass-primary cursor-pointer"
        >
          <Code2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleFocus}
          title={loc.dock.focusTimer}
          className="hidden h-8 w-8 items-center justify-center rounded-full text-glass-secondary hover:bg-white/12 hover:text-glass-primary sm:flex cursor-pointer"
        >
          <Timer className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onSyncChrome}
          title={loc.dock.syncChrome}
          className="flex h-8 w-8 items-center justify-center rounded-full text-glass-secondary hover:bg-white/12 hover:text-glass-primary cursor-pointer"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", isSyncing && "animate-spin accent-text")} />
        </button>

        <button
          type="button"
          onClick={onToggleLang}
          title={loc.dock.switchLang}
          className="flex h-8 items-center gap-1 rounded-full px-2 text-[11px] font-extrabold text-glass-secondary hover:bg-white/12 hover:text-glass-primary cursor-pointer"
        >
          <Globe className="h-3.5 w-3.5 accent-text" />
          <span>{lang === "fa" ? "EN" : "فا"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === "dark" ? loc.dock.themeLight : loc.dock.themeDark}
          className="flex h-8 w-8 items-center justify-center rounded-full text-glass-secondary hover:bg-white/12 hover:text-glass-primary cursor-pointer"
        >
          {theme === "dark" ? (
            <Sun className="h-3.5 w-3.5 text-amber-300" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-indigo-400" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenStudio}
          title={loc.dock.studio}
          className="flex h-8 w-8 items-center justify-center rounded-full text-glass-secondary hover:bg-white/12 hover:text-glass-primary cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
