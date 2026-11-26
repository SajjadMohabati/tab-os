import type {
  SavedWorkspaceTab,
  WorkspaceColor,
  WorkspaceTabInfo,
} from "../types";
import { isSafeNavigationUrl } from "./utils";

export const WORKSPACE_COLORS: Array<{
  id: WorkspaceColor;
  hex: string;
}> = [
  { id: "blue", hex: "#3b82f6" },
  { id: "cyan", hex: "#06b6d4" },
  { id: "green", hex: "#22c55e" },
  { id: "purple", hex: "#a855f7" },
  { id: "pink", hex: "#ec4899" },
  { id: "red", hex: "#ef4444" },
  { id: "orange", hex: "#f97316" },
  { id: "yellow", hex: "#eab308" },
  { id: "grey", hex: "#94a3b8" },
];

export function getWorkspaceColorHex(color: WorkspaceColor): string {
  return WORKSPACE_COLORS.find((c) => c.id === color)?.hex || "#3b82f6";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getChromeApi(): any {
  const g = globalThis as unknown as { chrome?: unknown };
  return g.chrome || null;
}

/**
 * Runtime workspace context for the current TabOS tab.
 * When non-null, every bookmark, search, and AI prompt opens in a new tab
 * inside this Chrome Tab Group so TabOS stays alive as the workspace hub.
 */
let activeWorkspaceGroupId: number | null = null;
let activeWorkspaceEnabled = false;

export function setActiveWorkspaceContext(
  enabled: boolean,
  groupId: number | null
): void {
  activeWorkspaceEnabled = enabled;
  activeWorkspaceGroupId = enabled ? groupId : null;
}

export function getActiveWorkspaceContext(): {
  enabled: boolean;
  groupId: number | null;
} {
  return {
    enabled: activeWorkspaceEnabled,
    groupId: activeWorkspaceGroupId,
  };
}

export async function getCurrentTabId(): Promise<number | null> {
  const c = getChromeApi();
  if (!c?.tabs?.getCurrent) return null;
  try {
    const tab = await c.tabs.getCurrent();
    return typeof tab?.id === "number" ? tab.id : null;
  } catch {
    return null;
  }
}

/**
 * Creates a brand-new, completely separate Chrome Tab Group with a fresh TabOS hub tab
 * (and optionally restores saved tabs into it) WITHOUT touching the current tab's group!
 * Used when creating or opening Workspace B while already standing inside Workspace A.
 */
export async function openWorkspaceInNewGroup(
  title: string,
  color: WorkspaceColor,
  savedTabs: SavedWorkspaceTab[] = []
): Promise<number | null> {
  const c = getChromeApi();
  if (!c?.tabs?.create || !c?.tabs?.group || !c?.tabGroups?.update) {
    return null;
  }
  try {
    const hubUrl = c.runtime?.getURL
      ? c.runtime.getURL("index.html")
      : "chrome://newtab";
    const hubTab = await c.tabs.create({ url: hubUrl, active: true });
    if (typeof hubTab?.id !== "number") return null;

    const newGroupId = await c.tabs.group({ tabIds: [hubTab.id] });
    if (typeof newGroupId !== "number" || newGroupId < 0) return null;

    await c.tabGroups.update(newGroupId, {
      title: title.slice(0, 32),
      color,
      collapsed: false,
    });

    if (savedTabs.length > 0) {
      await restoreWorkspaceTabs(newGroupId, savedTabs);
    }

    return newGroupId;
  } catch {
    return null;
  }
}

/**
 * Ensures the current ungrouped TabOS tab belongs to a Chrome Tab Group
 * with the given workspace title & color, returning its Chrome groupId.
 */
export async function ensureWorkspaceGroup(
  title: string,
  color: WorkspaceColor
): Promise<number | null> {
  const c = getChromeApi();
  if (!c?.tabs?.group || !c?.tabGroups?.update) {
    return null;
  }

  try {
    const currentTab = c.tabs.getCurrent ? await c.tabs.getCurrent() : null;
    const currentTabId: number | undefined = currentTab?.id;
    if (typeof currentTabId !== "number") return null;

    // Always create a fresh group for this ungrouped tab — NEVER overwrite another workspace's group!
    const groupId = await c.tabs.group({ tabIds: [currentTabId] });
    if (typeof groupId === "number" && groupId >= 0) {
      await c.tabGroups.update(groupId, {
        title: title.slice(0, 32),
        color,
        collapsed: false,
      });
      return groupId;
    }
  } catch {
    // non-extension env or unsupported tab group state
  }
  return null;
}

export async function updateWorkspaceGroupStyle(
  groupId: number,
  title: string,
  color: WorkspaceColor
): Promise<void> {
  const c = getChromeApi();
  if (!c?.tabGroups?.update) return;
  try {
    await c.tabGroups.update(groupId, { title: title.slice(0, 32), color });
  } catch {
    // ignore if group was closed
  }
}

export async function toggleWorkspaceGroupCollapsed(
  groupId: number,
  collapsed: boolean
): Promise<void> {
  const c = getChromeApi();
  if (!c?.tabGroups?.update) return;
  try {
    await c.tabGroups.update(groupId, { collapsed });
  } catch {
    // ignore
  }
}

export async function getWorkspaceGroupTabs(
  groupId: number
): Promise<WorkspaceTabInfo[]> {
  const c = getChromeApi();
  if (!c?.tabs?.query) return [];
  try {
    const tabs = await c.tabs.query({ groupId });
    return (tabs || [])
      .filter((t: { id?: number }) => typeof t.id === "number")
      .map(
        (t: {
          id: number;
          title?: string;
          url?: string;
          favIconUrl?: string;
          active?: boolean;
        }) => ({
          id: t.id,
          title: t.title || t.url || "Tab",
          url: t.url || "",
          favIconUrl: t.favIconUrl,
          active: Boolean(t.active),
        })
      );
  } catch {
    return [];
  }
}

export async function focusWorkspaceTab(tabId: number): Promise<void> {
  const c = getChromeApi();
  if (!c?.tabs?.update) return;
  try {
    await c.tabs.update(tabId, { active: true });
  } catch {
    // ignore
  }
}

export async function closeWorkspaceTab(tabId: number): Promise<void> {
  const c = getChromeApi();
  if (!c?.tabs?.remove) return;
  try {
    await c.tabs.remove(tabId);
  } catch {
    // ignore
  }
}

/**
 * Closes all tabs inside the Chrome Tab Group (optionally keeping the current TabOS tab ungrouped).
 */
export async function closeWorkspaceGroup(
  groupId: number,
  closeAllIncludingSelf = false
): Promise<void> {
  const c = getChromeApi();
  if (!c?.tabs?.query) return;
  try {
    const currentId = await getCurrentTabId();
    const tabs = await c.tabs.query({ groupId });
    const idsToClose: number[] = [];
    for (const t of tabs || []) {
      if (typeof t.id !== "number") continue;
      if (!closeAllIncludingSelf && t.id === currentId) continue;
      idsToClose.push(t.id);
    }
    if (!closeAllIncludingSelf && typeof currentId === "number" && c.tabs.ungroup) {
      try {
        await c.tabs.ungroup([currentId]);
      } catch {
        // ignore
      }
    }
    if (idsToClose.length > 0 && c.tabs.remove) {
      await c.tabs.remove(idsToClose);
    }
  } catch {
    // ignore
  }
}

export async function ungroupCurrentTab(): Promise<void> {
  const c = getChromeApi();
  if (!c?.tabs?.ungroup) return;
  try {
    const currentId = await getCurrentTabId();
    if (typeof currentId === "number") {
      await c.tabs.ungroup([currentId]);
    }
  } catch {
    // ignore
  }
}

/**
 * Inspects ONLY the current tab to check whether it already belongs to a Chrome Tab Group.
 * Returns null for fresh Cmd+T tabs outside any group — preventing accidental duplicate groups!
 */
export async function detectCurrentTabGroup(): Promise<{
  groupId: number;
  title: string;
  color: WorkspaceColor;
  collapsed: boolean;
} | null> {
  const c = getChromeApi();
  if (!c?.tabs?.getCurrent || !c?.tabGroups?.get) return null;
  try {
    const tab = await c.tabs.getCurrent();
    if (typeof tab?.groupId !== "number" || tab.groupId < 0) {
      return null;
    }
    const group = await c.tabGroups.get(tab.groupId);
    if (!group) return null;
    return {
      groupId: group.id,
      title: group.title || "",
      color: (group.color as WorkspaceColor) || "blue",
      collapsed: Boolean(group.collapsed),
    };
  } catch {
    return null;
  }
}

/**
 * Checks if a Chrome Tab Group with the given Workspace name is ALREADY open in Chrome,
 * so clicking a saved Workspace focuses the existing group instead of duplicating it!
 */
export async function findOpenGroupByName(
  title: string
): Promise<{ groupId: number; firstTabId?: number } | null> {
  const c = getChromeApi();
  if (!c?.tabGroups?.query) return null;
  try {
    const groups = await c.tabGroups.query({ title: title.slice(0, 32) });
    if (!Array.isArray(groups) || groups.length === 0) return null;
    const grp = groups[0];
    if (typeof grp?.id !== "number") return null;
    const tabs = c.tabs?.query ? await c.tabs.query({ groupId: grp.id }) : [];
    const firstTabId =
      Array.isArray(tabs) && typeof tabs[0]?.id === "number"
        ? tabs[0].id
        : undefined;
    return { groupId: grp.id, firstTabId };
  } catch {
    return null;
  }
}

/**
 * Extracts all saveable web tabs (http/https, excluding the TabOS new-tab itself)
 * from the active Chrome Tab Group for persistent Workspace saving.
 */
export async function getSaveableWorkspaceTabs(
  groupId: number
): Promise<SavedWorkspaceTab[]> {
  const tabs = await getWorkspaceGroupTabs(groupId);
  const seen = new Set<string>();
  const saved: SavedWorkspaceTab[] = [];
  for (const t of tabs) {
    if (!t.url || !isSafeNavigationUrl(t.url)) continue;
    if (t.url.startsWith("chrome-extension://") || t.url.startsWith("chrome://")) {
      continue;
    }
    if (seen.has(t.url)) continue;
    seen.add(t.url);
    saved.push({
      title: t.title || t.url,
      url: t.url,
      favIconUrl: t.favIconUrl,
    });
  }
  return saved;
}

/**
 * Reopens all saved tabs of a Workspace inside the given Chrome Tab Group.
 */
export async function restoreWorkspaceTabs(
  groupId: number,
  savedTabs: SavedWorkspaceTab[]
): Promise<number> {
  const c = getChromeApi();
  if (!c?.tabs?.create || !Array.isArray(savedTabs) || savedTabs.length === 0) {
    return 0;
  }
  const safeTabs = savedTabs.filter((t) => isSafeNavigationUrl(t.url));
  const createdIds: number[] = [];
  for (const item of safeTabs) {
    try {
      const created = await c.tabs.create({ url: item.url, active: false });
      if (typeof created?.id === "number") {
        createdIds.push(created.id);
      }
    } catch {
      // ignore individual tab failure
    }
  }
  if (createdIds.length > 0 && c.tabs?.group) {
    try {
      await c.tabs.group({ tabIds: createdIds, groupId });
    } catch {
      // ignore
    }
  }
  return createdIds.length;
}
