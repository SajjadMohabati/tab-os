import type { BookmarkNode, NativeAppId, NodeMetaOverlay } from "../types";

export const SYS_TOOLS_FOLDER_ID = "sys_folder_tools";
export const SYS_PICKS_FOLDER_ID = "sys_folder_picks";

export interface NativeAppDef {
  id: NativeAppId;
  nodeId: string;
  titleEn: string;
  titleFa: string;
  accent: string;
  gradient: string;
  iconColor: string;
  defaultInDock: boolean;
}

export const NATIVE_APPS: NativeAppDef[] = [
  {
    id: "calculator",
    nodeId: "sys_app_calculator",
    titleEn: "Calculator",
    titleFa: "ماشین حساب",
    accent: "#f59e0b",
    gradient: "linear-gradient(180deg, #334155 0%, #0f172a 100%)",
    iconColor: "#fbbf24",
    defaultInDock: false,
  },
  {
    id: "notes",
    nodeId: "sys_app_notes",
    titleEn: "Notes",
    titleFa: "یادداشت‌ها",
    accent: "#eab308",
    gradient: "linear-gradient(180deg, #fef08a 0%, #eab308 100%)",
    iconColor: "#422006",
    defaultInDock: false,
  },
  {
    id: "sticky-notes",
    nodeId: "sys_app_sticky",
    titleEn: "Sticky Notes",
    titleFa: "یادداشت چسبان",
    accent: "#a855f7",
    gradient: "linear-gradient(180deg, #c084fc 0%, #7c3aed 100%)",
    iconColor: "#ffffff",
    defaultInDock: false,
  },
  {
    id: "speedtest",
    nodeId: "sys_app_speedtest",
    titleEn: "Speed Test",
    titleFa: "تست سرعت اینترنت",
    accent: "#06b6d4",
    gradient: "linear-gradient(180deg, #06b6d4 0%, #0284c7 100%)",
    iconColor: "#ffffff",
    defaultInDock: false,
  },
  {
    id: "devtools",
    nodeId: "sys_app_devtools",
    titleEn: "DevTools",
    titleFa: "ابزار برنامه‌نویسی",
    accent: "#34d399",
    gradient: "linear-gradient(180deg, #273043 0%, #0d111a 100%)",
    iconColor: "#34d399",
    defaultInDock: true,
  },
  {
    id: "calendar",
    nodeId: "sys_app_calendar",
    titleEn: "Calendar",
    titleFa: "تقویم سه‌گانه",
    accent: "#ef4444",
    gradient: "linear-gradient(180deg, #ffffff 0%, #e8eef6 100%)",
    iconColor: "#ef4444",
    defaultInDock: true,
  },
  {
    id: "history",
    nodeId: "sys_app_history",
    titleEn: "Tabs & History",
    titleFa: "تب‌ها و تاریخچه",
    accent: "#0ea5e9",
    gradient: "linear-gradient(180deg, #0ea5e9 0%, #0369a1 100%)",
    iconColor: "#ffffff",
    defaultInDock: true,
  },
  {
    id: "folder-tree",
    nodeId: "sys_app_tree",
    titleEn: "Folder Tree",
    titleFa: "درخت پوشه‌ها",
    accent: "#3b82f6",
    gradient: "linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)",
    iconColor: "#ffffff",
    defaultInDock: true,
  },
  {
    id: "focus",
    nodeId: "sys_app_focus",
    titleEn: "Focus Timer",
    titleFa: "تایمر تمرکز",
    accent: "#f97316",
    gradient: "linear-gradient(180deg, #fb923c 0%, #e11d48 100%)",
    iconColor: "#ffffff",
    defaultInDock: true,
  },
];

export function getNativeAppDef(id: NativeAppId): NativeAppDef {
  return NATIVE_APPS.find((a) => a.id === id) || NATIVE_APPS[0];
}

const CURATED_PICKS: Array<{
  id: string;
  title: string;
  url: string;
  fallbackPreset: string;
  defaultPinned?: boolean;
}> = [
  {
    id: "sys_pick_github",
    title: "GitHub",
    url: "https://github.com",
    fallbackPreset: "aurora-code",
    defaultPinned: true,
  },
  {
    id: "sys_pick_youtube",
    title: "YouTube",
    url: "https://youtube.com",
    fallbackPreset: "coral-video",
    defaultPinned: true,
  },
  {
    id: "sys_pick_gemini",
    title: "Gemini",
    url: "https://gemini.google.com/app",
    fallbackPreset: "violet-ai",
    defaultPinned: true,
  },
  {
    id: "sys_pick_chatgpt",
    title: "ChatGPT",
    url: "https://chatgpt.com",
    fallbackPreset: "violet-ai",
  },
  {
    id: "sys_pick_claude",
    title: "Claude",
    url: "https://claude.ai",
    fallbackPreset: "violet-ai",
  },
  {
    id: "sys_pick_telegram",
    title: "Telegram",
    url: "https://web.telegram.org",
    fallbackPreset: "sky-mail",
  },
  {
    id: "sys_pick_figma",
    title: "Figma",
    url: "https://figma.com",
    fallbackPreset: "fuchsia-design",
  },
  {
    id: "sys_pick_gmail",
    title: "Gmail",
    url: "https://mail.google.com",
    fallbackPreset: "sky-mail",
  },
  {
    id: "sys_pick_local3000",
    title: "Localhost :3000",
    url: "http://localhost:3000",
    fallbackPreset: "slate-server",
  },
];

/**
 * Builds the 2 permanent, non-bookmark, localized, non-deletable TabOS System Folders:
 *  1. TabOS Tools / ابزار تب او اس  (Native TabOS OS Apps)
 *  2. TabOS Picks / پیشنهادی TabOS  (Curated Web Picks)
 * Neither folder is ever written to Chrome Bookmarks!
 */
export function buildSystemFolderNodes(
  lang: "fa" | "en",
  metaMap: Record<string, NodeMetaOverlay>,
  hasAnyPinnedMeta: boolean
): BookmarkNode[] {
  const toolsFolderMeta = metaMap[SYS_TOOLS_FOLDER_ID] || {};
  const picksFolderMeta = metaMap[SYS_PICKS_FOLDER_ID] || {};

  const nodes: BookmarkNode[] = [
    {
      id: SYS_TOOLS_FOLDER_ID,
      parentId: null,
      type: "folder",
      title: lang === "fa" ? "ابزار تب او اس" : "TabOS Tools",
      order: 10000,
      accentColor: "#38bdf8",
      specialVariant: "tools",
      isSystem: true,
      onDesktop: toolsFolderMeta.onDesktop ?? false,
      pinned: toolsFolderMeta.pinned ?? false,
      dockOrder: toolsFolderMeta.dockOrder,
      createdAt: 1,
    },
    {
      id: SYS_PICKS_FOLDER_ID,
      parentId: null,
      type: "folder",
      title: lang === "fa" ? "پیشنهادی TabOS" : "TabOS Picks",
      order: 10001,
      accentColor: "#34d399",
      specialVariant: "suggested",
      isSystem: true,
      onDesktop: picksFolderMeta.onDesktop ?? false,
      pinned: picksFolderMeta.pinned ?? false,
      dockOrder: picksFolderMeta.dockOrder,
      createdAt: 2,
    },
  ];

  // Native TabOS Tools inside "TabOS Tools"
  NATIVE_APPS.forEach((app, idx) => {
    const m = metaMap[app.nodeId] || {};
    nodes.push({
      id: app.nodeId,
      parentId: SYS_TOOLS_FOLDER_ID,
      type: "bookmark",
      title: lang === "fa" ? app.titleFa : app.titleEn,
      order: idx,
      isSystem: true,
      nativeAppId: app.id,
      accentColor: app.accent,
      onDesktop: m.onDesktop ?? false,
      createdAt: 10 + idx,
    });
  });

  // Curated Web Picks inside "TabOS Picks"
  CURATED_PICKS.forEach((pick, idx) => {
    const m = metaMap[pick.id] || {};
    const defaultPin = !hasAnyPinnedMeta && Boolean(pick.defaultPinned);
    nodes.push({
      id: pick.id,
      parentId: SYS_PICKS_FOLDER_ID,
      type: "bookmark",
      title: pick.title,
      url: pick.url,
      order: idx,
      isSystem: true,
      fallbackPreset: m.fallbackPreset || pick.fallbackPreset,
      iconDataUrl: m.iconDataUrl,
      pinned: m.pinned !== undefined ? m.pinned : defaultPin,
      dockOrder: m.dockOrder ?? idx,
      onDesktop: m.onDesktop ?? false,
      createdAt: 50 + idx,
    });
  });

  return nodes;
}
