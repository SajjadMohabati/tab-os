import { memo, useEffect, useRef, useState } from "react";
import { Folder, Globe, LayoutGrid, X } from "lucide-react";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import type {
  BookmarkNode,
  DesktopWindowInstance,
  DockConfig,
  NativeAppId,
} from "../types";
import { openBookmarkUrl } from "../lib/chromeBridge";
import { getLocale } from "../lib/i18n";
import {
  analyzeIconBackdrop,
  getCachedIconBackdrop,
  type IconBackdropResult,
} from "../lib/iconBackdrop";
import { getNativeAppDef } from "../lib/systemFolders";
import { cn } from "../lib/utils";
import { BookmarkIcon } from "./BookmarkIcon";
import { NativeAppIcon } from "./NativeAppIcon";

interface DesktopDockProps {
  lang: "fa" | "en";
  dockConfig: DockConfig;
  pinnedBookmarks: BookmarkNode[];
  openWindows: DesktopWindowInstance[];
  isOverviewOpen: boolean;
  activeNativeApps: Set<NativeAppId>;
  onToggleOverview: () => void;
  onOpenFolderShortcut: (folderId: string) => void;
  onCommitPinnedOrder: (orderedIds: string[]) => void;
  onPinToDock: (nodeId: string, beforeTargetId?: string) => void;
  onUnpinFromDock: (nodeId: string) => void;
  onOpenNativeApp: (appId: NativeAppId) => void;
  onFocusWindow: (winId: string) => void;
  onCloseWindow: (winId: string) => void;
  onContextMenuBookmark?: (e: React.MouseEvent, node: BookmarkNode) => void;
  onContextMenuNativeApp?: (e: React.MouseEvent, appId: NativeAppId) => void;
  onContextMenuWindow?: (e: React.MouseEvent, win: DesktopWindowInstance) => void;
}

const WAVE_DISTANCE = 148;
const SPRING_CONFIG = { mass: 0.24, stiffness: 170, damping: 19 };

interface DockTileWrapperProps {
  mouseX: MotionValue<number>;
  baseSize: number;
  maxSize: number;
  showLabel: boolean;
  label: string;
  active?: boolean;
  draggable?: boolean;
  isDraggingSelf?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onContextMenu?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onDragStart?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrag?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (e: React.DragEvent<HTMLDivElement>) => void;
  children: React.ReactNode;
}

const LAYOUT_SPRING = {
  type: "spring" as const,
  stiffness: 280,
  damping: 26,
  mass: 0.7,
};

function DockTile({
  mouseX,
  baseSize,
  maxSize,
  showLabel,
  label,
  active,
  draggable,
  isDraggingSelf,
  onClick,
  onContextMenu,
  onDragStart,
  onDrag,
  onDragOver,
  onDrop,
  onDragEnd,
  children,
}: DockTileWrapperProps) {
  const ref = useRef<HTMLDivElement>(null);

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect();
    if (!bounds || val === Infinity) return Infinity;
    return val - (bounds.x + bounds.width / 2);
  });

  const targetSize = useTransform(
    distance,
    [-WAVE_DISTANCE, 0, WAVE_DISTANCE],
    [baseSize, maxSize, baseSize]
  );
  const size = useSpring(targetSize, SPRING_CONFIG);

  return (
    <motion.div
      layout="position"
      transition={LAYOUT_SPRING}
      className="group relative flex shrink-0 flex-col items-center justify-end pb-1.5"
    >
      <div
        ref={ref}
        draggable={draggable}
        onDragStart={onDragStart}
        onDrag={onDrag}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
        className={cn(
          "relative flex flex-col items-center justify-end transition-opacity duration-200",
          isDraggingSelf && "opacity-35 scale-90"
        )}
      >
        {showLabel && !isDraggingSelf && (
          <span className="pointer-events-none absolute -top-9 left-1/2 z-50 hidden max-w-[200px] -translate-x-1/2 translate-y-1.5 truncate whitespace-nowrap rounded-lg border border-white/18 bg-slate-950/92 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-xl backdrop-blur-md transition-all duration-250 ease-out group-hover:translate-y-0 group-hover:opacity-100 sm:block">
            {label}
          </span>
        )}

        <motion.button
          type="button"
          aria-label={label}
          onClick={onClick}
          onContextMenu={onContextMenu}
          style={{ width: size, height: size }}
          whileTap={{ scale: 0.9 }}
          className="relative flex items-center justify-center overflow-hidden rounded-[22%] shadow-[0_6px_16px_-4px_rgba(0,0,0,0.48),inset_0_1px_0.5px_rgba(255,255,255,0.38)] transition-[box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 cursor-pointer"
        >
          {children}
        </motion.button>

        {/* Authentic macOS Running Indicator Dot (cleanly spaced below tile!) */}
        <span
          aria-hidden
          style={
            active
              ? {
                  backgroundColor: "var(--lg-accent)",
                  boxShadow: "0 0 8px var(--lg-accent)",
                }
              : undefined
          }
          className={cn(
            "mt-1 h-1 w-1 rounded-full transition-all duration-250",
            active ? "scale-100 opacity-100" : "scale-0 opacity-0"
          )}
        />
      </div>
    </motion.div>
  );
}

/**
 * Uniform macOS Squircle Renderer for Pinned Bookmarks:
 *  - Detects via offscreen canvas whether the icon already has a full-bleed background.
 *  - If transparent (e.g. Gemini, ChatGPT, Telegram), automatically places it on a
 *    high-contrast Apple Ceramic White or Sleek Obsidian tile so zero color clashes occur!
 */
function UniformDockBookmarkIcon({ node }: { node: BookmarkNode }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [analysis, setAnalysis] = useState<IconBackdropResult | null>(() =>
    getCachedIconBackdrop(node.iconDataUrl)
  );

  useEffect(() => {
    setImgFailed(false);
    if (!node.iconDataUrl) {
      setAnalysis(null);
      return;
    }
    const cached = getCachedIconBackdrop(node.iconDataUrl);
    if (cached) {
      setAnalysis(cached);
      return;
    }
    let cancelled = false;
    analyzeIconBackdrop(node.iconDataUrl).then((res) => {
      if (!cancelled) setAnalysis(res);
    });
    return () => {
      cancelled = true;
    };
  }, [node.iconDataUrl]);

  if (node.type === "folder") {
    return (
      <div
        style={{
          background:
            "linear-gradient(180deg, rgba(56,189,248,0.28) 0%, rgba(15,23,42,0.88) 100%)",
        }}
        className="flex h-full w-full items-center justify-center"
      >
        <Folder
          className="h-[54%] w-[54%] drop-shadow"
          style={{ color: node.accentColor || "#38bdf8" }}
        />
      </div>
    );
  }

  if (node.iconDataUrl && !imgFailed) {
    const hasBg = analysis?.hasBackground ?? false;
    const backdrop =
      analysis?.backdrop || "linear-gradient(180deg, #ffffff 0%, #edf1f7 100%)";

    return (
      <div
        style={{ background: hasBg ? "transparent" : backdrop }}
        className={cn(
          "flex h-full w-full items-center justify-center",
          hasBg ? "p-0" : "p-[15%]"
        )}
      >
        <img
          src={node.iconDataUrl}
          alt={node.title}
          draggable={false}
          onError={() => setImgFailed(true)}
          className={cn(
            "h-full w-full select-none",
            hasBg ? "object-cover" : "object-contain"
          )}
        />
      </div>
    );
  }

  return (
    <BookmarkIcon
      title={node.title}
      url={node.url}
      fallbackPreset={node.fallbackPreset}
      size="md"
      className="h-full w-full rounded-none border-0"
    />
  );
}

export const DesktopDock = memo(function DesktopDock({
  lang,
  dockConfig,
  pinnedBookmarks,
  openWindows,
  isOverviewOpen,
  activeNativeApps,
  onToggleOverview,
  onOpenFolderShortcut,
  onCommitPinnedOrder,
  onPinToDock,
  onUnpinFromDock,
  onOpenNativeApp,
  onFocusWindow,
  onCloseWindow,
  onContextMenuBookmark,
  onContextMenuNativeApp,
  onContextMenuWindow,
}: DesktopDockProps) {
  const t = getLocale(lang);
  const mouseX = useMotionValue(Infinity);
  const navRef = useRef<HTMLElement>(null);
  const lastSwapAtRef = useRef<number>(0);
  const [livePinned, setLivePinned] = useState<BookmarkNode[]>(pinnedBookmarks);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [externalDragOver, setExternalDragOver] = useState(false);
  const [dragOutHint, setDragOutHint] = useState(false);
  const [viewportW, setViewportW] = useState(() => window.innerWidth);

  useEffect(() => {
    const onResize = () => setViewportW(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const systemApps = dockConfig.pinnedSystemApps || [];
  const windowTray = openWindows.filter(
    (w) =>
      w.kind === "web" ||
      (w.nativeAppId && !systemApps.includes(w.nativeAppId))
  );

  // Shrink tiles so every pinned item stays inside the glass shelf instead of
  // overflowing it (where it ends up off-screen or stacked behind others).
  const tileCount = 1 + livePinned.length + systemApps.length + windowTray.length;
  const separatorCount =
    (livePinned.length > 0 ? 1 : 0) +
    (systemApps.length > 0 ? 1 : 0) +
    (windowTray.length > 0 ? 1 : 0);
  const FLEX_GAP = 8;
  const usableW = viewportW - 48;
  const fitSize = Math.floor(
    (usableW - (tileCount + separatorCount - 1) * FLEX_GAP - separatorCount) /
      tileCount
  );
  const baseSize = Math.max(
    24,
    Math.min(dockConfig.iconSize || 44, fitSize)
  );
  const maxSize = dockConfig.magnification
    ? Math.round(baseSize * (dockConfig.magnificationScale || 1.5))
    : baseSize;
  const showLabels = dockConfig.showLabels ?? true;
  const dockHeight = baseSize + 22;

  // Keep livePinned synced with props when not actively dragging
  useEffect(() => {
    if (!draggedId) {
      setLivePinned(pinnedBookmarks);
    }
  }, [pinnedBookmarks, draggedId]);

  const swapLiveItems = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const now = Date.now();
    if (now - lastSwapAtRef.current < 120) return;
    lastSwapAtRef.current = now;

    setLivePinned((prev) => {
      const fromIdx = prev.findIndex((item) => item.id === sourceId);
      const toIdx = prev.findIndex((item) => item.id === targetId);
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const pinnedIdSet = new Set(pinnedBookmarks.map((b) => b.id));

  return (
    <motion.nav
      ref={navRef}
      aria-label={t.dock.ariaLabel}
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
      style={{ height: dockHeight }}
      onMouseMove={(e) => {
        if (dockConfig.magnification) mouseX.set(e.clientX);
      }}
      onMouseLeave={() => mouseX.set(Infinity)}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (!draggedId) {
          setExternalDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!navRef.current?.contains(e.relatedTarget as Node | null)) {
          setExternalDragOver(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        const droppedId = draggedId || e.dataTransfer.getData("text/plain");
        setExternalDragOver(false);
        setDragOutHint(false);
        if (droppedId) {
          if (pinnedIdSet.has(droppedId)) {
            onCommitPinnedOrder(livePinned.map((b) => b.id));
          } else {
            onPinToDock(droppedId);
          }
        }
        setDraggedId(null);
      }}
      className="fixed bottom-3 left-1/2 z-40 flex max-w-[calc(100vw-16px)] -translate-x-1/2 select-none items-end px-3 pt-2 pb-0.5"
    >
      {/* Glass Dock Shelf sits strictly BEHIND icons (z-0) so magnified tiles rise cleanly in front of the top rim! */}
      <div
        aria-hidden
        className={cn(
          "liquid-glass pointer-events-none absolute inset-0 z-0 rounded-[24px] transition-shadow duration-250",
          externalDragOver &&
            "ring-2 ring-sky-400/80 shadow-[0_0_28px_rgba(56,189,248,0.4)]"
        )}
      />

      {/* macOS-style Drag-Out-To-Remove floating hint */}
      {dragOutHint && (
        <div className="pointer-events-none absolute -top-12 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border border-rose-400/40 bg-rose-950/90 px-3 py-1 text-[11px] font-bold text-rose-200 shadow-xl backdrop-blur-md">
          {t.bookmarks.unpin}
        </div>
      )}

      {/* Dock Icons Layer (z-10, always above glass rim!) */}
      <div className="relative z-10 flex items-end gap-2 overflow-x-auto sm:overflow-visible">
        {/* Launchpad / App Drawer Tile */}
        <DockTile
          mouseX={mouseX}
          baseSize={baseSize}
          maxSize={maxSize}
          showLabel={showLabels}
          label={isOverviewOpen ? t.dock.backToDesktop : t.dock.showApps}
          active={isOverviewOpen}
          onClick={onToggleOverview}
        >
          <div
            style={{
              background: "linear-gradient(180deg, #1e293b 0%, #0b1120 100%)",
            }}
            className="flex h-full w-full items-center justify-center"
          >
            <LayoutGrid className="h-[52%] w-[52%] text-sky-400 drop-shadow-[0_0_8px_rgba(56,189,248,0.55)]" />
          </div>
        </DockTile>

        {/* Pinned Bookmarks / Apps (Live Apple macOS Parting & Reordering + Drag Out to Unpin!) */}
        {livePinned.length > 0 && (
          <>
            <div className="mb-3.5 h-7 w-px shrink-0 bg-white/16" />
            {livePinned.map((node) => (
              <DockTile
                key={node.id}
                mouseX={mouseX}
                baseSize={baseSize}
                maxSize={maxSize}
                showLabel={showLabels}
                label={node.title}
                draggable
                isDraggingSelf={draggedId === node.id}
                onDragStart={(e) => {
                  setDraggedId(node.id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", node.id);
                  mouseX.set(Infinity);
                }}
                onDrag={(e) => {
                  const rect = navRef.current?.getBoundingClientRect();
                  if (rect && e.clientY > 0) {
                    setDragOutHint(e.clientY < rect.top - 48);
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = "move";
                  if (draggedId && draggedId !== node.id) {
                    swapLiveItems(draggedId, node.id);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const sourceId =
                    draggedId || e.dataTransfer.getData("text/plain");
                  if (sourceId) {
                    if (pinnedIdSet.has(sourceId)) {
                      onCommitPinnedOrder(livePinned.map((b) => b.id));
                    } else {
                      onPinToDock(sourceId, node.id);
                    }
                  }
                  setDraggedId(null);
                  setExternalDragOver(false);
                  setDragOutHint(false);
                }}
                onDragEnd={(e) => {
                  const rect = navRef.current?.getBoundingClientRect();
                  const clientY = e.clientY;
                  if (rect && clientY > 0 && clientY < rect.top - 48) {
                    onUnpinFromDock(node.id);
                  } else if (draggedId) {
                    onCommitPinnedOrder(livePinned.map((b) => b.id));
                  }
                  setDraggedId(null);
                  setDragOutHint(false);
                }}
                onClick={(e) => {
                  if (node.type === "folder") {
                    onOpenFolderShortcut(node.id);
                  } else if (node.url) {
                    openBookmarkUrl(node.url, e.metaKey || e.ctrlKey);
                  }
                }}
                onContextMenu={(e) => onContextMenuBookmark?.(e, node)}
              >
                <UniformDockBookmarkIcon node={node} />
              </DockTile>
            ))}
          </>
        )}

        {/* User-Configurable Core TabOS System Tools */}
        {systemApps.length > 0 && (
          <>
            <div className="mb-3.5 h-7 w-px shrink-0 bg-white/16" />
            {systemApps.map((appId) => {
              const def = getNativeAppDef(appId);
              const label = lang === "fa" ? def.titleFa : def.titleEn;
              return (
                <DockTile
                  key={appId}
                  mouseX={mouseX}
                  baseSize={baseSize}
                  maxSize={maxSize}
                  showLabel={showLabels}
                  label={label}
                  active={activeNativeApps.has(appId)}
                  onClick={() => onOpenNativeApp(appId)}
                  onContextMenu={(e) => onContextMenuNativeApp?.(e, appId)}
                >
                  <NativeAppIcon appId={appId} className="rounded-none" />
                </DockTile>
              );
            })}
          </>
        )}

        {/* Open / Minimized Desktop Windows Tray (macOS Dock Right Section) */}
        {windowTray.length > 0 && (
          <>
            <div className="mb-3.5 h-7 w-px shrink-0 bg-white/16" />
            {windowTray.map((win) => (
                <div key={win.id} className="group/win relative">
                  <DockTile
                    mouseX={mouseX}
                    baseSize={baseSize}
                    maxSize={maxSize}
                    showLabel={showLabels}
                    label={win.title}
                    active={!win.minimized}
                    onClick={() => onFocusWindow(win.id)}
                    onContextMenu={(e) => onContextMenuWindow?.(e, win)}
                  >
                    {win.kind === "native" && win.nativeAppId ? (
                      <NativeAppIcon
                        appId={win.nativeAppId}
                        className="rounded-none"
                      />
                    ) : win.iconDataUrl ? (
                      <div className="flex h-full w-full items-center justify-center bg-white/95 p-[14%]">
                        <img
                          src={win.iconDataUrl}
                          alt={win.title}
                          className="h-full w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div
                        style={{
                          background:
                            "linear-gradient(180deg, #334155 0%, #0f172a 100%)",
                        }}
                        className="flex h-full w-full items-center justify-center"
                      >
                        <Globe className="h-[52%] w-[52%] text-sky-400" />
                      </div>
                    )}
                  </DockTile>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseWindow(win.id);
                    }}
                    aria-label="Close window"
                    className="absolute -end-1 -top-1 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow transition-opacity group-hover/win:opacity-100 cursor-pointer"
                  >
                    <X className="h-2.5 w-2.5 stroke-[3]" />
                  </button>
                </div>
              ))}
          </>
        )}
      </div>
    </motion.nav>
  );
});
