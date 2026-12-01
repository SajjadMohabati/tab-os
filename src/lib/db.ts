import type {
  AppSettings,
  BackgroundItem,
  BookmarkNode,
  DesktopWidgetItem,
  GlassPresetId,
  LiquidGlassConfig,
  NodeMetaOverlay,
} from "../types";

export const DEFAULT_WIDGETS: DesktopWidgetItem[] = [
  { id: "w_clock", type: "clock", enabled: true, x: 50, y: 38 },
  { id: "w_search", type: "search", enabled: true, x: 50, y: 58 },
  { id: "w_ai_search", type: "ai-search", enabled: false, x: 50, y: 54 },
  { id: "w_web_search", type: "web-search", enabled: false, x: 50, y: 68 },
  { id: "w_calendar", type: "calendar", enabled: false, x: 18, y: 46 },
  { id: "w_activity", type: "activity", enabled: false, x: 82, y: 46 },
  { id: "w_speedtest", type: "speedtest", enabled: false, x: 18, y: 74 },
];

const DB_NAME = "tab_os_db";
const DB_VERSION = 1;

export const GLASS_PRESETS: Record<
  Exclude<GlassPresetId, "custom">,
  { nameFa: string; nameEn: string; config: Omit<LiquidGlassConfig, "accentColor"> }
> = {
  crystal: {
    nameFa: "کریستال اپل (شفاف و درخشان)",
    nameEn: "Apple Crystal",
    config: {
      preset: "crystal",
      blur: 24,
      opacity: 10,
      saturation: 205,
      borderGlow: 68,
      refraction: 55,
    },
  },
  frosted: {
    nameFa: "یخ‌زده ملایم (Tahoe Frost)",
    nameEn: "Tahoe Frosted",
    config: {
      preset: "frosted",
      blur: 36,
      opacity: 22,
      saturation: 175,
      borderGlow: 50,
      refraction: 30,
    },
  },
  obsidian: {
    nameFa: "دودی لوکس (Obsidian)",
    nameEn: "Smoked Obsidian",
    config: {
      preset: "obsidian",
      blur: 28,
      opacity: 38,
      saturation: 150,
      borderGlow: 35,
      refraction: 20,
    },
  },
  prism: {
    nameFa: "منشور رنگین‌کمانی (Prism)",
    nameEn: "Chromatic Prism",
    config: {
      preset: "prism",
      blur: 20,
      opacity: 12,
      saturation: 240,
      borderGlow: 92,
      refraction: 85,
    },
  },
};

export const ACCENT_PALETTE = [
  { id: "silver", nameFa: "نقره‌ای اپل", nameEn: "Ice Silver", hex: "#e2e8f0" },
  { id: "sapphire", nameFa: "آبی یاقوتی", nameEn: "Sapphire", hex: "#60a5fa" },
  { id: "amethyst", nameFa: "بنفش آرام", nameEn: "Amethyst", hex: "#a78bfa" },
  { id: "emerald", nameFa: "زمردی", nameEn: "Emerald", hex: "#34d399" },
  { id: "amber", nameFa: "طلایی گرم", nameEn: "Warm Gold", hex: "#fbbf24" },
  { id: "rose", nameFa: "رزگلد", nameEn: "Rose Gold", hex: "#fb7185" },
];

export const BUILTIN_BACKGROUNDS: BackgroundItem[] = [
  {
    id: "live-dev-aurora",
    nameFa: "والپیپر زنده برنامه‌نویسی (پیش‌فرض)",
    nameEn: "Live Dev Constellation",
    kind: "live",
    value: "dev-constellation",
    createdAt: 0,
  },
  {
    id: "mesh-dev-obsidian",
    nameFa: "ابسیدین تاریک ثابت",
    nameEn: "Dev Obsidian Static",
    kind: "mesh",
    value:
      "radial-gradient(60% 50% at 18% 15%, rgba(16, 185, 129, 0.16) 0%, transparent 58%), radial-gradient(65% 55% at 84% 22%, rgba(56, 189, 248, 0.18) 0%, transparent 60%), radial-gradient(55% 45% at 50% 92%, rgba(99, 102, 241, 0.16) 0%, transparent 62%), linear-gradient(160deg, #03050a 0%, #070b14 48%, #05070e 100%)",
    createdAt: 1,
  },
  {
    id: "mesh-cosmic-vortex",
    nameFa: "سحابی عمیق (Cosmic)",
    nameEn: "Deep Cosmic Vortex",
    kind: "mesh",
    value:
      "radial-gradient(52% 48% at 50% 56%, rgba(251, 146, 60, 0.42) 0%, rgba(236, 72, 153, 0.24) 36%, transparent 72%), radial-gradient(80% 70% at 18% 20%, rgba(59, 130, 246, 0.34) 0%, transparent 62%), radial-gradient(75% 70% at 85% 24%, rgba(139, 92, 246, 0.34) 0%, transparent 62%), linear-gradient(155deg, #040615 0%, #090c24 50%, #0d0821 100%)",
    createdAt: 1,
  },
  {
    id: "mesh-tahoe-silk",
    nameFa: "ابریشم اقیانوسی (Tahoe)",
    nameEn: "Tahoe Ocean Silk",
    kind: "mesh",
    value:
      "radial-gradient(85% 75% at 22% 18%, rgba(56, 189, 248, 0.38) 0%, transparent 58%), radial-gradient(80% 75% at 78% 80%, rgba(99, 102, 241, 0.4) 0%, transparent 62%), radial-gradient(60% 55% at 62% 28%, rgba(192, 132, 252, 0.24) 0%, transparent 60%), linear-gradient(160deg, #050a18 0%, #0a1428 52%, #0d102b 100%)",
    createdAt: 2,
  },
  {
    id: "mesh-nordic-calm",
    nameFa: "آرامش شمال (Nordic)",
    nameEn: "Nordic Calm",
    kind: "mesh",
    value:
      "radial-gradient(85% 75% at 15% 20%, rgba(45, 212, 191, 0.32) 0%, transparent 58%), radial-gradient(80% 70% at 85% 75%, rgba(56, 189, 248, 0.28) 0%, transparent 60%), linear-gradient(145deg, #040d11 0%, #081b24 52%, #0a1324 100%)",
    createdAt: 3,
  },
  {
    id: "mesh-sonoma-dusk",
    nameFa: "غروب کالیفرنیا (Sonoma)",
    nameEn: "Sonoma Horizon",
    kind: "mesh",
    value:
      "radial-gradient(78% 68% at 50% 82%, rgba(244, 114, 182, 0.36) 0%, transparent 58%), radial-gradient(75% 65% at 20% 25%, rgba(129, 140, 248, 0.32) 0%, transparent 60%), radial-gradient(65% 55% at 80% 35%, rgba(251, 191, 36, 0.22) 0%, transparent 58%), linear-gradient(165deg, #0c071c 0%, #170d2b 52%, #1d1024 100%)",
    createdAt: 4,
  },
  {
    id: "mesh-pure-carbon",
    nameFa: "گرافیت مینیمال (Carbon)",
    nameEn: "Pure Carbon Silk",
    kind: "mesh",
    value:
      "radial-gradient(75% 55% at 50% 0%, rgba(226, 232, 240, 0.16) 0%, transparent 62%), radial-gradient(65% 55% at 85% 95%, rgba(148, 163, 184, 0.12) 0%, transparent 62%), linear-gradient(180deg, #07080d 0%, #0c0e15 55%, #06070a 100%)",
    createdAt: 5,
  },
  {
    id: "mesh-crystal-morning",
    nameFa: "بلور صبحگاهی (تم روشن)",
    nameEn: "Crystal Morning",
    kind: "mesh",
    value:
      "radial-gradient(90% 80% at 15% 15%, rgba(186, 230, 253, 0.85) 0%, transparent 58%), radial-gradient(85% 80% at 85% 25%, rgba(233, 213, 255, 0.78) 0%, transparent 58%), radial-gradient(90% 85% at 50% 90%, rgba(254, 215, 170, 0.65) 0%, transparent 62%), linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 52%, #fff7ed 100%)",
    createdAt: 6,
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  lang: "en",
  theme: "dark",
  calendarType: "gregorian",
  clock24h: true,
  showSeconds: false,
  clock: {
    font: "sf-rounded",
    style: "liquid-glass",
    colorTheme: "crystal",
    customColor: "#38bdf8",
    fontSize: 144,
    letterSpacing: -2,
    glow: 36,
    weight: "extrabold",
    persianDigits: false,
    dateStyle: "pill",
    showJalali: true,
    showHijri: true,
    showGregorian: true,
    showDayProgress: false,
    showGreeting: true,
    customGreeting: "",
  },
  widgets: DEFAULT_WIDGETS,
  activeBgId: "live-dev-aurora",
  bgBlur: 0,
  bgDim: 10,
  searchMode: "search",
  defaultSearchId: "eng_google",
  activeEngineId: "eng_google",
  defaultAiId: "ai_gemini",
  customEngines: [],
  glass: {
    ...GLASS_PRESETS.crystal.config,
    opacity: 14,
    accentColor: "#38bdf8",
  },
  layout: {
    mode: "zen",
    showClock: true,
    showCalendar: false,
    showSearch: true,
    showActivityWidget: false,
    bookmarkStyle: "squircle",
    iconSize: "md",
    iconRadius: 18,
  },
  dock: {
    iconSize: 36,
    magnification: true,
    magnificationScale: 1.8,
    showLabels: true,
    pinnedSystemApps: ["devtools", "calendar", "history", "folder-tree", "focus"],
  },
  osMode: "single",
  workspaces: [],
  activeWorkspaceId: null,
  desktopLocked: true,
  perfMode: "auto",
};

export const INITIAL_SEED_NODES: BookmarkNode[] = [
  // Single distinct curated folder for all suggested starter apps (keeps root 100% clean!)
  {
    id: "fld_suggested_devtab",
    parentId: null,
    type: "folder",
    title: "TabOS Picks",
    order: 0,
    accentColor: "#34d399",
    specialVariant: "suggested",
    onDesktop: false,
    createdAt: 100,
  },
  {
    id: "bm_github",
    parentId: "fld_suggested_devtab",
    type: "bookmark",
    title: "GitHub",
    url: "https://github.com",
    order: 0,
    pinned: true,
    fallbackPreset: "aurora-code",
    createdAt: 101,
  },
  {
    id: "bm_youtube",
    parentId: "fld_suggested_devtab",
    type: "bookmark",
    title: "YouTube",
    url: "https://youtube.com",
    order: 1,
    pinned: true,
    fallbackPreset: "coral-video",
    createdAt: 102,
  },
  {
    id: "bm_chatgpt",
    parentId: "fld_suggested_devtab",
    type: "bookmark",
    title: "ChatGPT",
    url: "https://chatgpt.com",
    order: 2,
    pinned: true,
    fallbackPreset: "violet-ai",
    createdAt: 103,
  },
  {
    id: "bm_claude",
    parentId: "fld_suggested_devtab",
    type: "bookmark",
    title: "Claude",
    url: "https://claude.ai",
    order: 3,
    fallbackPreset: "violet-ai",
    createdAt: 104,
  },
  {
    id: "bm_figma",
    parentId: "fld_suggested_devtab",
    type: "bookmark",
    title: "Figma",
    url: "https://figma.com",
    order: 4,
    fallbackPreset: "fuchsia-design",
    createdAt: 105,
  },
  {
    id: "bm_gmail",
    parentId: "fld_suggested_devtab",
    type: "bookmark",
    title: "Gmail",
    url: "https://mail.google.com",
    order: 5,
    fallbackPreset: "sky-mail",
    createdAt: 106,
  },
  {
    id: "bm_telegram",
    parentId: "fld_suggested_devtab",
    type: "bookmark",
    title: "Telegram",
    url: "https://web.telegram.org",
    order: 6,
    fallbackPreset: "sky-mail",
    createdAt: 107,
  },
  {
    id: "bm_vibefarsi",
    parentId: "fld_suggested_devtab",
    type: "bookmark",
    title: "VibeFarsi",
    url: "https://vibefarsi.ir",
    order: 7,
    fallbackPreset: "aurora-code",
    createdAt: 108,
  },
  {
    id: "bm_local3000",
    parentId: "fld_suggested_devtab",
    type: "bookmark",
    title: "Localhost :3000",
    url: "http://localhost:3000",
    order: 8,
    fallbackPreset: "slate-server",
    createdAt: 109,
  },
];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("nodes")) {
        db.createObjectStore("nodes", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("backgrounds")) {
        db.createObjectStore("backgrounds", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("kv")) {
        db.createObjectStore("kv");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function mergeDefaultWidgets(
  saved?: DesktopWidgetItem[]
): DesktopWidgetItem[] {
  if (!Array.isArray(saved) || saved.length === 0) return DEFAULT_WIDGETS;
  const existingTypes = new Set(saved.map((w) => w.type));
  const missing = DEFAULT_WIDGETS.filter((w) => !existingTypes.has(w.type));
  return [...saved, ...missing];
}

const FAST_SETTINGS_KEY = "tab_os_settings_v7";

/** Synchronous zero-flash settings bootstrap before IndexedDB resolves */
export function getFastCachedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(FAST_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      customEngines: Array.isArray(parsed.customEngines)
        ? parsed.customEngines
        : [],
      widgets: mergeDefaultWidgets(parsed.widgets),
      clock: { ...DEFAULT_SETTINGS.clock, ...(parsed.clock || {}) },
      glass: { ...DEFAULT_SETTINGS.glass, ...(parsed.glass || {}) },
      layout: { ...DEFAULT_SETTINGS.layout, ...(parsed.layout || {}) },
      dock: { ...DEFAULT_SETTINGS.dock!, ...(parsed.dock || {}) },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function loadAppState(): Promise<{
  nodes: BookmarkNode[];
  customBackgrounds: BackgroundItem[];
  settings: AppSettings;
}> {
  try {
    const db = await openDb();
    const tx = db.transaction(["nodes", "backgrounds", "kv"], "readonly");
    const nodesReq = tx.objectStore("nodes").getAll();
    const bgsReq = tx.objectStore("backgrounds").getAll();
    const seededReq = tx.objectStore("kv").get("seeded_v1");
    const settingsReq = tx.objectStore("kv").get("settings_v7");

    const [nodes, customBackgrounds, seeded, savedSettings] = await Promise.all([
      new Promise<BookmarkNode[]>((res, rej) => {
        nodesReq.onsuccess = () => res(nodesReq.result || []);
        nodesReq.onerror = () => rej(nodesReq.error);
      }),
      new Promise<BackgroundItem[]>((res, rej) => {
        bgsReq.onsuccess = () => res(bgsReq.result || []);
        bgsReq.onerror = () => rej(bgsReq.error);
      }),
      new Promise<boolean>((res) => {
        seededReq.onsuccess = () => res(Boolean(seededReq.result));
        seededReq.onerror = () => res(false);
      }),
      new Promise<Partial<AppSettings> | undefined>((res) => {
        settingsReq.onsuccess = () => res(settingsReq.result);
        settingsReq.onerror = () => res(undefined);
      }),
    ]);

    const mergedSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
      customEngines: Array.isArray(savedSettings?.customEngines)
        ? savedSettings.customEngines
        : [],
      widgets: mergeDefaultWidgets(savedSettings?.widgets),
      clock: {
        ...DEFAULT_SETTINGS.clock,
        ...(savedSettings?.clock || {}),
      },
      glass: {
        ...DEFAULT_SETTINGS.glass,
        ...(savedSettings?.glass || {}),
      },
      layout: {
        ...DEFAULT_SETTINGS.layout,
        ...(savedSettings?.layout || {}),
      },
      dock: {
        ...DEFAULT_SETTINGS.dock!,
        ...(savedSettings?.dock || {}),
      },
    };

    if (!seeded && nodes.length === 0) {
      await saveAllNodes(INITIAL_SEED_NODES, true);
      return {
        nodes: INITIAL_SEED_NODES,
        customBackgrounds,
        settings: mergedSettings,
      };
    }

    return {
      nodes,
      customBackgrounds: customBackgrounds.sort(
        (a, b) => b.createdAt - a.createdAt
      ),
      settings: mergedSettings,
    };
  } catch {
    return {
      nodes: INITIAL_SEED_NODES,
      customBackgrounds: [],
      settings: DEFAULT_SETTINGS,
    };
  }
}

let dbWriteQueue: Promise<void> = Promise.resolve();

export function saveAllNodes(
  nodes: BookmarkNode[],
  markSeeded = true
): Promise<void> {
  const snapshot = [...nodes];
  dbWriteQueue = dbWriteQueue
    .catch(() => {})
    .then(async () => {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(["nodes", "kv"], "readwrite");
        const store = tx.objectStore("nodes");
        store.clear();
        for (const node of snapshot) {
          store.put(node);
        }
        if (markSeeded) {
          tx.objectStore("kv").put(true, "seeded_v1");
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    });
  return dbWriteQueue;
}

/** O(1) single-node upsert (ideal for HD icon caching without rewriting all bookmarks) */
export function putSingleNode(node: BookmarkNode): Promise<void> {
  dbWriteQueue = dbWriteQueue
    .catch(() => {})
    .then(async () => {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("nodes", "readwrite");
        tx.objectStore("nodes").put(node);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    });
  return dbWriteQueue;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    localStorage.setItem(FAST_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(settings, "settings_v7");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveCustomBackground(bg: BackgroundItem): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("backgrounds", "readwrite");
    tx.objectStore("backgrounds").put(bg);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

const NODE_META_KEY = "node_meta_v1";

export async function loadNodeMeta(): Promise<Record<string, NodeMetaOverlay>> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction("kv", "readonly");
      const req = tx.objectStore("kv").get(NODE_META_KEY);
      req.onsuccess = () =>
        resolve((req.result as Record<string, NodeMetaOverlay>) || {});
      req.onerror = () => resolve({});
    });
  } catch {
    return {};
  }
}

export async function saveNodeMeta(
  meta: Record<string, NodeMetaOverlay>
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put(meta, NODE_META_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function deleteCustomBackground(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("backgrounds", "readwrite");
    tx.objectStore("backgrounds").delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
