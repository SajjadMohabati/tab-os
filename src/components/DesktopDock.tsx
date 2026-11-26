import {
  Calendar,
  Code2,
  FolderTree,
  History,
  LayoutGrid,
  Timer,
} from "lucide-react";
import { motion } from "motion/react";
import type { BookmarkNode } from "../types";
import { openBookmarkUrl } from "../lib/chromeBridge";
import { getLocale } from "../lib/i18n";
import { cn } from "../lib/utils";
import { BookmarkIcon } from "./BookmarkIcon";

interface DesktopDockProps {
  lang: "fa" | "en";
  pinnedBookmarks: BookmarkNode[];
  isOverviewOpen: boolean;
  calendarOpen: boolean;
  activityOpen: boolean;
  treeOpen: boolean;
  devToolsOpen: boolean;
  focusOpen: boolean;
  onToggleOverview: () => void;
  onOpenFolderShortcut: (folderId: string) => void;
  onToggleDevTools: () => void;
  onToggleCalendar: () => void;
  onToggleActivity: () => void;
  onToggleTree: () => void;
  onToggleFocus: () => void;
}

const SPRING = { type: "spring" as const, stiffness: 460, damping: 26 };

export function DesktopDock({
  lang,
  pinnedBookmarks,
  isOverviewOpen,
  calendarOpen,
  activityOpen,
  treeOpen,
  devToolsOpen,
  focusOpen,
  onToggleOverview,
  onOpenFolderShortcut,
  onToggleDevTools,
  onToggleCalendar,
  onToggleActivity,
  onToggleTree,
  onToggleFocus,
}: DesktopDockProps) {
  const t = getLocale(lang);

  // Pure launchable apps & tools — zero overlap with Top Bar system controls!
  const systemApps = [
    {
      id: "devtools",
      icon: Code2,
      label: t.dock.devTools,
      active: devToolsOpen,
      onClick: onToggleDevTools,
    },
    {
      id: "calendar",
      icon: Calendar,
      label: t.dock.calendar,
      active: calendarOpen,
      onClick: onToggleCalendar,
    },
    {
      id: "history",
      icon: History,
      label: t.dock.historyAndTabs,
      active: activityOpen,
      onClick: onToggleActivity,
    },
    {
      id: "tree",
      icon: FolderTree,
      label: t.dock.folderTree,
      active: treeOpen,
      onClick: onToggleTree,
    },
    {
      id: "focus",
      icon: Timer,
      label: t.dock.focusTimer,
      active: focusOpen,
      onClick: onToggleFocus,
    },
  ];

  return (
    <motion.nav
      aria-label={t.dock.ariaLabel}
      initial={{ opacity: 0, y: 22, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className="liquid-glass fixed bottom-3.5 left-1/2 z-40 flex max-w-[calc(100vw-16px)] -translate-x-1/2 select-none items-center gap-1.5 overflow-x-auto rounded-[24px] px-2.5 py-2 sm:overflow-visible"
    >
      {/* GNOME / macOS Launchpad App Drawer */}
      <motion.button
        type="button"
        title={isOverviewOpen ? t.dock.backToDesktop : t.dock.showApps}
        aria-label={isOverviewOpen ? t.dock.backToDesktop : t.dock.showApps}
        onClick={onToggleOverview}
        whileHover={{ y: -6, scale: 1.16 }}
        whileTap={{ scale: 0.9 }}
        transition={SPRING}
        className={cn(
          "group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer",
          isOverviewOpen
            ? "bg-white/24 text-glass-primary shadow-sm ring-1 ring-white/40"
            : "bg-white/10 text-glass-primary hover:bg-white/20"
        )}
      >
        <LayoutGrid className="h-5 w-5 accent-text" />
        {isOverviewOpen && (
          <motion.span
            layoutId="dock-active-overview"
            style={{ backgroundColor: "var(--lg-accent)" }}
            className="absolute -bottom-1 h-1 w-2.5 rounded-full shadow-[0_0_8px_var(--lg-accent)]"
          />
        )}
        <span className="pointer-events-none absolute -top-10 left-1/2 hidden -translate-x-1/2 translate-y-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-slate-950/92 px-2.5 py-1 text-[10px] font-semibold text-white opacity-0 shadow-xl backdrop-blur-md transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100 sm:block">
          {isOverviewOpen ? t.dock.backToDesktop : t.dock.showApps}
        </span>
      </motion.button>

      {/* Pinned Bookmarks / Apps directly on the Bottom OS Dock */}
      {pinnedBookmarks.length > 0 && (
        <>
          <div className="mx-0.5 h-6 w-px shrink-0 bg-white/16" />
          {pinnedBookmarks.slice(0, 8).map((node) => (
            <motion.button
              key={node.id}
              type="button"
              title={node.title}
              aria-label={node.title}
              onClick={(e) => {
                if (node.type === "folder") {
                  onOpenFolderShortcut(node.id);
                } else if (node.url) {
                  openBookmarkUrl(node.url, e.metaKey || e.ctrlKey);
                }
              }}
              whileHover={{ y: -7, scale: 1.18 }}
              whileTap={{ scale: 0.9 }}
              transition={SPRING}
              className="group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer"
            >
              <BookmarkIcon
                title={node.title}
                url={node.url}
                iconDataUrl={node.iconDataUrl}
                fallbackPreset={node.fallbackPreset}
                size="sm"
                className="h-10 w-10 rounded-[14px]"
              />
              <span className="pointer-events-none absolute -top-10 left-1/2 hidden max-w-[200px] -translate-x-1/2 translate-y-1.5 truncate rounded-xl border border-white/20 bg-slate-950/92 px-2.5 py-1 text-[10px] font-semibold text-white opacity-0 shadow-xl backdrop-blur-md transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100 sm:block">
                {node.title}
              </span>
            </motion.button>
          ))}
        </>
      )}

      <div className="mx-0.5 h-6 w-px shrink-0 bg-white/16" />

      {/* Core OS Tools */}
      {systemApps.map((item) => {
        const Icon = item.icon;
        return (
          <motion.button
            key={item.id}
            type="button"
            title={item.label}
            aria-label={item.label}
            onClick={item.onClick}
            whileHover={{ y: -6, scale: 1.16 }}
            whileTap={{ scale: 0.9 }}
            transition={SPRING}
            className={cn(
              "group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer",
              item.active
                ? "bg-white/22 text-glass-primary shadow-sm ring-1 ring-white/40"
                : "text-glass-secondary hover:bg-white/12 hover:text-glass-primary"
            )}
          >
            <Icon className={cn("h-5 w-5", item.active && "accent-text")} />
            {item.active && (
              <span
                style={{ backgroundColor: "var(--lg-accent)" }}
                className="absolute -bottom-1 h-1 w-1.5 rounded-full shadow-[0_0_8px_var(--lg-accent)]"
              />
            )}
            <span className="pointer-events-none absolute -top-10 left-1/2 hidden -translate-x-1/2 translate-y-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-slate-950/92 px-2.5 py-1 text-[10px] font-semibold text-white opacity-0 shadow-xl backdrop-blur-md transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100 sm:block">
              {item.label}
            </span>
          </motion.button>
        );
      })}
    </motion.nav>
  );
}
