import type { WorkspaceColor, WorkspaceTabInfo } from "../types";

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
 * Ensures the current TabOS tab belongs to a real Chrome Tab Group
 * with the given workspace title & color, returning its Chrome groupId.
 */
export async function ensureWorkspaceGroup(
  title: string,
  color: WorkspaceColor,
  existingGroupId?: number | null
): Promise<number | null> {
  const c = getChromeApi();
  if (!c?.tabs?.group || !c?.tabGroups?.update) {
    return existingGroupId ?? null;
  }

  try {
    const currentTab = c.tabs.getCurrent ? await c.tabs.getCurrent() : null;
    const currentTabId: number | undefined = currentTab?.id;
    let groupId: number | null =
      typeof existingGroupId === "number" && existingGroupId >= 0
        ? existingGroupId
        : null;

    // Verify existing group still exists
    if (groupId !== null && c.tabGroups.get) {
      try {
        await c.tabGroups.get(groupId);
      } catch {
        groupId = null;
      }
    }

    // If current tab is already in a group and no explicit groupId was given, reuse it
    if (
      groupId === null &&
      typeof currentTab?.groupId === "number" &&
      currentTab.groupId >= 0
    ) {
      groupId = currentTab.groupId;
    }

    if (groupId === null && typeof currentTabId === "number") {
      groupId = await c.tabs.group({ tabIds: [currentTabId] });
    } else if (groupId !== null && typeof currentTabId === "number") {
      await c.tabs.group({ tabIds: [currentTabId], groupId });
    }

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
