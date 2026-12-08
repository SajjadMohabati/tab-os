import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AppWindow,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  LayoutGrid,
  Monitor,
  Move,
  PanelRight,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import { AnimatePresence, motion } from "motion/react";
import type {
  AppSettings,
  BackgroundItem,
  BookmarkNode,
  DesktopWidgetType,
  DesktopWindowInstance,
  NativeAppId,
  NodeMetaOverlay,
  WorkspaceColor,
  WorkspaceProfile,
  WorkspaceTabInfo,
} from "./types";
import {
  BUILTIN_BACKGROUNDS,
  DEFAULT_WIDGETS,
  deleteCustomBackground,
  getFastCachedSettings,
  loadAppState,
  loadNodeMeta,
  putSingleNode,
  saveAllNodes,
  saveCustomBackground,
  saveNodeMeta,
  saveSettings,
} from "./lib/db";
import {
  createChromeBookmark,
  createChromeFolder,
  deleteChromeBookmarkNode,
  hasChromeBookmarksApi,
  loadLiveChromeBookmarks,
  moveChromeBookmarkNode,
  openBookmarkUrl,
  openInChromeSidePanel,
  subscribeChromeBookmarks,
  updateChromeBookmarkNode,
} from "./lib/chromeBridge";
import { buildSystemFolderNodes, getNativeAppDef } from "./lib/systemFolders";
import {
  closeWorkspaceGroup,
  closeWorkspaceTab,
  detectCurrentTabGroup,
  ensureWorkspaceGroup,
  findOpenGroupByName,
  focusWorkspaceTab,
  getSaveableWorkspaceTabs,
  getWorkspaceGroupTabs,
  openWorkspaceInNewGroup,
  restoreWorkspaceTabs,
  setActiveWorkspaceContext,
  toggleWorkspaceGroupCollapsed,
  ungroupCurrentTab,
} from "./lib/workspaceBridge";
import { fetchHighestQualityIcon } from "./lib/hdIconEngine";
import { resolvePerfTier } from "./lib/perfTier";
import {
  checkForTabOsUpdate,
  getCachedUpdateInfo,
  type TabOsReleaseInfo,
} from "./lib/updateChecker";
import type { DevToolId } from "./lib/devUtils";
import { fmt, getLocale } from "./lib/i18n";
import {
  deriveTitleFromUrl,
  formatDigits,
  normalizeUrl,
  uid,
} from "./lib/utils";
import { BookmarkIcon } from "./components/BookmarkIcon";
import { ClockWidget } from "./components/ClockWidget";
import { DesktopDock } from "./components/DesktopDock";
import { DesktopTopBar } from "./components/DesktopTopBar";
import { DraggableWidget } from "./components/DraggableWidget";
import { LiveDevWallpaper } from "./components/LiveDevWallpaper";
import { OmniSearchBar } from "./components/OmniSearchBar";

// Lazy-loaded on-demand components — ZERO RAM/parse cost on idle New Tab until actually opened!
const ActivityPanel = lazy(() =>
  import("./components/ActivityPanel").then((m) => ({
    default: m.ActivityPanel,
  }))
);
const BookmarkWorkspace = lazy(() =>
  import("./components/BookmarkWorkspace").then((m) => ({
    default: m.BookmarkWorkspace,
  }))
);
const DesktopWindow = lazy(() =>
  import("./components/DesktopWindow").then((m) => ({
    default: m.DesktopWindow,
  }))
);
const FolderTreeSidebar = lazy(() =>
  import("./components/FolderTreeSidebar").then((m) => ({
    default: m.FolderTreeSidebar,
  }))
);
const TripleCalendarWidget = lazy(() =>
  import("./components/TripleCalendarWidget").then((m) => ({
    default: m.TripleCalendarWidget,
  }))
);
const CalculatorApp = lazy(() =>
  import("./components/apps/CalculatorApp").then((m) => ({
    default: m.CalculatorApp,
  }))
);
const NotesApp = lazy(() =>
  import("./components/apps/NotesApp").then((m) => ({
    default: m.NotesApp,
  }))
);
const StickyNotesApp = lazy(() =>
  import("./components/apps/StickyNotesApp").then((m) => ({
    default: m.StickyNotesApp,
  }))
);
const SpeedTestApp = lazy(() =>
  import("./components/apps/SpeedTestApp").then((m) => ({
    default: m.SpeedTestApp,
  }))
);
const SpeedTestWidget = lazy(() =>
  import("./components/SpeedTestWidget").then((m) => ({
    default: m.SpeedTestWidget,
  }))
);

// Lazy-loaded on-demand modals for instant New Tab cold-start
const BookmarkModal = lazy(() =>
  import("./components/BookmarkModal").then((m) => ({
    default: m.BookmarkModal,
  }))
);
const CommandPalette = lazy(() =>
  import("./components/CommandPalette").then((m) => ({
    default: m.CommandPalette,
  }))
);
const DevToolsModal = lazy(() =>
  import("./components/devtools/DevToolsModal").then((m) => ({
    default: m.DevToolsModal,
  }))
);
const FocusIsland = lazy(() =>
  import("./components/FocusIsland").then((m) => ({ default: m.FocusIsland }))
);
const MoveNodeModal = lazy(() =>
  import("./components/MoveNodeModal").then((m) => ({
    default: m.MoveNodeModal,
  }))
);
const SmartImportModal = lazy(() =>
  import("./components/SmartImportModal").then((m) => ({
    default: m.SmartImportModal,
  }))
);
const StudioModal = lazy(() =>
  import("./components/StudioModal").then((m) => ({ default: m.StudioModal }))
);

export function App() {
  const [rawBookmarkNodes, setRawBookmarkNodes] = useState<BookmarkNode[]>([]);
  const [nodeMeta, setNodeMeta] = useState<Record<string, NodeMetaOverlay>>({});
  const nodeMetaRef = useRef<Record<string, NodeMetaOverlay>>({});
  const [customBgs, setCustomBgs] = useState<BackgroundItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() =>
    getFastCachedSettings()
  );
  const [hydrated, setHydrated] = useState(false);

  const hasAnyPinnedMeta = useMemo(
    () => Object.values(nodeMeta).some((m) => m.pinned !== undefined),
    [nodeMeta]
  );

  // Combined live Chrome Bookmarks + 2 immutable localized System Folders (TabOS Tools & TabOS Picks)
  const nodes = useMemo(() => {
    const sysNodes = buildSystemFolderNodes(
      settings.lang,
      nodeMeta,
      hasAnyPinnedMeta
    );
    return [...rawBookmarkNodes, ...sysNodes];
  }, [rawBookmarkNodes, settings.lang, nodeMeta, hasAnyPinnedMeta]);

  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  /** True OS GNOME Launchpad App Drawer Overlay state (no web-page scroll!) */
  const [drawerOpen, setDrawerOpen] = useState(false);
  /** One-time onboarding cue — permanently dismissed once the user discovers App Drawer, and auto-fades after 6s */
  const [showScrollHint, setShowScrollHint] = useState<boolean>(() => {
    try {
      return localStorage.getItem("tabos_drawer_discovered_v1") !== "1";
    } catch {
      return false;
    }
  });
  /** Real Desktop Right-Click Context Menu position */
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  /** Universal Right-Click Context Menu distinguishing Web Sites vs Native TabOS Apps */
  const [itemCtxMenu, setItemCtxMenu] = useState<
    | { x: number; y: number; kind: "site"; node: BookmarkNode }
    | { x: number; y: number; kind: "native"; appId: NativeAppId }
    | { x: number; y: number; kind: "window"; win: DesktopWindowInstance }
    | null
  >(null);

  // Drawers & Modals
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [activityDrawerOpen, setActivityDrawerOpen] = useState(false);
  const [treeDrawerOpen, setTreeDrawerOpen] = useState(false);
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const [devInitialTool, setDevInitialTool] = useState<DevToolId | undefined>(
    undefined
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<
    "glass" | "clock" | "wallpapers" | "dock" | "layout" | "data" | undefined
  >(undefined);
  const [editDesktopMode, setEditDesktopMode] = useState(false);

  const [bmModalOpen, setBmModalOpen] = useState(false);
  const [bmModalMode, setBmModalMode] = useState<
    "add-bookmark" | "add-folder" | "edit-node"
  >("add-bookmark");
  const [editingNode, setEditingNode] = useState<BookmarkNode | null>(null);
  const [folderParentOverride, setFolderParentOverride] = useState<
    string | null | undefined
  >(undefined);
  const [movingNode, setMovingNode] = useState<BookmarkNode | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [updateInfo, setUpdateInfo] = useState<TabOsReleaseInfo | null>(() =>
    getCachedUpdateInfo()
  );
  const [refreshingIds, setRefreshingIds] = useState<Record<string, boolean>>(
    {}
  );

  // Multi-Window Floating Desktop OS State (Native TabOS Tools + Embedded Web Apps!)
  const [desktopWindows, setDesktopWindows] = useState<DesktopWindowInstance[]>(
    []
  );
  const [webReloadKeys, setWebReloadKeys] = useState<Record<string, number>>(
    {}
  );
  const topWindowZRef = useRef<number>(35);

  // Per-Tab Chrome Tab Group Workspace State (NEVER leaks to fresh Cmd+T tabs!)
  const [tabOsMode, setTabOsMode] = useState<"single" | "workspace">("single");
  const [tabWorkspaceId, setTabWorkspaceId] = useState<string | null>(null);
  const [activeGroupId, setActiveGroupId] = useState<number | null>(null);
  const [workspaceTabs, setWorkspaceTabs] = useState<WorkspaceTabInfo[]>([]);
  const [isGroupCollapsed, setIsGroupCollapsed] = useState(false);

  const queuedHdRef = useRef<Set<string>>(new Set());
  const drawerSectionRef = useRef<HTMLElement | null>(null);
  const wheelCooldownRef = useRef<number>(0);

  const loc = getLocale(settings.lang);
  const perfTier = useMemo(
    () => resolvePerfTier(settings.perfMode),
    [settings.perfMode]
  );

  // Apply hardware-adaptive performance tier attribute to <html>
  useEffect(() => {
    document.documentElement.dataset.perf = perfTier;
  }, [perfTier]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const patchNodeMeta = useCallback(
    (id: string, patch: Partial<NodeMetaOverlay>) => {
      setNodeMeta((prev) => {
        const next = {
          ...prev,
          [id]: { ...(prev[id] || {}), ...patch },
        };
        nodeMetaRef.current = next;
        saveNodeMeta(next).catch(() => {});
        return next;
      });
      setRawBookmarkNodes((curr) =>
        curr.map((n) => (n.id === id ? { ...n, ...patch } : n))
      );
    },
    []
  );

  const patchManyNodeMeta = useCallback(
    (patches: Record<string, Partial<NodeMetaOverlay>>) => {
      setNodeMeta((prev) => {
        const next = { ...prev };
        for (const [id, patch] of Object.entries(patches)) {
          next[id] = { ...(next[id] || {}), ...patch };
        }
        nodeMetaRef.current = next;
        saveNodeMeta(next).catch(() => {});
        return next;
      });
      setRawBookmarkNodes((curr) =>
        curr.map((n) => (patches[n.id] ? { ...n, ...patches[n.id] } : n))
      );
    },
    []
  );

  const reloadLiveChromeTree = useCallback(
    async (langOverride?: "fa" | "en") => {
      if (!hasChromeBookmarksApi()) return;
      const live = await loadLiveChromeBookmarks(
        nodeMetaRef.current,
        langOverride || settings.lang
      );
      setRawBookmarkNodes(live);
    },
    [settings.lang]
  );

  useEffect(() => {
    Promise.all([loadAppState(), loadNodeMeta()]).then(
      async ([loaded, meta]) => {
        nodeMetaRef.current = meta;
        setNodeMeta(meta);
        setCustomBgs(loaded.customBackgrounds);
        setSettings(loaded.settings);
        if (hasChromeBookmarksApi()) {
          const live = await loadLiveChromeBookmarks(meta, loaded.settings.lang);
          setRawBookmarkNodes(live);
        } else {
          // Non-extension dev preview fallback (strip old suggested folder since system folders provide it)
          setRawBookmarkNodes(
            loaded.nodes.filter(
              (n) =>
                n.id !== "fld_suggested_devtab" &&
                n.parentId !== "fld_suggested_devtab"
            )
          );
        }
        setHydrated(true);
      }
    );
  }, []);

  // Live 2-way subscription to Chrome Bookmarks (instant refresh when edited in Chrome!)
  useEffect(() => {
    if (!hydrated || !hasChromeBookmarksApi()) return;
    return subscribeChromeBookmarks(() => {
      reloadLiveChromeTree();
    });
  }, [hydrated, reloadLiveChromeTree]);

  // Sync HTML lang, dir, theme AND Live Apple Liquid Glass CSS Variables
  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.lang;
    root.dir = settings.lang === "fa" ? "rtl" : "ltr";
    if (settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }

    root.style.setProperty("--lg-blur", `${settings.glass.blur}px`);
    root.style.setProperty(
      "--lg-opacity",
      String(settings.glass.opacity / 100)
    );
    root.style.setProperty("--lg-sat", `${settings.glass.saturation}%`);
    root.style.setProperty(
      "--lg-glow",
      String(settings.glass.borderGlow / 100)
    );
    root.style.setProperty(
      "--lg-refraction",
      String(settings.glass.refraction / 100)
    );
    root.style.setProperty("--lg-accent", settings.glass.accentColor);
    root.style.setProperty(
      "--icon-radius",
      `${settings.layout.iconRadius ?? 0}%`
    );
    document.title = "TabOS";
  }, [settings]);

  // Always reset folder navigation & search when returning to Desktop
  // so reopening the App Drawer starts fresh at Home!
  useEffect(() => {
    if (!drawerOpen) {
      setCurrentFolderId(null);
      setSearchQuery("");
    }
  }, [drawerOpen]);

  // Dismiss desktop context menu on click or Escape; Escape also closes App Drawer
  useEffect(() => {
    const onWindowClick = () => setCtxMenu(null);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCtxMenu(null);
        if (
          drawerOpen &&
          !bmModalOpen &&
          !importModalOpen &&
          !studioModalOpen &&
          !devToolsOpen &&
          !paletteOpen &&
          !movingNode
        ) {
          setDrawerOpen(false);
        }
      }
    };
    window.addEventListener("click", onWindowClick);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("click", onWindowClick);
      window.removeEventListener("keydown", onEsc);
    };
  }, [
    drawerOpen,
    bmModalOpen,
    importModalOpen,
    studioModalOpen,
    devToolsOpen,
    paletteOpen,
    movingNode,
  ]);

  // Global shortcuts (⌘K Command Palette, ⌘J DevTools) + Cursor Spotlight
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setDevToolsOpen((v) => !v);
      }
    };

    let rafId = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        document.documentElement.style.setProperty("--mx", `${e.clientX}px`);
        document.documentElement.style.setProperty("--my", `${e.clientY}px`);
        rafId = 0;
      });
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointermove", onPointerMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToOverview = useCallback(() => {
    setDrawerOpen(true);
  }, []);

  const scrollToDesktop = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  const persistNodes = useCallback((next: BookmarkNode[]) => {
    const userOnly = next.filter((n) => !n.isSystem);
    setRawBookmarkNodes(userOnly);
    if (!hasChromeBookmarksApi()) {
      saveAllNodes(userOnly).catch(() => {});
    }
  }, []);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  // Batched Background HD Icon Downloader Queue (zero per-icon re-render storm & single batched IndexedDB write!)
  const triggerHdIconBatch = useCallback(
    async (bookmarksToFetch: BookmarkNode[], force = false) => {
      const pending = bookmarksToFetch.filter(
        (b) =>
          b.type === "bookmark" &&
          b.url &&
          (force || !b.iconDataUrl) &&
          (force || !queuedHdRef.current.has(b.id))
      );
      if (pending.length === 0) return;

      pending.forEach((b) => queuedHdRef.current.add(b.id));
      const concurrency =
        perfTier === "eco" ? 2 : perfTier === "balanced" ? 3 : 5;
      let index = 0;
      const batchUpdates: Record<string, string> = {};
      let flushTimer: number | undefined;

      const flushBatch = () => {
        const keys = Object.keys(batchUpdates);
        if (keys.length === 0) return;
        const snapshot = { ...batchUpdates };
        for (const k of keys) delete batchUpdates[k];
        setNodeMeta((prev) => {
          const next = { ...prev };
          for (const [id, dataUrl] of Object.entries(snapshot)) {
            next[id] = { ...(next[id] || {}), iconDataUrl: dataUrl };
          }
          nodeMetaRef.current = next;
          saveNodeMeta(next).catch(() => {});
          return next;
        });
      };

      const scheduleFlush = () => {
        if (flushTimer === undefined) {
          flushTimer = window.setTimeout(() => {
            flushTimer = undefined;
            flushBatch();
          }, 800);
        }
      };

      const worker = async () => {
        while (index < pending.length) {
          const item = pending[index++];
          if (!item?.url) continue;
          if (force) {
            setRefreshingIds((prev) => ({ ...prev, [item.id]: true }));
          }
          const res = await fetchHighestQualityIcon(item.url);
          if (force) {
            setRefreshingIds((prev) => {
              const copy = { ...prev };
              delete copy[item.id];
              return copy;
            });
          }
          if (res.iconDataUrl) {
            batchUpdates[item.id] = res.iconDataUrl;
            scheduleFlush();
            if (!hasChromeBookmarksApi() && !item.isSystem) {
              putSingleNode({ ...item, iconDataUrl: res.iconDataUrl }).catch(
                () => {}
              );
            }
          }
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(concurrency, pending.length) }, () =>
          worker()
        )
      );
      if (flushTimer !== undefined) window.clearTimeout(flushTimer);
      flushBatch();
    },
    [perfTier]
  );

  // Force re-download HD icons for ALL bookmarks at once
  const handleRefreshAllIcons = useCallback(() => {
    queuedHdRef.current.clear();
    const allBms = nodes.filter((n) => n.type === "bookmark" && n.url);
    if (allBms.length === 0) return;
    triggerHdIconBatch(allBms, true);
  }, [nodes, triggerHdIconBatch]);

  // Lazy background GitHub Releases update check (runs 3.5s after idle, cached for 6h)
  useEffect(() => {
    const id = window.setTimeout(() => {
      checkForTabOsUpdate(false).then((info) => {
        if (info) setUpdateInfo(info);
      });
    }, 3500);
    return () => window.clearTimeout(id);
  }, []);

  // Auto-hide onboarding scroll cue after 6s, and permanently dismiss once user opens App Drawer
  useEffect(() => {
    if (!showScrollHint) return;
    if (drawerOpen) {
      setShowScrollHint(false);
      try {
        localStorage.setItem("tabos_drawer_discovered_v1", "1");
      } catch {
        // ignore
      }
      return;
    }
    const id = window.setTimeout(() => setShowScrollHint(false), 6000);
    return () => window.clearTimeout(id);
  }, [showScrollHint, drawerOpen]);

  // Defer bulk HD icon downloads:
  // - On idle Desktop: ONLY fetch missing icons for Dock & Desktop shortcuts!
  // - On "eco" tier: keep using Chrome's instant zero-RAM native /_favicon/ for App Drawer items.
  // - On "balanced"/"ultra": fetch missing icons lazily when App Drawer opens (batched).
  useEffect(() => {
    if (!hydrated) return;
    const allowDrawerBatch = drawerOpen && perfTier !== "eco";
    const missing = nodes.filter(
      (n) =>
        n.type === "bookmark" &&
        !n.iconDataUrl &&
        (allowDrawerBatch || n.pinned || n.onDesktop)
    );
    if (missing.length > 0) {
      triggerHdIconBatch(missing);
    }
  }, [hydrated, nodes, drawerOpen, perfTier, triggerHdIconBatch]);

  // Multi-Window Desktop OS Helpers
  const focusDesktopWindow = useCallback((winId: string) => {
    topWindowZRef.current += 1;
    const nextZ = topWindowZRef.current;
    setDesktopWindows((prev) =>
      prev.map((w) =>
        w.id === winId ? { ...w, minimized: false, zIndex: nextZ } : w
      )
    );
  }, []);

  const closeDesktopWindow = useCallback((winId: string) => {
    setDesktopWindows((prev) => prev.filter((w) => w.id !== winId));
  }, []);

  // Open any Native TabOS Tool as a floating, draggable, resizable Desktop Window!
  const handleOpenNativeApp = useCallback(
    (appId: NativeAppId) => {
      setDrawerOpen(false);
      if (appId === "devtools") {
        setDevInitialTool(undefined);
        setDevToolsOpen((v) => !v);
        return;
      }
      if (appId === "focus") {
        setFocusOpen((v) => !v);
        return;
      }

      // If window for this native app is already open, restore & focus it!
      const existing = desktopWindows.find(
        (w) => w.kind === "native" && w.nativeAppId === appId
      );
      if (existing) {
        focusDesktopWindow(existing.id);
        return;
      }

      const def = getNativeAppDef(appId);
      topWindowZRef.current += 1;
      const nextZ = topWindowZRef.current;
      const offset = (desktopWindows.length % 5) * 26;
      const dims: Record<string, { w: number; h: number }> = {
        calculator: { w: 320, h: 460 },
        notes: { w: 560, h: 420 },
        "sticky-notes": { w: 480, h: 420 },
        speedtest: { w: 440, h: 520 },
        calendar: { w: 380, h: 480 },
        history: { w: 460, h: 520 },
        "folder-tree": { w: 360, h: 500 },
      };
      const sz = dims[appId] || { w: 460, h: 440 };
      const win: DesktopWindowInstance = {
        id: `win_native_${appId}`,
        kind: "native",
        title: settings.lang === "fa" ? def.titleFa : def.titleEn,
        nativeAppId: appId,
        x: Math.max(
          32,
          Math.round((window.innerWidth - sz.w) / 2) + offset - 40
        ),
        y: Math.max(58, Math.round((window.innerHeight - sz.h) / 2) + offset - 30),
        width: sz.w,
        height: sz.h,
        minimized: false,
        maximized: false,
        zIndex: nextZ,
      };
      setDesktopWindows((prev) => [...prev, win]);
    },
    [desktopWindows, focusDesktopWindow, settings.lang]
  );

  // Open any Web Site (e.g. Telegram Web, ChatGPT, GitHub) inside a floating multi-window TabOS iframe!
  const openWebWindow = useCallback(
    (title: string, url: string, iconDataUrl?: string) => {
      setDrawerOpen(false);
      const existing = desktopWindows.find(
        (w) => w.kind === "web" && w.url === url
      );
      if (existing) {
        focusDesktopWindow(existing.id);
        return;
      }
      topWindowZRef.current += 1;
      const nextZ = topWindowZRef.current;
      const offset = (desktopWindows.length % 5) * 32;
      const w = Math.min(540, Math.max(360, window.innerWidth - 64));
      const h = Math.min(640, Math.max(420, window.innerHeight - 140));
      const win: DesktopWindowInstance = {
        id: uid("win_web"),
        kind: "web",
        title,
        url,
        iconDataUrl,
        x: Math.max(24, Math.min(window.innerWidth - w - 24, 72 + offset)),
        y: Math.max(58, Math.min(window.innerHeight - h - 90, 68 + offset)),
        width: w,
        height: h,
        minimized: false,
        maximized: false,
        zIndex: nextZ,
      };
      setDesktopWindows((prev) => [...prev, win]);
    },
    [desktopWindows, focusDesktopWindow]
  );

  const clampCtxPos = (clientX: number, clientY: number, menuH = 290) => ({
    x: Math.max(12, Math.min(clientX, window.innerWidth - 244)),
    y: Math.max(48, Math.min(clientY, window.innerHeight - menuH)),
  });

  const handleOpenItemCtxMenu = useCallback(
    (e: React.MouseEvent, node: BookmarkNode) => {
      if (node.type === "folder") return;
      e.preventDefault();
      e.stopPropagation();
      setCtxMenu(null);
      if (node.nativeAppId) {
        const pos = clampCtxPos(e.clientX, e.clientY, 170);
        setItemCtxMenu({ ...pos, kind: "native", appId: node.nativeAppId });
      } else if (node.url) {
        const pos = clampCtxPos(e.clientX, e.clientY, 310);
        setItemCtxMenu({ ...pos, kind: "site", node });
      }
    },
    []
  );

  const handleOpenNativeCtxMenu = useCallback(
    (e: React.MouseEvent, appId: NativeAppId) => {
      e.preventDefault();
      e.stopPropagation();
      setCtxMenu(null);
      const pos = clampCtxPos(e.clientX, e.clientY, 170);
      setItemCtxMenu({ ...pos, kind: "native", appId });
    },
    []
  );

  const handleOpenWindowCtxMenu = useCallback(
    (e: React.MouseEvent, win: DesktopWindowInstance) => {
      e.preventDefault();
      e.stopPropagation();
      setCtxMenu(null);
      const pos = clampCtxPos(e.clientX, e.clientY, 180);
      setItemCtxMenu({ ...pos, kind: "window", win });
    },
    []
  );

  // Dismiss itemCtxMenu on outside click or Escape
  useEffect(() => {
    if (!itemCtxMenu) return;
    const close = () => setItemCtxMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setItemCtxMenu(null);
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [itemCtxMenu]);

  const handleRefreshSingleHdIcon = async (node: BookmarkNode) => {
    if (!node.url) return;
    setRefreshingIds((prev) => ({ ...prev, [node.id]: true }));
    const res = await fetchHighestQualityIcon(node.url);
    setRefreshingIds((prev) => {
      const copy = { ...prev };
      delete copy[node.id];
      return copy;
    });
    if (res.iconDataUrl) {
      patchNodeMeta(node.id, {
        iconDataUrl: res.iconDataUrl,
        fallbackPreset: undefined,
      });
      if (!hasChromeBookmarksApi() && !node.isSystem) {
        putSingleNode({
          ...node,
          iconDataUrl: res.iconDataUrl,
          fallbackPreset: undefined,
        }).catch(() => {});
      }
    }
  };

  const isDescendantOrSame = useCallback(
    (draggedId: string, candidateTargetId: string | null): boolean => {
      if (!candidateTargetId) return false;
      if (draggedId === candidateTargetId) return true;
      const byId = new Map(nodes.map((n) => [n.id, n]));
      let cur = byId.get(candidateTargetId);
      const visited = new Set<string>();
      while (cur && !visited.has(cur.id)) {
        visited.add(cur.id);
        if (cur.parentId === draggedId) return true;
        cur = cur.parentId ? byId.get(cur.parentId) : undefined;
      }
      return false;
    },
    [nodes]
  );

  const handleMoveIntoFolder = useCallback(
    async (draggedId: string, targetFolderId: string | null) => {
      const dragged = nodes.find((n) => n.id === draggedId);
      if (!dragged || dragged.isSystem) return;
      const targetFolder = targetFolderId
        ? nodes.find((n) => n.id === targetFolderId)
        : null;
      if (targetFolder?.isSystem) return;
      if (
        dragged.type === "folder" &&
        isDescendantOrSame(dragged.id, targetFolderId)
      ) {
        return;
      }

      if (hasChromeBookmarksApi() && dragged.chromeId) {
        await moveChromeBookmarkNode(dragged.chromeId, targetFolderId);
        await reloadLiveChromeTree();
        return;
      }

      const siblings = nodes.filter(
        (n) => !n.isSystem && n.parentId === targetFolderId && n.id !== draggedId
      );
      const maxOrder = siblings.reduce((m, s) => Math.max(m, s.order), -1);
      const next = nodes.map((n) =>
        n.id === draggedId
          ? { ...n, parentId: targetFolderId, order: maxOrder + 1 }
          : n
      );
      persistNodes(next);
    },
    [nodes, isDescendantOrSame, persistNodes, reloadLiveChromeTree]
  );

  const handleReorderOrNest = useCallback(
    async (
      draggedId: string,
      targetId: string,
      mode: "before" | "after" | "inside"
    ) => {
      if (draggedId === targetId) return;
      const dragged = nodes.find((n) => n.id === draggedId);
      const target = nodes.find((n) => n.id === targetId);
      if (!dragged || !target || dragged.isSystem || target.isSystem) return;

      if (mode === "inside" && target.type === "folder") {
        await handleMoveIntoFolder(draggedId, target.id);
        return;
      }

      if (
        dragged.type === "folder" &&
        isDescendantOrSame(dragged.id, target.parentId)
      ) {
        return;
      }

      const newParentId = target.parentId;
      const siblings = nodes
        .filter(
          (n) => !n.isSystem && n.parentId === newParentId && n.id !== draggedId
        )
        .sort((a, b) => a.order - b.order);

      const targetIdx = siblings.findIndex((s) => s.id === targetId);
      const insertIdx = mode === "before" ? targetIdx : targetIdx + 1;

      if (hasChromeBookmarksApi() && dragged.chromeId) {
        await moveChromeBookmarkNode(
          dragged.chromeId,
          newParentId,
          Math.max(0, insertIdx)
        );
        await reloadLiveChromeTree();
        return;
      }

      const reordered = [...siblings];
      reordered.splice(Math.max(0, insertIdx), 0, {
        ...dragged,
        parentId: newParentId,
      });

      const orderMap = new Map<
        string,
        { order: number; parentId: string | null }
      >();
      reordered.forEach((item, idx) => {
        orderMap.set(item.id, { order: idx, parentId: newParentId });
      });

      const next = nodes.map((n) => {
        const upd = orderMap.get(n.id);
        return upd ? { ...n, order: upd.order, parentId: upd.parentId } : n;
      });
      persistNodes(next);
    },
    [
      nodes,
      handleMoveIntoFolder,
      isDescendantOrSame,
      persistNodes,
      reloadLiveChromeTree,
    ]
  );

  const handleStepOrder = async (node: BookmarkNode, direction: -1 | 1) => {
    if (node.isSystem) return;
    const siblings = nodes
      .filter((n) => !n.isSystem && n.parentId === node.parentId)
      .sort((a, b) => a.order - b.order);
    const idx = siblings.findIndex((s) => s.id === node.id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;

    if (hasChromeBookmarksApi() && node.chromeId) {
      const targetIndex = direction > 0 ? swapIdx + 1 : swapIdx;
      await moveChromeBookmarkNode(node.chromeId, node.parentId, targetIndex);
      await reloadLiveChromeTree();
      return;
    }

    const other = siblings[swapIdx];
    const next = nodes.map((n) => {
      if (n.id === node.id) return { ...n, order: other.order };
      if (n.id === other.id) return { ...n, order: node.order };
      return n;
    });
    persistNodes(next);
  };

  // =========================================================
  // CHROME TAB GROUP WORKSPACE MODE (Per-Tab Scoped + Save & Restore!)
  // =========================================================
  const activeWorkspace = useMemo(() => {
    const list = settings.workspaces || [];
    if (!tabWorkspaceId) return null;
    return list.find((w) => w.id === tabWorkspaceId) || null;
  }, [settings.workspaces, tabWorkspaceId]);

  const persistWorkspaceTabs = useCallback(
    async (wsId: string, gid: number) => {
      const saveable = await getSaveableWorkspaceTabs(gid);
      setSettings((prev) => {
        const list = prev.workspaces || [];
        const updatedList = list.map((w) =>
          w.id === wsId
            ? { ...w, savedTabs: saveable, updatedAt: Date.now() }
            : w
        );
        const next = { ...prev, workspaces: updatedList };
        saveSettings(next).catch(() => {});
        return next;
      });
      return saveable.length;
    },
    []
  );

  const refreshWorkspaceTabs = useCallback(
    async (groupIdOverride?: number | null) => {
      const gid =
        groupIdOverride !== undefined ? groupIdOverride : activeGroupId;
      if (typeof gid !== "number" || gid < 0) {
        setWorkspaceTabs([]);
        return;
      }
      const tabs = await getWorkspaceGroupTabs(gid);
      setWorkspaceTabs(tabs);
    },
    [activeGroupId]
  );

  // Detect ONLY whether THIS specific tab is already inside a Chrome Tab Group.
  // Fresh Cmd+T tabs outside a group stay cleanly in Single Tab Mode (zero duplicate groups!).
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    detectCurrentTabGroup().then((detected) => {
      if (cancelled || !detected) return;
      setActiveGroupId(detected.groupId);
      setIsGroupCollapsed(detected.collapsed);
      setTabOsMode("workspace");
      setActiveWorkspaceContext(true, detected.groupId);

      const list = settings.workspaces || [];
      const matched = list.find(
        (w) => w.name.toLowerCase() === detected.title.toLowerCase()
      );
      if (matched) {
        setTabWorkspaceId(matched.id);
      } else if (detected.title) {
        const autoProfile: WorkspaceProfile = {
          id: uid("ws"),
          name: detected.title,
          color: detected.color,
          createdAt: Date.now(),
        };
        setTabWorkspaceId(autoProfile.id);
        updateSettings({ workspaces: [autoProfile, ...list] });
      }
      refreshWorkspaceTabs(detected.groupId);
    });
    return () => {
      cancelled = true;
    };
    // Run once right after settings hydrate for this tab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  useEffect(() => {
    const isWs = tabOsMode === "workspace" && Boolean(activeWorkspace);
    setActiveWorkspaceContext(isWs, isWs ? activeGroupId : null);

    if (!isWs || typeof activeGroupId !== "number") {
      setWorkspaceTabs([]);
      return;
    }

    refreshWorkspaceTabs(activeGroupId);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = (globalThis as unknown as { chrome?: any }).chrome;
    if (!c?.tabs) return;
    const onChange = () => {
      refreshWorkspaceTabs(activeGroupId);
      if (activeWorkspace) {
        persistWorkspaceTabs(activeWorkspace.id, activeGroupId).catch(() => {});
      }
    };
    c.tabs.onCreated?.addListener(onChange);
    c.tabs.onRemoved?.addListener(onChange);
    c.tabs.onUpdated?.addListener(onChange);
    c.tabs.onMoved?.addListener(onChange);
    return () => {
      c.tabs.onCreated?.removeListener(onChange);
      c.tabs.onRemoved?.removeListener(onChange);
      c.tabs.onUpdated?.removeListener(onChange);
      c.tabs.onMoved?.removeListener(onChange);
    };
  }, [
    tabOsMode,
    activeWorkspace,
    activeGroupId,
    refreshWorkspaceTabs,
    persistWorkspaceTabs,
  ]);

  const handleSwitchToSingle = async () => {
    if (activeWorkspace && typeof activeGroupId === "number") {
      await persistWorkspaceTabs(activeWorkspace.id, activeGroupId);
    }
    setTabOsMode("single");
    setTabWorkspaceId(null);
    setActiveGroupId(null);
    setIsGroupCollapsed(false);
    setActiveWorkspaceContext(false, null);
    await ungroupCurrentTab();
  };

  const handleActivateWorkspace = async (ws: WorkspaceProfile) => {
    // Already standing inside this exact workspace — nothing to duplicate or rename!
    if (tabOsMode === "workspace" && tabWorkspaceId === ws.id && activeGroupId !== null) {
      return;
    }

    // Prevent duplicating an already-open Chrome Tab Group with the same Workspace name!
    const existing = await findOpenGroupByName(ws.name);
    if (existing) {
      if (typeof existing.firstTabId === "number") {
        await focusWorkspaceTab(existing.firstTabId);
      }
      showToast(fmt(loc.workspace.switchedExistingToast, { name: ws.name }));
      return;
    }

    // If THIS tab is already inside a DIFFERENT Workspace group, open the target
    // Workspace in its OWN brand-new Chrome Tab Group so the current one is NEVER renamed or merged!
    if (tabOsMode === "workspace" && activeGroupId !== null) {
      if (activeWorkspace) {
        await persistWorkspaceTabs(activeWorkspace.id, activeGroupId);
      }
      await openWorkspaceInNewGroup(ws.name, ws.color, ws.savedTabs || []);
      return;
    }

    // Current tab is in Single Tab Mode -> turn this tab into the Workspace's Chrome Tab Group
    setTabOsMode("workspace");
    setTabWorkspaceId(ws.id);
    const gid = await ensureWorkspaceGroup(ws.name, ws.color);
    setActiveGroupId(gid);
    setIsGroupCollapsed(false);
    setActiveWorkspaceContext(true, gid);

    if (typeof gid === "number" && ws.savedTabs && ws.savedTabs.length > 0) {
      const restoredCount = await restoreWorkspaceTabs(gid, ws.savedTabs);
      await refreshWorkspaceTabs(gid);
      showToast(
        fmt(loc.workspace.restoredToast, {
          name: ws.name,
          count: restoredCount,
        })
      );
      return;
    }

    await refreshWorkspaceTabs(gid);
    showToast(fmt(loc.workspace.startedToast, { name: ws.name }));
  };

  const handleCreateWorkspace = async (name: string, color: WorkspaceColor) => {
    const created: WorkspaceProfile = {
      id: uid("ws"),
      name,
      color,
      createdAt: Date.now(),
      savedTabs: [],
    };
    const nextList = [created, ...(settings.workspaces || [])];
    updateSettings({ workspaces: nextList });

    // If THIS tab is ALREADY inside another Workspace's Chrome Tab Group,
    // launch the new Workspace in its OWN separate Chrome Tab Group so the existing one is untouched!
    if (tabOsMode === "workspace" && activeGroupId !== null) {
      if (activeWorkspace) {
        await persistWorkspaceTabs(activeWorkspace.id, activeGroupId);
      }
      await openWorkspaceInNewGroup(created.name, created.color, []);
      return;
    }

    // Current tab is in Single Tab Mode -> turn this tab into the new Workspace's Chrome Tab Group
    setTabOsMode("workspace");
    setTabWorkspaceId(created.id);
    const gid = await ensureWorkspaceGroup(created.name, created.color);
    setActiveGroupId(gid);
    setIsGroupCollapsed(false);
    setActiveWorkspaceContext(true, gid);
    await refreshWorkspaceTabs(gid);
    showToast(fmt(loc.workspace.startedToast, { name: created.name }));
  };

  const handleSaveWorkspaceTabs = async () => {
    if (!activeWorkspace || typeof activeGroupId !== "number") return;
    const count = await persistWorkspaceTabs(activeWorkspace.id, activeGroupId);
    showToast(
      fmt(loc.workspace.savedToast, {
        count,
        name: activeWorkspace.name,
      })
    );
  };

  const handleDeleteWorkspace = async (id: string) => {
    const remaining = (settings.workspaces || []).filter((w) => w.id !== id);
    updateSettings({ workspaces: remaining });
    if (tabWorkspaceId === id) {
      setTabOsMode("single");
      setTabWorkspaceId(null);
      setActiveGroupId(null);
      setActiveWorkspaceContext(false, null);
      await ungroupCurrentTab();
    }
  };

  const handleToggleCollapseGroup = async () => {
    if (typeof activeGroupId !== "number") return;
    const next = !isGroupCollapsed;
    setIsGroupCollapsed(next);
    await toggleWorkspaceGroupCollapsed(activeGroupId, next);
  };

  const handleCloseWorkspaceGroup = async () => {
    if (activeWorkspace && typeof activeGroupId === "number") {
      await persistWorkspaceTabs(activeWorkspace.id, activeGroupId);
      await closeWorkspaceGroup(activeGroupId, false);
    }
    setTabOsMode("single");
    setTabWorkspaceId(null);
    setActiveGroupId(null);
    setWorkspaceTabs([]);
    setIsGroupCollapsed(false);
    setActiveWorkspaceContext(false, null);
    showToast(loc.workspace.closedGroupToast);
  };

  const handleFocusWorkspaceTab = (tabId: number) => {
    focusWorkspaceTab(tabId);
  };

  const handleCloseWorkspaceTab = async (tabId: number) => {
    await closeWorkspaceTab(tabId);
    refreshWorkspaceTabs();
  };

  const isDesktopLocked = settings.desktopLocked ?? true;

  const handleToggleDesktopLocked = () => {
    const nextLocked = !isDesktopLocked;
    updateSettings({ desktopLocked: nextLocked });
    if (nextLocked) {
      setEditDesktopMode(false);
      showToast(loc.topbar.layoutLockedToast);
    } else {
      showToast(loc.topbar.layoutUnlockedToast);
    }
  };

  const handleSaveSingleBookmark = async (data: {
    id?: string;
    title: string;
    url: string;
    parentId: string | null;
    fallbackPreset?: string;
  }) => {
    const safeParent =
      data.parentId && nodes.find((n) => n.id === data.parentId)?.isSystem
        ? null
        : data.parentId;

    if (data.id) {
      const existing = nodes.find((n) => n.id === data.id);
      if (existing?.isSystem) return;
      const urlChanged = existing?.url !== data.url;

      if (hasChromeBookmarksApi() && existing?.chromeId) {
        await updateChromeBookmarkNode(existing.chromeId, {
          title: data.title,
          url: data.url,
        });
        if (existing.parentId !== safeParent) {
          await moveChromeBookmarkNode(existing.chromeId, safeParent);
        }
        patchNodeMeta(data.id, {
          fallbackPreset: data.fallbackPreset,
          ...(urlChanged ? { iconDataUrl: undefined } : {}),
        });
        await reloadLiveChromeTree();
        return;
      }

      const next = nodes.map((n) =>
        n.id === data.id
          ? {
              ...n,
              title: data.title,
              url: data.url,
              parentId: safeParent,
              fallbackPreset: data.fallbackPreset,
              iconDataUrl: urlChanged ? undefined : n.iconDataUrl,
            }
          : n
      );
      persistNodes(next);
      if (urlChanged) {
        const updated = next.find((n) => n.id === data.id);
        if (updated) triggerHdIconBatch([updated]);
      }
      return;
    }

    if (hasChromeBookmarksApi()) {
      const newId = await createChromeBookmark(safeParent, data.title, data.url);
      if (newId && data.fallbackPreset) {
        patchNodeMeta(newId, { fallbackPreset: data.fallbackPreset });
      }
      await reloadLiveChromeTree();
      return;
    }

    const siblings = nodes.filter((n) => n.parentId === safeParent);
    const maxOrder = siblings.reduce((m, s) => Math.max(m, s.order), -1);
    const created: BookmarkNode = {
      id: uid("bm"),
      parentId: safeParent,
      type: "bookmark",
      title: data.title,
      url: data.url,
      order: maxOrder + 1,
      fallbackPreset: data.fallbackPreset,
      createdAt: Date.now(),
    };
    persistNodes([...nodes, created]);
    triggerHdIconBatch([created]);
  };

  const handleImportNodes = (imported: BookmarkNode[]) => {
    if (imported.length === 0) return;
    persistNodes([...nodes, ...imported]);
    showToast(loc.import.success);
    scrollToOverview();
    triggerHdIconBatch(imported.filter((i) => i.type === "bookmark"));
  };

  const handleImportBulkLinks = (
    items: Array<{ title: string; url: string }>,
    parentId: string | null
  ) => {
    const siblings = nodes.filter((n) => n.parentId === parentId);
    let nextOrder = siblings.reduce((m, s) => Math.max(m, s.order), -1) + 1;
    const created: BookmarkNode[] = items.map((it) => ({
      id: uid("bm"),
      parentId,
      type: "bookmark",
      title: it.title,
      url: normalizeUrl(it.url),
      order: nextOrder++,
      createdAt: Date.now(),
    }));
    persistNodes([...nodes, ...created]);
    showToast(loc.import.success);
    scrollToOverview();
    triggerHdIconBatch(created);
  };

  const handleSaveFolder = async (data: {
    id?: string;
    title: string;
    parentId: string | null;
    accentColor: string;
  }) => {
    const safeParent =
      data.parentId && nodes.find((n) => n.id === data.parentId)?.isSystem
        ? null
        : data.parentId;

    if (data.id) {
      const existing = nodes.find((n) => n.id === data.id);
      if (existing?.isSystem) return;

      if (hasChromeBookmarksApi() && existing?.chromeId) {
        await updateChromeBookmarkNode(existing.chromeId, { title: data.title });
        if (existing.parentId !== safeParent) {
          await moveChromeBookmarkNode(existing.chromeId, safeParent);
        }
        patchNodeMeta(data.id, { accentColor: data.accentColor });
        await reloadLiveChromeTree();
        return;
      }

      persistNodes(
        nodes.map((n) =>
          n.id === data.id
            ? {
                ...n,
                title: data.title,
                parentId: safeParent,
                accentColor: data.accentColor,
              }
            : n
        )
      );
      return;
    }

    if (hasChromeBookmarksApi()) {
      const newId = await createChromeFolder(safeParent, data.title);
      if (newId) {
        patchNodeMeta(newId, { accentColor: data.accentColor });
      }
      await reloadLiveChromeTree();
      return;
    }

    const siblings = nodes.filter((n) => n.parentId === safeParent);
    const maxOrder = siblings.reduce((m, s) => Math.max(m, s.order), -1);
    persistNodes([
      ...nodes,
      {
        id: uid("fld"),
        parentId: safeParent,
        type: "folder",
        title: data.title,
        order: maxOrder + 1,
        accentColor: data.accentColor,
        createdAt: Date.now(),
      },
    ]);
  };

  const handleDeleteNode = async (target: BookmarkNode) => {
    if (target.isSystem) return;
    if (currentFolderId === target.id) {
      setCurrentFolderId(target.parentId);
    }
    if (hasChromeBookmarksApi() && target.chromeId) {
      await deleteChromeBookmarkNode(target.chromeId, target.type === "folder");
      await reloadLiveChromeTree();
      return;
    }
    const toRemove = new Set<string>();
    const collect = (id: string) => {
      toRemove.add(id);
      nodes.filter((n) => n.parentId === id).forEach((c) => collect(c.id));
    };
    collect(target.id);
    if (currentFolderId && toRemove.has(currentFolderId)) {
      setCurrentFolderId(target.parentId);
    }
    persistNodes(nodes.filter((n) => !toRemove.has(n.id)));
  };

  const handleTogglePin = (target: BookmarkNode) => {
    patchNodeMeta(target.id, { pinned: !target.pinned });
  };

  const handleToggleDesktop = (target: BookmarkNode) => {
    patchNodeMeta(target.id, { onDesktop: !target.onDesktop });
  };

  const handleToggleWidget = (type: DesktopWidgetType) => {
    const next = settings.widgets.map((w) =>
      w.type === type ? { ...w, enabled: !w.enabled } : w
    );
    updateSettings({ widgets: next });
  };

  const handleMoveWidget = (id: string, x: number, y: number) => {
    const next = settings.widgets.map((w) =>
      w.id === id ? { ...w, x, y } : w
    );
    updateSettings({ widgets: next });
  };

  const handleHideWidget = (id: string) => {
    const next = settings.widgets.map((w) =>
      w.id === id ? { ...w, enabled: false } : w
    );
    updateSettings({ widgets: next });
  };

  const handleResetWidgets = () => {
    updateSettings({ widgets: DEFAULT_WIDGETS });
  };

  const pinnedDockNodes = useMemo(
    () =>
      nodes
        .filter((n) => n.pinned)
        .sort(
          (a, b) =>
            (a.dockOrder ?? a.order) - (b.dockOrder ?? b.order) ||
            a.createdAt - b.createdAt
        ),
    [nodes]
  );

  const handleCommitPinnedDockOrder = useCallback(
    (orderedIds: string[]) => {
      const patches: Record<string, Partial<NodeMetaOverlay>> = {};
      orderedIds.forEach((id, idx) => {
        patches[id] = { dockOrder: idx };
      });
      patchManyNodeMeta(patches);
    },
    [patchManyNodeMeta]
  );

  const handlePinToDockById = useCallback(
    (nodeId: string, beforeTargetId?: string) => {
      const target = nodes.find((n) => n.id === nodeId);
      if (!target) return;
      const ordered = pinnedDockNodes.filter((n) => n.id !== nodeId);
      if (beforeTargetId) {
        const idx = ordered.findIndex((n) => n.id === beforeTargetId);
        if (idx >= 0) {
          ordered.splice(idx, 0, target);
        } else {
          ordered.push(target);
        }
      } else {
        ordered.push(target);
      }
      const patches: Record<string, Partial<NodeMetaOverlay>> = {};
      ordered.forEach((item, idx) => {
        patches[item.id] = {
          dockOrder: idx,
          ...(item.id === nodeId ? { pinned: true } : {}),
        };
      });
      patchManyNodeMeta(patches);
    },
    [nodes, pinnedDockNodes, patchManyNodeMeta]
  );

  const handleUnpinFromDockById = useCallback(
    (nodeId: string) => {
      patchNodeMeta(nodeId, { pinned: false });
    },
    [patchNodeMeta]
  );

  const desktopShortcuts = useMemo(
    () => nodes.filter((n) => n.onDesktop).sort((a, b) => a.order - b.order),
    [nodes]
  );

  const handleExportJsonBackup = () => {
    const blob = new Blob(
      [JSON.stringify({ version: 2, exportedAt: Date.now(), nodes }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tab-os-bookmarks-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddCustomBg = (bg: BackgroundItem) => {
    setCustomBgs((prev) => [bg, ...prev]);
    saveCustomBackground(bg).catch(() => {});
  };

  const handleDeleteCustomBg = (id: string) => {
    setCustomBgs((prev) => prev.filter((b) => b.id !== id));
    deleteCustomBackground(id).catch(() => {});
    if (settings.activeBgId === id) {
      updateSettings({ activeBgId: BUILTIN_BACKGROUNDS[0].id });
    }
  };

  const activeBackground = useMemo(() => {
    const all = [...customBgs, ...BUILTIN_BACKGROUNDS];
    const found = all.find((b) => b.id === settings.activeBgId);
    return found || BUILTIN_BACKGROUNDS[0];
  }, [customBgs, settings.activeBgId]);

  const existingUrls = useMemo(
    () =>
      new Set(
        nodes
          .filter((n) => n.type === "bookmark" && n.url)
          .map((n) => n.url as string)
      ),
    [nodes]
  );

  const activeRefreshingCount = Object.keys(refreshingIds).length;

  // Smart Paste URL Anywhere (Cmd/Ctrl+V outside inputs adds bookmark immediately!)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (
        bmModalOpen ||
        devToolsOpen ||
        paletteOpen ||
        importModalOpen ||
        studioModalOpen
      ) {
        return;
      }
      const pasted = e.clipboardData?.getData("text")?.trim();
      if (!pasted || !/^https?:\/\/\S+$/i.test(pasted)) return;
      e.preventDefault();
      const title = deriveTitleFromUrl(pasted);
      const siblings = nodes.filter((n) => n.parentId === currentFolderId);
      const maxOrder = siblings.reduce((m, s) => Math.max(m, s.order), -1);
      const created: BookmarkNode = {
        id: uid("bm"),
        parentId: currentFolderId,
        type: "bookmark",
        title,
        url: pasted,
        order: maxOrder + 1,
        createdAt: Date.now(),
      };
      persistNodes([...nodes, created]);
      triggerHdIconBatch([created]);
      showToast(fmt(loc.bookmarks.quickPasted, { title }));
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [
    bmModalOpen,
    devToolsOpen,
    paletteOpen,
    importModalOpen,
    studioModalOpen,
    nodes,
    currentFolderId,
    persistNodes,
    triggerHdIconBatch,
    showToast,
    settings.lang,
  ]);

  // Smooth GNOME Overview dimming driven by drawerOpen (zero full-screen blur animation overhead!)
  const isOverviewOpen = drawerOpen;
  const dynamicDimAlpha = Math.min(
    0.76,
    (settings.bgDim + (drawerOpen ? 52 : 0)) / 100
  );

  const handleDesktopWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (
      bmModalOpen ||
      importModalOpen ||
      studioModalOpen ||
      devToolsOpen ||
      paletteOpen ||
      calendarOpen ||
      treeDrawerOpen ||
      activityDrawerOpen
    ) {
      return;
    }
    if (Date.now() < wheelCooldownRef.current) return;

    // Scrolling down on Desktop smoothly opens the GNOME App Drawer
    if (!drawerOpen && e.deltaY > 24) {
      wheelCooldownRef.current = Date.now() + 420;
      setDrawerOpen(true);
      return;
    }

    // Scrolling back up at the top of App Drawer smoothly returns to Desktop!
    if (drawerOpen && e.deltaY < -24) {
      const scrollTop = drawerSectionRef.current?.scrollTop ?? 0;
      if (scrollTop <= 2) {
        wheelCooldownRef.current = Date.now() + 420;
        setDrawerOpen(false);
      }
    }
  };

  const handleDesktopContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (
      target.closest("button") ||
      target.closest("input") ||
      target.closest("textarea") ||
      target.closest("[role='dialog']") ||
      target.closest("[role='menu']")
    ) {
      return;
    }
    e.preventDefault();
    setItemCtxMenu(null);
    const x = Math.min(e.clientX, window.innerWidth - 240);
    const y = Math.min(e.clientY, window.innerHeight - 280);
    setCtxMenu({ x: Math.max(12, x), y: Math.max(48, y) });
  };

  return (
    <div
      onWheel={handleDesktopWheel}
      onContextMenu={handleDesktopContextMenu}
      className="relative h-screen w-screen overflow-hidden"
    >

      {/* =========================================================
          FIXED LIVE LIQUID SILK WALLPAPER (Hardware-adaptive + pauses when Drawer opens!)
         ========================================================= */}
      <div className="pointer-events-none fixed inset-0 -z-20 overflow-hidden">
        <div
          style={{
            filter:
              settings.bgBlur > 0 && perfTier !== "eco"
                ? `blur(${settings.bgBlur}px)`
                : undefined,
            transform: drawerOpen && perfTier === "ultra" ? "scale(1.03)" : "scale(1)",
          }}
          className="h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        >
          {activeBackground.kind === "live" ? (
            <LiveDevWallpaper
              theme={settings.theme}
              accentColor={settings.glass.accentColor}
              perfTier={perfTier}
              paused={drawerOpen}
            />
          ) : activeBackground.kind === "mesh" ? (
            <div
              style={{
                background:
                  settings.theme === "light" &&
                  activeBackground.id === "mesh-dev-obsidian"
                    ? BUILTIN_BACKGROUNDS[BUILTIN_BACKGROUNDS.length - 1].value
                    : activeBackground.value,
              }}
              className="h-full w-full"
            />
          ) : (
            <img
              src={activeBackground.value}
              alt="Wallpaper"
              className="h-full w-full object-cover"
            />
          )}
        </div>

        {/* Dynamic Contrast Veil */}
        <div
          style={{
            backgroundColor:
              settings.theme === "dark"
                ? `rgba(4, 7, 18, ${dynamicDimAlpha})`
                : `rgba(255, 255, 255, ${Math.min(0.45, dynamicDimAlpha * 0.65)})`,
          }}
          className="absolute inset-0 transition-colors duration-500"
        />
      </div>

      {/* Top OS Menu Bar (macOS / Ubuntu GNOME style) */}
      <DesktopTopBar
        lang={settings.lang}
        theme={settings.theme}
        editMode={editDesktopMode}
        desktopLocked={isDesktopLocked}
        widgets={settings.widgets}
        osMode={tabOsMode}
        workspaces={settings.workspaces || []}
        activeWorkspace={activeWorkspace}
        groupTabs={workspaceTabs}
        isGroupCollapsed={isGroupCollapsed}
        onSwitchToSingle={handleSwitchToSingle}
        onActivateWorkspace={handleActivateWorkspace}
        onCreateWorkspace={handleCreateWorkspace}
        onDeleteWorkspace={handleDeleteWorkspace}
        onFocusWorkspaceTab={handleFocusWorkspaceTab}
        onCloseWorkspaceTab={handleCloseWorkspaceTab}
        onToggleCollapseGroup={handleToggleCollapseGroup}
        onSaveWorkspaceTabs={handleSaveWorkspaceTabs}
        onCloseWorkspaceGroup={handleCloseWorkspaceGroup}
        onRefreshWorkspaceTabs={() => refreshWorkspaceTabs()}
        onToggleDesktopLocked={handleToggleDesktopLocked}
        onToggleEditMode={() => {
          setEditDesktopMode((v) => {
            const next = !v;
            if (next && isDesktopLocked) {
              updateSettings({ desktopLocked: false });
            }
            return next;
          });
        }}
        onToggleWidget={handleToggleWidget}
        onResetWidgets={handleResetWidgets}
        onOpenCalendar={() => setCalendarOpen(true)}
        onOpenPalette={() => setPaletteOpen(true)}
        onToggleLang={() =>
          updateSettings({
            lang: settings.lang === "fa" ? "en" : "fa",
          })
        }
        onToggleTheme={() =>
          updateSettings({
            theme: settings.theme === "dark" ? "light" : "dark",
          })
        }
        onOpenStudio={() => {
          setStudioTab(undefined);
          setStudioModalOpen(true);
        }}
        updateInfo={updateInfo}
      />

      {/* Apple Dynamic Island Focus Timer */}
      <Suspense fallback={null}>
        {focusOpen && (
          <FocusIsland
            visible={focusOpen}
            onClose={() => setFocusOpen(false)}
            lang={settings.lang}
          />
        )}
      </Suspense>

      {/* =========================================================
          STAGE 1: TRUE 100vh FREEFORM DESKTOP CANVAS
         ========================================================= */}
      <section
        style={{
          opacity: drawerOpen ? 0 : 1,
          transform: drawerOpen ? "scale(0.94)" : "scale(1)",
          pointerEvents: drawerOpen ? "none" : "auto",
        }}
        className="glass-scroll relative flex h-screen w-screen flex-col items-center justify-center gap-6 overflow-y-auto px-4 pb-24 pt-16 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] md:block md:overflow-hidden"
      >
        {/* Desktop Shortcuts Column (Bookmarks & Folders added to Desktop) */}
        {desktopShortcuts.length > 0 && (
          <div className="z-20 flex flex-wrap justify-center gap-3 md:absolute md:start-5 md:top-16 md:grid md:max-h-[72vh] md:grid-flow-col md:grid-rows-5 md:gap-4">
            {desktopShortcuts.map((item) => (
              <div
                key={item.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", item.id);
                }}
                onClick={(e) => {
                  if (item.type === "folder") {
                    setCurrentFolderId(item.id);
                    scrollToOverview();
                  } else if (item.nativeAppId) {
                    handleOpenNativeApp(item.nativeAppId);
                  } else if (item.url) {
                    openBookmarkUrl(item.url, e.metaKey || e.ctrlKey);
                  }
                }}
                onContextMenu={(e) => handleOpenItemCtxMenu(e, item)}
                className="group relative flex w-22 flex-col items-center gap-1.5 rounded-2xl p-1.5 select-none transition-all duration-200 hover:bg-white/8 active:scale-95 cursor-pointer"
              >
                <div className="liquid-squircle relative flex h-14 w-14 items-center justify-center rounded-[18px] p-2">
                  {item.type === "folder" ? (
                    <div className="relative flex items-center justify-center">
                      <Folder
                        className="h-7 w-7"
                        style={{
                          color: item.accentColor || "var(--lg-accent)",
                        }}
                      />
                      {item.specialVariant === "suggested" && (
                        <Sparkles className="absolute -end-1.5 -top-1.5 h-3.5 w-3.5 text-emerald-300" />
                      )}
                    </div>
                  ) : (
                    <BookmarkIcon
                      title={item.title}
                      url={item.url}
                      iconDataUrl={item.iconDataUrl}
                      fallbackPreset={item.fallbackPreset}
                      size="sm"
                      className="h-full w-full border-0 bg-transparent p-0 shadow-none"
                    />
                  )}

                  {editDesktopMode && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleDesktop(item);
                      }}
                      className="absolute -end-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white shadow cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <span
                  dir="auto"
                  className="line-clamp-2 max-w-[84px] text-center text-[11px] font-semibold leading-tight text-glass-primary drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]"
                >
                  {item.title}
                </span>

                {/* Full-title tooltip on hover */}
                <div className="pointer-events-none absolute -top-2 left-1/2 z-30 hidden w-max max-w-[220px] -translate-x-1/2 -translate-y-full translate-y-1 rounded-xl border border-white/20 bg-slate-950/92 px-2.5 py-1 text-center text-[11px] font-semibold text-white opacity-0 shadow-xl backdrop-blur-xl transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100 md:block">
                  {item.title}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Freeform Draggable Desktop Widgets */}
        {settings.widgets
          .filter((w) => w.enabled)
          .map((widget) => {
            if (widget.type === "clock") {
              return (
                <DraggableWidget
                  key={widget.id}
                  widget={widget}
                  lang={settings.lang}
                  editMode={editDesktopMode}
                  locked={isDesktopLocked}
                  onMove={handleMoveWidget}
                  onRemove={handleHideWidget}
                  onSettings={() => {
                    setStudioTab("clock");
                    setStudioModalOpen(true);
                  }}
                >
                  <ClockWidget
                    lang={settings.lang}
                    clock24h={settings.clock24h}
                    showSeconds={settings.showSeconds}
                    clock={settings.clock}
                    onToggle24h={() =>
                      updateSettings({ clock24h: !settings.clock24h })
                    }
                    onOpenCalendar={() => setCalendarOpen(true)}
                    onCustomizeClock={
                      isDesktopLocked && !editDesktopMode
                        ? undefined
                        : () => {
                            setStudioTab("clock");
                            setStudioModalOpen(true);
                          }
                    }
                  />
                </DraggableWidget>
              );
            }

            if (
              widget.type === "search" ||
              widget.type === "ai-search" ||
              widget.type === "web-search"
            ) {
              const searchVariant =
                widget.type === "ai-search"
                  ? "ai-only"
                  : widget.type === "web-search"
                    ? "search-only"
                    : "combined";
              return (
                <DraggableWidget
                  key={widget.id}
                  widget={widget}
                  lang={settings.lang}
                  editMode={editDesktopMode}
                  locked={isDesktopLocked}
                  onMove={handleMoveWidget}
                  onRemove={handleHideWidget}
                  className={
                    searchVariant === "combined"
                      ? "md:w-[min(92vw,660px)]"
                      : "md:w-[min(90vw,540px)]"
                  }
                >
                  <OmniSearchBar
                    lang={settings.lang}
                    variant={searchVariant}
                    searchMode={settings.searchMode || "search"}
                    defaultSearchId={
                      settings.defaultSearchId || settings.activeEngineId || "eng_google"
                    }
                    defaultAiId={settings.defaultAiId || "ai_gemini"}
                    customEngines={settings.customEngines}
                    onChangeSearchMode={(searchMode) =>
                      updateSettings({ searchMode })
                    }
                    onSelectDefaultSearch={(defaultSearchId) =>
                      updateSettings({
                        defaultSearchId,
                        activeEngineId: defaultSearchId,
                      })
                    }
                    onSelectDefaultAi={(defaultAiId) =>
                      updateSettings({ defaultAiId })
                    }
                    onAddCustomEngine={(eng) =>
                      updateSettings({
                        customEngines: [eng, ...settings.customEngines],
                      })
                    }
                    onDeleteCustomEngine={(id) =>
                      updateSettings({
                        customEngines: settings.customEngines.filter(
                          (e) => e.id !== id
                        ),
                        defaultSearchId:
                          settings.defaultSearchId === id
                            ? "eng_google"
                            : settings.defaultSearchId,
                        activeEngineId:
                          settings.activeEngineId === id
                            ? "eng_google"
                            : settings.activeEngineId,
                        defaultAiId:
                          settings.defaultAiId === id
                            ? "ai_gemini"
                            : settings.defaultAiId,
                      })
                    }
                  />
                </DraggableWidget>
              );
            }

            if (widget.type === "calendar") {
              return (
                <DraggableWidget
                  key={widget.id}
                  widget={widget}
                  lang={settings.lang}
                  editMode={editDesktopMode}
                  locked={isDesktopLocked}
                  onMove={handleMoveWidget}
                  onRemove={handleHideWidget}
                  className="md:w-[310px]"
                >
                  <Suspense fallback={null}>
                    <TripleCalendarWidget
                      lang={settings.lang}
                      calendarType={settings.calendarType}
                      onChangeCalendarType={(calendarType) =>
                        updateSettings({ calendarType })
                      }
                    />
                  </Suspense>
                </DraggableWidget>
              );
            }

            if (widget.type === "speedtest") {
              return (
                <DraggableWidget
                  key={widget.id}
                  widget={widget}
                  lang={settings.lang}
                  editMode={editDesktopMode}
                  locked={isDesktopLocked}
                  onMove={handleMoveWidget}
                  onRemove={handleHideWidget}
                  className="md:w-[270px]"
                >
                  <Suspense fallback={null}>
                    <SpeedTestWidget
                      lang={settings.lang}
                      onOpenFullApp={() => handleOpenNativeApp("speedtest")}
                    />
                  </Suspense>
                </DraggableWidget>
              );
            }

            return (
              <DraggableWidget
                key={widget.id}
                widget={widget}
                lang={settings.lang}
                editMode={editDesktopMode}
                locked={isDesktopLocked}
                onMove={handleMoveWidget}
                onRemove={handleHideWidget}
                className="md:w-[320px]"
              >
                <Suspense fallback={null}>
                  <ActivityPanel
                    lang={settings.lang}
                    existingUrls={existingUrls}
                    onQuickBookmark={(title, url) => {
                      handleSaveSingleBookmark({
                        title,
                        url,
                        parentId: currentFolderId,
                      });
                      showToast(loc.import.success);
                    }}
                  />
                </Suspense>
              </DraggableWidget>
            );
          })}

        {/* One-Time Subtle Onboarding Cue (auto-fades after 6s & never returns once discovered) */}
        <AnimatePresence>
          {showScrollHint && !drawerOpen && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 0.85, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              onClick={scrollToOverview}
              className="fixed bottom-20 left-1/2 z-20 hidden -translate-x-1/2 select-none items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-glass-muted transition-colors duration-200 hover:bg-white/10 hover:text-glass-primary md:inline-flex cursor-pointer"
            >
              <span>{loc.scrollForApps}</span>
              <ChevronDown className="animate-gentle-bob h-3.5 w-3.5" />
            </motion.button>
          )}
        </AnimatePresence>
      </section>

      {/* =========================================================
          STAGE 2: FULLSCREEN GNOME / macOS LAUNCHPAD APP DRAWER OVERLAY
         ========================================================= */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.section
            ref={drawerSectionRef}
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false);
            }}
            className="glass-scroll fixed inset-0 z-30 overflow-y-auto px-4 pb-28 pt-16 sm:px-8"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="mx-auto max-w-5xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-extrabold tracking-tight text-glass-primary sm:text-base">
                  {loc.topbar.drawerTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label={loc.common.close}
                  className="liquid-pill flex h-9 w-9 items-center justify-center rounded-full text-glass-secondary hover:text-glass-primary cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <Suspense fallback={null}>
                <BookmarkWorkspace
                  nodes={nodes}
                  currentFolderId={currentFolderId}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  lang={settings.lang}
                  layout={settings.layout}
                  refreshingIds={refreshingIds}
                  autoFocusSearch={drawerOpen}
                  onOpenNativeApp={handleOpenNativeApp}
                  onOpenInSidePanel={(url, title) =>
                    openInChromeSidePanel(url, title)
                  }
                  onOpenInWindow={(node) => {
                    if (node.url) {
                      openWebWindow(node.title, node.url, node.iconDataUrl);
                    }
                  }}
                  onContextMenuNode={handleOpenItemCtxMenu}
                  onNavigateFolder={(id) => {
                    setCurrentFolderId(id);
                    setSearchQuery("");
                  }}
                  onAddBookmark={() => {
                    setEditingNode(null);
                    setFolderParentOverride(undefined);
                    setBmModalMode("add-bookmark");
                    setBmModalOpen(true);
                  }}
                  onAddFolder={() => {
                    setEditingNode(null);
                    setFolderParentOverride(undefined);
                    setBmModalMode("add-folder");
                    setBmModalOpen(true);
                  }}
                  onRefreshAllIcons={handleRefreshAllIcons}
                  onEditNode={(node) => {
                    setEditingNode(node);
                    setFolderParentOverride(undefined);
                    setBmModalMode("edit-node");
                    setBmModalOpen(true);
                  }}
                  onDeleteNode={handleDeleteNode}
                  onMoveNodeModal={(node) => setMovingNode(node)}
                  onTogglePin={handleTogglePin}
                  onToggleDesktop={handleToggleDesktop}
                  onRefreshHdIcon={handleRefreshSingleHdIcon}
                  onStepOrder={handleStepOrder}
                  onReorderOrNest={handleReorderOrNest}
                  onDropIntoFolder={handleMoveIntoFolder}
                />
              </Suspense>

              <p className="mt-8 text-center text-[11px] font-medium text-glass-muted">
                {loc.topbar.closeDrawerHint}
              </p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* =========================================================
          TRUE OS DESKTOP RIGHT-CLICK CONTEXT MENU
         ========================================================= */}
      <AnimatePresence>
        {ctxMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            style={{ left: ctxMenu.x, top: ctxMenu.y }}
            dir={settings.lang === "fa" ? "rtl" : "ltr"}
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass-modal fixed z-50 w-56 rounded-[20px] p-1.5 text-xs font-semibold text-glass-primary shadow-2xl"
          >
            <button
              type="button"
              onClick={() => {
                setCtxMenu(null);
                setDrawerOpen(true);
              }}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
            >
              <LayoutGrid className="h-3.5 w-3.5 accent-text" />
              <span>{loc.topbar.ctxOpenApps}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCtxMenu(null);
                setEditDesktopMode((v) => !v);
              }}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
            >
              <Move className="h-3.5 w-3.5 text-emerald-400" />
              <span>
                {editDesktopMode
                  ? loc.topbar.doneEditing
                  : loc.topbar.editDesktop}
              </span>
            </button>

            <div className="my-1 h-px bg-white/12" />

            <button
              type="button"
              onClick={() => {
                setCtxMenu(null);
                setEditingNode(null);
                setFolderParentOverride(currentFolderId);
                setBmModalMode("add-bookmark");
                setBmModalOpen(true);
              }}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-sky-400" />
              <span>{loc.topbar.ctxNewBookmark}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCtxMenu(null);
                setEditingNode(null);
                setFolderParentOverride(currentFolderId);
                setBmModalMode("add-folder");
                setBmModalOpen(true);
              }}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5 text-violet-400" />
              <span>{loc.topbar.ctxNewFolder}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCtxMenu(null);
                reloadLiveChromeTree();
              }}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
              <span>{loc.topbar.ctxSyncChrome}</span>
            </button>

            <div className="my-1 h-px bg-white/12" />

            <button
              type="button"
              onClick={() => {
                setCtxMenu(null);
                setStudioTab("wallpapers");
                setStudioModalOpen(true);
              }}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5 text-amber-300" />
              <span>{loc.topbar.ctxChangeWallpaper}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCtxMenu(null);
                setStudioTab("glass");
                setStudioModalOpen(true);
              }}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 accent-text" />
              <span>{loc.topbar.ctxGlassStudio}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =========================================================
          UNIVERSAL RIGHT-CLICK CONTEXT MENU (Web Sites vs Native TabOS Apps)
         ========================================================= */}
      <AnimatePresence>
        {itemCtxMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            style={{ left: itemCtxMenu.x, top: itemCtxMenu.y }}
            dir={settings.lang === "fa" ? "rtl" : "ltr"}
            role="menu"
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
            className="liquid-glass-modal fixed z-[60] w-60 rounded-[20px] p-1.5 text-xs font-semibold text-glass-primary shadow-2xl"
          >
            {itemCtxMenu.kind === "site" && itemCtxMenu.node.url && (
              <>
                <div className="truncate px-3 py-1.5 text-[11px] font-bold text-glass-muted">
                  {itemCtxMenu.node.title}
                </div>
                <div className="my-0.5 h-px bg-white/10" />

                <button
                  type="button"
                  onClick={() => {
                    const url = itemCtxMenu.node.url!;
                    setItemCtxMenu(null);
                    openBookmarkUrl(url, true);
                  }}
                  className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
                  <span>{loc.bookmarks.openInNewTab}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const { url, title } = itemCtxMenu.node;
                    setItemCtxMenu(null);
                    if (url) openInChromeSidePanel(url, title);
                  }}
                  className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
                >
                  <PanelRight className="h-3.5 w-3.5 text-violet-400" />
                  <span>{loc.bookmarks.openInSidePanel}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const { title, url, iconDataUrl } = itemCtxMenu.node;
                    setItemCtxMenu(null);
                    if (url) openWebWindow(title, url, iconDataUrl);
                  }}
                  className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
                >
                  <AppWindow className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{loc.bookmarks.openInWindow}</span>
                </button>

                <div className="my-1 h-px bg-white/12" />

                <button
                  type="button"
                  onClick={() => {
                    const node = itemCtxMenu.node;
                    setItemCtxMenu(null);
                    handleTogglePin(node);
                  }}
                  className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
                >
                  <Pin className="h-3.5 w-3.5 text-amber-400" />
                  <span>
                    {itemCtxMenu.node.pinned
                      ? loc.bookmarks.unpin
                      : loc.bookmarks.pin}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const node = itemCtxMenu.node;
                    setItemCtxMenu(null);
                    handleToggleDesktop(node);
                  }}
                  className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
                >
                  <Monitor className="h-3.5 w-3.5 text-sky-400" />
                  <span>
                    {itemCtxMenu.node.onDesktop
                      ? loc.bookmarks.removeFromDesktop
                      : loc.bookmarks.addToDesktop}
                  </span>
                </button>

                {!itemCtxMenu.node.isSystem && (
                  <>
                    <div className="my-1 h-px bg-white/12" />
                    <button
                      type="button"
                      onClick={() => {
                        const node = itemCtxMenu.node;
                        setItemCtxMenu(null);
                        setEditingNode(node);
                        setFolderParentOverride(undefined);
                        setBmModalMode("edit-node");
                        setBmModalOpen(true);
                      }}
                      className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5 accent-text" />
                      <span>{loc.bookmarks.edit}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const node = itemCtxMenu.node;
                        setItemCtxMenu(null);
                        handleDeleteNode(node);
                      }}
                      className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{loc.bookmarks.delete}</span>
                    </button>
                  </>
                )}
              </>
            )}

            {itemCtxMenu.kind === "native" && (() => {
              const appId = itemCtxMenu.appId;
              const def = getNativeAppDef(appId);
              const title = settings.lang === "fa" ? def.titleFa : def.titleEn;
              const currentDockApps = settings.dock?.pinnedSystemApps || [];
              const isInDock = currentDockApps.includes(appId);
              const openWin = desktopWindows.find(
                (w) => w.kind === "native" && w.nativeAppId === appId
              );
              const isOverlayOpen =
                (appId === "devtools" && devToolsOpen) ||
                (appId === "focus" && focusOpen);

              return (
                <>
                  <div className="truncate px-3 py-1.5 text-[11px] font-bold text-glass-muted">
                    {title}
                  </div>
                  <div className="my-0.5 h-px bg-white/10" />

                  <button
                    type="button"
                    onClick={() => {
                      setItemCtxMenu(null);
                      handleOpenNativeApp(appId);
                    }}
                    className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
                  >
                    <AppWindow className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{loc.bookmarks.openAppWindow}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setItemCtxMenu(null);
                      const nextApps = isInDock
                        ? currentDockApps.filter((id) => id !== appId)
                        : [...currentDockApps, appId];
                      updateSettings({
                        dock: {
                          ...(settings.dock || {
                            iconSize: 44,
                            magnification: true,
                            magnificationScale: 1.5,
                            showLabels: true,
                            pinnedSystemApps: [],
                          }),
                          pinnedSystemApps: nextApps,
                        },
                      });
                    }}
                    className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
                  >
                    <Pin className="h-3.5 w-3.5 text-amber-400" />
                    <span>
                      {isInDock
                        ? loc.bookmarks.removeFromDock
                        : loc.bookmarks.showInDock}
                    </span>
                  </button>

                  {(openWin || isOverlayOpen) && (
                    <>
                      <div className="my-1 h-px bg-white/12" />
                      <button
                        type="button"
                        onClick={() => {
                          setItemCtxMenu(null);
                          if (openWin) {
                            closeDesktopWindow(openWin.id);
                          } else if (appId === "devtools") {
                            setDevToolsOpen(false);
                          } else if (appId === "focus") {
                            setFocusOpen(false);
                          }
                        }}
                        className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>{loc.bookmarks.closeAppWindow}</span>
                      </button>
                    </>
                  )}
                </>
              );
            })()}

            {itemCtxMenu.kind === "window" && (
              <>
                <div className="truncate px-3 py-1.5 text-[11px] font-bold text-glass-muted">
                  {itemCtxMenu.win.title}
                </div>
                <div className="my-0.5 h-px bg-white/10" />

                {itemCtxMenu.win.kind === "web" && itemCtxMenu.win.url && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const url = itemCtxMenu.win.url!;
                        setItemCtxMenu(null);
                        openBookmarkUrl(url, true);
                      }}
                      className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
                      <span>{loc.bookmarks.openInNewTab}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const { url, title } = itemCtxMenu.win;
                        setItemCtxMenu(null);
                        if (url) openInChromeSidePanel(url, title);
                      }}
                      className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 hover:bg-white/14 cursor-pointer"
                    >
                      <PanelRight className="h-3.5 w-3.5 text-violet-400" />
                      <span>{loc.bookmarks.openInSidePanel}</span>
                    </button>

                    <div className="my-1 h-px bg-white/12" />
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const winId = itemCtxMenu.win.id;
                    setItemCtxMenu(null);
                    closeDesktopWindow(winId);
                  }}
                  className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{loc.bookmarks.closeAppWindow}</span>
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* =========================================================
          MULTI-WINDOW FLOATING DESKTOP WINDOWS (Native Apps + Web Apps!)
         ========================================================= */}
      <Suspense fallback={null}>
        <AnimatePresence>
          {desktopWindows.map((win) => {
          const maxZ = desktopWindows.reduce(
            (m, item) => (item.minimized ? m : Math.max(m, item.zIndex)),
            0
          );
          return (
            <DesktopWindow
              key={win.id}
              win={win}
              isFocused={win.zIndex === maxZ}
              onFocus={() => focusDesktopWindow(win.id)}
              onClose={() => closeDesktopWindow(win.id)}
              onMinimize={() =>
                setDesktopWindows((prev) =>
                  prev.map((w) =>
                    w.id === win.id ? { ...w, minimized: true } : w
                  )
                )
              }
              onToggleMaximize={() =>
                setDesktopWindows((prev) =>
                  prev.map((w) =>
                    w.id === win.id ? { ...w, maximized: !w.maximized } : w
                  )
                )
              }
              onMove={(x, y) =>
                setDesktopWindows((prev) =>
                  prev.map((w) => (w.id === win.id ? { ...w, x, y } : w))
                )
              }
              onResize={(width, height, x, y) =>
                setDesktopWindows((prev) =>
                  prev.map((w) =>
                    w.id === win.id
                      ? {
                          ...w,
                          width,
                          height,
                          x: x !== undefined ? x : w.x,
                          y: y !== undefined ? y : w.y,
                        }
                      : w
                  )
                )
              }
              onReloadWeb={
                win.kind === "web"
                  ? () =>
                      setWebReloadKeys((prev) => ({
                        ...prev,
                        [win.id]: (prev[win.id] || 0) + 1,
                      }))
                  : undefined
              }
            >
              {win.kind === "web" && win.url ? (
                <iframe
                  key={`${win.id}_${webReloadKeys[win.id] || 0}`}
                  src={win.url}
                  title={win.title}
                  className="h-full w-full border-0 bg-white"
                  allow="clipboard-read; clipboard-write; fullscreen; microphone; camera"
                />
              ) : win.nativeAppId === "calculator" ? (
                <CalculatorApp />
              ) : win.nativeAppId === "notes" ? (
                <NotesApp lang={settings.lang} />
              ) : win.nativeAppId === "sticky-notes" ? (
                <StickyNotesApp lang={settings.lang} />
              ) : win.nativeAppId === "speedtest" ? (
                <SpeedTestApp lang={settings.lang} />
              ) : win.nativeAppId === "calendar" ? (
                <div className="glass-scroll h-full overflow-y-auto p-3">
                  <TripleCalendarWidget
                    lang={settings.lang}
                    calendarType={settings.calendarType}
                    onChangeCalendarType={(calendarType) =>
                      updateSettings({ calendarType })
                    }
                  />
                </div>
              ) : win.nativeAppId === "history" ? (
                <div className="h-full p-3">
                  <ActivityPanel
                    lang={settings.lang}
                    existingUrls={existingUrls}
                    embedded
                    onQuickBookmark={(title, url) => {
                      handleSaveSingleBookmark({
                        title,
                        url,
                        parentId: currentFolderId,
                      });
                      showToast(loc.import.success);
                    }}
                  />
                </div>
              ) : win.nativeAppId === "folder-tree" ? (
                <div className="h-full p-3">
                  <FolderTreeSidebar
                    nodes={nodes}
                    currentFolderId={currentFolderId}
                    lang={settings.lang}
                    embedded
                    onSelectFolder={(id) => {
                      setCurrentFolderId(id);
                      setSearchQuery("");
                      scrollToOverview();
                    }}
                    onCreateSubfolder={(parentId) => {
                      setEditingNode(null);
                      setFolderParentOverride(parentId);
                      setBmModalMode("add-folder");
                      setBmModalOpen(true);
                    }}
                    onDropNodeIntoFolder={handleMoveIntoFolder}
                  />
                </div>
              ) : null}
            </DesktopWindow>
          );
        })}
        </AnimatePresence>
      </Suspense>

      {/* =========================================================
          BOTTOM OS TASKBAR DOCK (Show Apps + Pinned Bookmarks + System Tools + Open Windows)
         ========================================================= */}
      <DesktopDock
        lang={settings.lang}
        dockConfig={
          settings.dock || {
            iconSize: 44,
            magnification: true,
            magnificationScale: 1.5,
            showLabels: true,
            pinnedSystemApps: [
              "devtools",
              "calendar",
              "history",
              "folder-tree",
              "focus",
            ],
          }
        }
        pinnedBookmarks={pinnedDockNodes}
        openWindows={desktopWindows}
        isOverviewOpen={isOverviewOpen}
        activeNativeApps={
          new Set<NativeAppId>([
            ...(devToolsOpen ? (["devtools"] as NativeAppId[]) : []),
            ...(calendarOpen ? (["calendar"] as NativeAppId[]) : []),
            ...(activityDrawerOpen ? (["history"] as NativeAppId[]) : []),
            ...(treeDrawerOpen ? (["folder-tree"] as NativeAppId[]) : []),
            ...(focusOpen ? (["focus"] as NativeAppId[]) : []),
            ...desktopWindows
              .filter((w) => w.kind === "native" && w.nativeAppId && !w.minimized)
              .map((w) => w.nativeAppId as NativeAppId),
          ])
        }
        onToggleOverview={() =>
          isOverviewOpen ? scrollToDesktop() : scrollToOverview()
        }
        onOpenFolderShortcut={(folderId) => {
          setCurrentFolderId(folderId);
          scrollToOverview();
        }}
        onCommitPinnedOrder={handleCommitPinnedDockOrder}
        onPinToDock={handlePinToDockById}
        onUnpinFromDock={handleUnpinFromDockById}
        onOpenNativeApp={handleOpenNativeApp}
        onFocusWindow={focusDesktopWindow}
        onCloseWindow={closeDesktopWindow}
        onContextMenuBookmark={handleOpenItemCtxMenu}
        onContextMenuNativeApp={handleOpenNativeCtxMenu}
        onContextMenuWindow={handleOpenWindowCtxMenu}
      />

      {/* Triple Calendar Floating Modal (opens cleanly from Dock or Date Pill) */}
      <Dialog.Root open={calendarOpen} onOpenChange={setCalendarOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm" />
          <Dialog.Content
            dir={settings.lang === "fa" ? "rtl" : "ltr"}
            className="liquid-glass-modal fixed left-1/2 top-1/2 z-50 w-[calc(100vw-24px)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-[30px] p-2 outline-none"
          >
            <Dialog.Title className="sr-only">{loc.calendar.title}</Dialog.Title>
            {calendarOpen && (
              <Suspense fallback={null}>
                <TripleCalendarWidget
                  lang={settings.lang}
                  calendarType={settings.calendarType}
                  onChangeCalendarType={(calendarType) =>
                    updateSettings({ calendarType })
                  }
                />
              </Suspense>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Slide-over Liquid Glass Drawer: Infinite Folder Tree */}
      <Dialog.Root open={treeDrawerOpen} onOpenChange={setTreeDrawerOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm" />
          <Dialog.Content
            dir={settings.lang === "fa" ? "rtl" : "ltr"}
            className="liquid-glass-modal fixed inset-y-4 start-4 z-50 flex w-[calc(100vw-32px)] max-w-xs flex-col rounded-[30px] p-4 outline-none"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <Dialog.Title className="text-sm font-extrabold text-glass-primary">
                {loc.bookmarks.folderTree}
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label={loc.common.close}
                  className="liquid-pill flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
            <div className="flex-1 overflow-y-auto">
              {treeDrawerOpen && (
                <Suspense fallback={null}>
                  <FolderTreeSidebar
                    nodes={nodes}
                    currentFolderId={currentFolderId}
                    lang={settings.lang}
                    embedded
                    onSelectFolder={(id) => {
                      setCurrentFolderId(id);
                      setSearchQuery("");
                      setTreeDrawerOpen(false);
                      scrollToOverview();
                    }}
                    onCreateSubfolder={(pid) => {
                      setEditingNode(null);
                      setFolderParentOverride(pid);
                      setBmModalMode("add-folder");
                      setBmModalOpen(true);
                    }}
                    onDropNodeIntoFolder={handleMoveIntoFolder}
                  />
                </Suspense>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Slide-over Liquid Glass Drawer: Tabs & History */}
      <Dialog.Root
        open={activityDrawerOpen}
        onOpenChange={setActivityDrawerOpen}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm" />
          <Dialog.Content
            dir={settings.lang === "fa" ? "rtl" : "ltr"}
            className="liquid-glass-modal fixed inset-y-4 start-4 z-50 flex w-[calc(100vw-32px)] max-w-sm flex-col rounded-[30px] p-4 outline-none"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <Dialog.Title className="text-sm font-extrabold text-glass-primary">
                {loc.activity.title}
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label={loc.common.close}
                  className="liquid-pill flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
            <div className="flex-1 overflow-y-auto">
              {activityDrawerOpen && (
                <Suspense fallback={null}>
                  <ActivityPanel
                    lang={settings.lang}
                    existingUrls={existingUrls}
                    embedded
                    onQuickBookmark={(title, url) => {
                      handleSaveSingleBookmark({
                        title,
                        url,
                        parentId: currentFolderId,
                      });
                      showToast(loc.import.success);
                    }}
                  />
                </Suspense>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Subtle Floating Toast */}
      <AnimatePresence>
        {(toastMessage || activeRefreshingCount > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            className="liquid-glass fixed bottom-22 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-glass-primary"
          >
            {toastMessage ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>{toastMessage}</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin accent-text" />
                <span>
                  {loc.bookmarks.fetchingHdIcons} (
                  {formatDigits(activeRefreshingCount, settings.lang)})
                </span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lazy-Loaded On-Demand Modals */}
      <Suspense fallback={null}>
        {bmModalOpen && (
          <BookmarkModal
            open={bmModalOpen}
            onOpenChange={setBmModalOpen}
            mode={bmModalMode}
            editingNode={editingNode}
            currentFolderId={
              folderParentOverride !== undefined
                ? folderParentOverride
                : currentFolderId
            }
            nodes={nodes}
            lang={settings.lang}
            onSaveSingleBookmark={handleSaveSingleBookmark}
            onSaveFolder={handleSaveFolder}
          />
        )}

        {importModalOpen && (
          <SmartImportModal
            open={importModalOpen}
            onOpenChange={setImportModalOpen}
            nodes={nodes}
            currentFolderId={currentFolderId}
            lang={settings.lang}
            onImportNodes={handleImportNodes}
            onImportBulkLinks={handleImportBulkLinks}
          />
        )}

        {studioModalOpen && (
          <StudioModal
            open={studioModalOpen}
            onOpenChange={(open) => {
              setStudioModalOpen(open);
              if (!open) setStudioTab(undefined);
            }}
            initialTab={studioTab}
            settings={settings}
            customBackgrounds={customBgs}
            onUpdateSettings={updateSettings}
            onAddCustomBackground={handleAddCustomBg}
            onDeleteCustomBackground={handleDeleteCustomBg}
            onExportJsonBackup={handleExportJsonBackup}
            onUpdateInfoChange={setUpdateInfo}
          />
        )}

        {movingNode && (
          <MoveNodeModal
            open={Boolean(movingNode)}
            onOpenChange={(open) => {
              if (!open) setMovingNode(null);
            }}
            movingNode={movingNode}
            nodes={nodes}
            lang={settings.lang}
            onConfirmMove={handleMoveIntoFolder}
          />
        )}

        {devToolsOpen && (
          <DevToolsModal
            open={devToolsOpen}
            onOpenChange={setDevToolsOpen}
            lang={settings.lang}
            initialTool={devInitialTool}
          />
        )}

        {paletteOpen && (
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            nodes={nodes}
            lang={settings.lang}
            theme={settings.theme}
            onNavigateFolder={(id) => {
              setCurrentFolderId(id);
              setSearchQuery("");
              scrollToOverview();
            }}
            onOpenDevTool={(toolId) => {
              setDevInitialTool(toolId);
              setDevToolsOpen(true);
            }}
            onToggleTheme={() =>
              updateSettings({
                theme: settings.theme === "dark" ? "light" : "dark",
              })
            }
            onStartFocus={() => setFocusOpen(true)}
            onOpenStudio={() => setStudioModalOpen(true)}
            onOpenImport={() => setImportModalOpen(true)}
            onAddBookmark={() => {
              setEditingNode(null);
              setFolderParentOverride(undefined);
              setBmModalMode("add-bookmark");
              setBmModalOpen(true);
            }}
            onAddFolder={() => {
              setEditingNode(null);
              setFolderParentOverride(undefined);
              setBmModalMode("add-folder");
              setBmModalOpen(true);
            }}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
