import { memo, useEffect, useState } from "react";
import {
  Calendar,
  Check,
  Clock,
  Download,
  Gauge,
  Globe,
  History,
  Lock,
  Moon,
  Move,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Unlock,
} from "lucide-react";
import { Popover } from "radix-ui";
import type {
  DesktopWidgetItem,
  DesktopWidgetType,
  WorkspaceColor,
  WorkspaceProfile,
  WorkspaceTabInfo,
} from "../types";
import {
  dateToTriple,
  GREGORIAN_MONTHS_SHORT_EN,
  JALALI_MONTHS_FA,
} from "../lib/calendarEngine";
import { fmt, getLocale } from "../lib/i18n";
import {
  downloadReleaseDirect,
  type TabOsReleaseInfo,
} from "../lib/updateChecker";
import { cn, formatDigits } from "../lib/utils";
import { getWorkspaceColorHex } from "../lib/workspaceBridge";
import { WorkspacePopover } from "./WorkspacePopover";

interface DesktopTopBarProps {
  lang: "fa" | "en";
  theme: "dark" | "light";
  editMode: boolean;
  desktopLocked: boolean;
  widgets: DesktopWidgetItem[];
  osMode: "single" | "workspace";
  workspaces: WorkspaceProfile[];
  activeWorkspace: WorkspaceProfile | null;
  groupTabs: WorkspaceTabInfo[];
  isGroupCollapsed: boolean;
  onSwitchToSingle: () => void;
  onActivateWorkspace: (ws: WorkspaceProfile) => void;
  onCreateWorkspace: (name: string, color: WorkspaceColor) => void;
  onDeleteWorkspace: (id: string) => void;
  onFocusWorkspaceTab: (tabId: number) => void;
  onCloseWorkspaceTab: (tabId: number) => void;
  onToggleCollapseGroup: () => void;
  onSaveWorkspaceTabs: () => void;
  onCloseWorkspaceGroup: () => void;
  onRefreshWorkspaceTabs: () => void;
  onToggleEditMode: () => void;
  onToggleDesktopLocked: () => void;
  onToggleWidget: (type: DesktopWidgetType) => void;
  onResetWidgets: () => void;
  onOpenCalendar: () => void;
  onOpenPalette: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onOpenStudio: () => void;
  updateInfo?: TabOsReleaseInfo | null;
}

/**
 * Clean macOS / GNOME Top OS Menu Bar:
 *  - Zero duplicates with the Bottom Dock!
 *  - Start: TabOS brand, + Widgets manager (includes Arrange Desktop & Reset), Done badge in editMode.
 *  - Center: Crisp live Date & Time pill (clicks open Triple Calendar).
 *  - End: Minimal System Tray (⌘K, Language, Theme, Settings).
 */
export const DesktopTopBar = memo(function DesktopTopBar({
  lang,
  theme,
  editMode,
  desktopLocked,
  widgets,
  osMode,
  workspaces,
  activeWorkspace,
  groupTabs,
  isGroupCollapsed,
  onSwitchToSingle,
  onActivateWorkspace,
  onCreateWorkspace,
  onDeleteWorkspace,
  onFocusWorkspaceTab,
  onCloseWorkspaceTab,
  onToggleCollapseGroup,
  onSaveWorkspaceTabs,
  onCloseWorkspaceGroup,
  onRefreshWorkspaceTabs,
  onToggleEditMode,
  onToggleDesktopLocked,
  onToggleWidget,
  onResetWidgets,
  onOpenCalendar,
  onOpenPalette,
  onToggleLang,
  onToggleTheme,
  onOpenStudio,
  updateInfo,
}: DesktopTopBarProps) {
  const loc = getLocale(lang);
  const tb = loc.topbar;
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timerId: number | undefined;
    const schedule = () => {
      if (document.hidden) return;
      const d = new Date();
      setNow(d);
      const delay = (60 - d.getSeconds()) * 1000 - d.getMilliseconds() + 60;
      timerId = window.setTimeout(schedule, Math.max(1000, delay));
    };
    const onVis = () => {
      if (document.hidden) {
        if (timerId !== undefined) {
          window.clearTimeout(timerId);
          timerId = undefined;
        }
      } else {
        schedule();
      }
    };
    schedule();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const triple = dateToTriple(now);
  const hh = formatDigits(String(now.getHours()).padStart(2, "0"), lang);
  const mm = formatDigits(String(now.getMinutes()).padStart(2, "0"), lang);
  const centerDate =
    lang === "fa"
      ? `${formatDigits(triple.jalali.jd, "fa")} ${JALALI_MONTHS_FA[triple.jalali.jm - 1]}  ·  ${hh}:${mm}`
      : `${GREGORIAN_MONTHS_SHORT_EN[triple.gregorian.gm - 1]} ${triple.gregorian.gd}  ·  ${hh}:${mm}`;

  const widgetDefs: Array<{
    type: DesktopWidgetType;
    label: string;
    icon: typeof Clock;
  }> = [
    { type: "clock", label: tb.widgetClock, icon: Clock },
    { type: "search", label: tb.widgetSearch, icon: Search },
    { type: "ai-search", label: tb.widgetAiSearch, icon: Sparkles },
    { type: "web-search", label: tb.widgetWebSearch, icon: Globe },
    { type: "calendar", label: tb.widgetCalendar, icon: Calendar },
    { type: "activity", label: tb.widgetActivity, icon: History },
    { type: "speedtest", label: tb.widgetSpeedtest, icon: Gauge },
  ];

  const activeWsHex =
    osMode === "workspace" && activeWorkspace
      ? getWorkspaceColorHex(activeWorkspace.color)
      : null;

  return (
    <header
      style={
        activeWsHex
          ? { boxShadow: `inset 0 2px 0 0 ${activeWsHex}` }
          : undefined
      }
      className="fixed inset-x-0 top-0 z-40 flex h-11 select-none items-center justify-between border-b border-black/8 bg-white/55 px-3 text-xs backdrop-blur-2xl transition-colors dark:border-white/10 dark:bg-black/32 sm:px-4"
    >
      {/* Start: Brand, Workspace Mode Switcher & Widgets Menu */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onOpenPalette}
          title={loc.brandTooltip}
          className="flex h-8 items-center gap-2 rounded-full px-2 font-bold tracking-tight text-glass-primary transition-all duration-150 hover:bg-black/6 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 dark:hover:bg-white/12 cursor-pointer"
        >
          <img
            src="./icons/icon48.png"
            alt="TabOS"
            className="h-5 w-5 rounded-[5px] shadow-sm"
          />
          <span className="hidden sm:inline">{loc.appTitle}</span>
        </button>

        {/* Single Tab / Chrome Tab Group Workspace Switcher */}
        <WorkspacePopover
          lang={lang}
          osMode={osMode}
          workspaces={workspaces}
          activeWorkspace={activeWorkspace}
          groupTabs={groupTabs}
          isGroupCollapsed={isGroupCollapsed}
          onSwitchToSingle={onSwitchToSingle}
          onActivateWorkspace={onActivateWorkspace}
          onCreateWorkspace={onCreateWorkspace}
          onDeleteWorkspace={onDeleteWorkspace}
          onFocusTab={onFocusWorkspaceTab}
          onCloseTab={onCloseWorkspaceTab}
          onToggleCollapseGroup={onToggleCollapseGroup}
          onSaveTabs={onSaveWorkspaceTabs}
          onCloseGroup={onCloseWorkspaceGroup}
          onRefreshTabs={onRefreshWorkspaceTabs}
        />

        {/* Widgets & Layout Popover */}
        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              className="flex h-8 items-center gap-1.5 rounded-full px-2.5 font-semibold text-glass-secondary transition-all duration-150 hover:bg-black/6 hover:text-glass-primary active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 dark:hover:bg-white/10 cursor-pointer"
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
              className="liquid-glass-modal z-50 w-64 rounded-[22px] p-2.5 text-glass-primary shadow-2xl outline-none"
            >
              <div className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-glass-muted">
                {tb.widgetsTitle}
              </div>

              <div className="flex flex-col gap-0.5">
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
                        "flex min-h-9 items-center justify-between rounded-xl px-2.5 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "bg-white/16 text-glass-primary"
                          : "text-glass-muted hover:bg-white/10 hover:text-glass-primary"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5 accent-text" />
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
                onClick={onToggleDesktopLocked}
                className="hidden min-h-9 w-full items-center gap-2 rounded-xl px-2.5 text-xs font-semibold text-glass-secondary transition-colors hover:bg-white/10 hover:text-glass-primary md:flex cursor-pointer"
              >
                {desktopLocked ? (
                  <Unlock className="h-3.5 w-3.5 text-amber-400" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-sky-400" />
                )}
                {desktopLocked ? tb.unlockLayout : tb.lockLayout}
              </button>

              <button
                type="button"
                onClick={onToggleEditMode}
                className="hidden min-h-9 w-full items-center gap-2 rounded-xl px-2.5 text-xs font-semibold text-glass-secondary transition-colors hover:bg-white/10 hover:text-glass-primary md:flex cursor-pointer"
              >
                <Move className="h-3.5 w-3.5 text-emerald-400" />
                {editMode ? tb.doneEditing : tb.editDesktop}
              </button>

              <button
                type="button"
                onClick={onResetWidgets}
                className="flex min-h-9 w-full items-center gap-2 rounded-xl px-2.5 text-xs font-semibold text-glass-muted transition-colors hover:bg-white/10 hover:text-glass-primary cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {tb.resetWidgets}
              </button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        {/* Contextual Done pill — appears ONLY when actively arranging desktop */}
        {editMode && (
          <button
            type="button"
            onClick={onToggleEditMode}
            className="hidden h-7 items-center gap-1.5 rounded-full bg-emerald-500/22 px-3 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/45 transition-all hover:bg-emerald-500/30 active:scale-95 md:inline-flex cursor-pointer"
          >
            <Check className="h-3 w-3" />
            <span>{tb.doneEditing}</span>
          </button>
        )}
      </div>

      {/* Center: Live Date & Time Pill (true mathematical viewport center!) */}
      <button
        type="button"
        onClick={onOpenCalendar}
        className="absolute left-1/2 hidden h-8 -translate-x-1/2 items-center rounded-full px-3 text-xs font-semibold tabular-nums text-glass-primary transition-all duration-150 hover:bg-black/6 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 dark:hover:bg-white/12 md:inline-flex cursor-pointer"
      >
        {centerDate}
      </button>

      {/* End: Minimal System Tray (zero overlap with Bottom Dock) */}
      <div className="flex items-center gap-0.5 sm:gap-1">
        {updateInfo?.hasUpdate && (
          <button
            type="button"
            onClick={() => downloadReleaseDirect(updateInfo.downloadUrl)}
            title={fmt(loc.studio.downloadUpdateBtn, {
              version: updateInfo.latestVersion,
            })}
            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 text-[11px] font-bold text-emerald-300 transition-all hover:bg-emerald-500/30 active:scale-95 cursor-pointer"
          >
            <Download className="h-3 w-3" />
            <span>
              {fmt(loc.studio.updatePill, {
                version: updateInfo.latestVersion,
              })}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={onToggleDesktopLocked}
          title={desktopLocked ? tb.unlockLayout : tb.lockLayout}
          aria-label={desktopLocked ? tb.unlockLayout : tb.lockLayout}
          className={cn(
            "hidden h-8 w-8 items-center justify-center rounded-full transition-all duration-150 active:scale-90 md:flex cursor-pointer",
            desktopLocked
              ? "text-glass-muted hover:bg-black/6 hover:text-glass-primary dark:hover:bg-white/12"
              : "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/35 hover:bg-amber-500/25"
          )}
        >
          {desktopLocked ? (
            <Lock className="h-3.5 w-3.5" />
          ) : (
            <Unlock className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenPalette}
          dir="ltr"
          title={loc.dock.commandPalette}
          className="hidden h-7 items-center rounded-full border border-black/10 bg-black/5 px-2.5 font-mono text-[11px] font-semibold text-glass-secondary transition-all duration-150 hover:bg-black/10 hover:text-glass-primary active:scale-95 dark:border-white/12 dark:bg-white/6 dark:hover:bg-white/14 sm:inline-flex cursor-pointer"
        >
          ⌘K
        </button>

        <button
          type="button"
          onClick={onToggleLang}
          title={loc.dock.switchLang}
          className="flex h-8 items-center gap-1 rounded-full px-2 text-[11px] font-bold text-glass-secondary transition-all duration-150 hover:bg-black/6 hover:text-glass-primary active:scale-95 dark:hover:bg-white/12 cursor-pointer"
        >
          <Globe className="h-3.5 w-3.5 accent-text" />
          <span>{lang === "fa" ? "EN" : "فا"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === "dark" ? loc.dock.themeLight : loc.dock.themeDark}
          aria-label={
            theme === "dark" ? loc.dock.themeLight : loc.dock.themeDark
          }
          className="flex h-8 w-8 items-center justify-center rounded-full text-glass-secondary transition-all duration-150 hover:bg-black/6 hover:text-glass-primary active:scale-90 dark:hover:bg-white/12 cursor-pointer"
        >
          {theme === "dark" ? (
            <Sun className="h-3.5 w-3.5 text-amber-300" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-indigo-500" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenStudio}
          title={loc.dock.studio}
          aria-label={loc.dock.studio}
          className="flex h-8 w-8 items-center justify-center rounded-full text-glass-secondary transition-all duration-150 hover:bg-black/6 hover:text-glass-primary active:scale-90 dark:hover:bg-white/12 cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
});
