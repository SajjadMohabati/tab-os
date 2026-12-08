import type {
  BookmarkNode,
  BrowserHistoryItem,
  ChromeRootFolderPreview,
  NodeMetaOverlay,
  RecentTabItem,
} from "../types";
import { INITIAL_SEED_NODES } from "./db";
import { getActiveWorkspaceContext } from "./workspaceBridge";
import {
  deriveTitleFromUrl,
  isSafeNavigationUrl,
  normalizeUrl,
  uid,
} from "./utils";

interface ChromeBookmarkTreeNode {
  id: string;
  parentId?: string;
  title: string;
  url?: string;
  children?: ChromeBookmarkTreeNode[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getChromeApi(): any {
  const g = globalThis as unknown as { chrome?: unknown };
  return g.chrome || null;
}

export function isChromeExtensionEnv(): boolean {
  const c = getChromeApi();
  return Boolean(c?.bookmarks || c?.history || c?.tabs);
}

function countTreeNodes(node: ChromeBookmarkTreeNode): number {
  if (!node.children) return node.url ? 1 : 0;
  let total = 0;
  for (const child of node.children) {
    if (child.url) total += 1;
    else if (child.children) total += countTreeNodes(child);
  }
  return total;
}

/**
 * Lists NON-OVERLAPPING top-level Chrome bookmark folders (so "Import All" NEVER duplicates!).
 * If a root bar (e.g. "Bookmarks Bar") has subfolders, each subfolder is listed individually
 * plus any loose top-level bookmarks in that bar are grouped as a single clean entry.
 */
export async function listChromeBookmarkFolders(): Promise<
  ChromeRootFolderPreview[]
> {
  const c = getChromeApi();
  if (c?.bookmarks?.getTree) {
    const tree: ChromeBookmarkTreeNode[] = await new Promise((resolve) =>
      c.bookmarks.getTree((res: ChromeBookmarkTreeNode[]) => resolve(res || []))
    );
    const list: ChromeRootFolderPreview[] = [];
    for (const root of tree) {
      for (const bar of root.children || []) {
        const children = bar.children || [];
        const subfolders = children.filter(
          (ch) => ch.children && countTreeNodes(ch) > 0
        );
        const looseBookmarks = children.filter((ch) => Boolean(ch.url));

        if (subfolders.length === 0) {
          if (looseBookmarks.length > 0) {
            list.push({
              id: bar.id,
              title: bar.title || "Bookmarks",
              itemCount: looseBookmarks.length,
              rawNode: bar,
            });
          }
          continue;
        }

        // Add each subfolder cleanly without duplicating the parent bar
        for (const sub of subfolders) {
          list.push({
            id: sub.id,
            title: sub.title || "Folder",
            itemCount: countTreeNodes(sub),
            rawNode: sub,
          });
        }

        // If the bar also has loose bookmarks outside subfolders, add them as their own non-overlapping group
        if (looseBookmarks.length > 0) {
          list.push({
            id: `${bar.id}_loose`,
            title: `${bar.title || "Bookmarks"} (Loose Links)`,
            itemCount: looseBookmarks.length,
            rawNode: {
              id: `${bar.id}_loose`,
              title: bar.title || "Bookmarks",
              children: looseBookmarks,
            },
          });
        }
      }
    }
    return list;
  }

  // Realistic preview folders outside Chrome Extension environment
  const demoNodes: ChromeBookmarkTreeNode[] = [
    {
      id: "demo_bar_ai",
      title: "Ai",
      children: [
        { id: "d1", title: "ChatGPT", url: "https://chatgpt.com" },
        { id: "d2", title: "Claude AI", url: "https://claude.ai" },
        { id: "d3", title: "Gemini", url: "https://gemini.google.com" },
      ],
    },
    {
      id: "demo_bar_work",
      title: "Work",
      children: [
        { id: "d4", title: "GitHub", url: "https://github.com" },
        { id: "d5", title: "Linear", url: "https://linear.app" },
        {
          id: "d5_sub",
          title: "Docs",
          children: [
            { id: "d6", title: "MDN Web Docs", url: "https://developer.mozilla.org" },
            { id: "d7", title: "React Docs", url: "https://react.dev" },
          ],
        },
      ],
    },
    {
      id: "demo_bar_tools",
      title: "Tools",
      children: [
        { id: "d8", title: "Figma", url: "https://figma.com" },
        { id: "d9", title: "Vercel", url: "https://vercel.com" },
      ],
    },
  ];

  return demoNodes.map((n) => ({
    id: n.id,
    title: n.title,
    itemCount: countTreeNodes(n),
    rawNode: n,
  }));
}

/**
 * Converts selected Chrome bookmark folders into our infinite BookmarkNode tree.
 */
export function convertChromeFoldersToNodes(
  selectedPreviews: ChromeRootFolderPreview[],
  targetParentId: string | null,
  startingOrder: number
): BookmarkNode[] {
  const collected: BookmarkNode[] = [];
  let topOrder = startingOrder;

  const walk = (
    items: ChromeBookmarkTreeNode[],
    parentId: string | null
  ) => {
    let order = 0;
    for (const item of items) {
      if (item.url) {
        collected.push({
          id: uid("bm"),
          parentId,
          type: "bookmark",
          title: item.title || deriveTitleFromUrl(item.url),
          url: item.url,
          order: order++,
          createdAt: Date.now(),
        });
      } else if (item.children) {
        const folderId = uid("fld");
        collected.push({
          id: folderId,
          parentId,
          type: "folder",
          title: item.title || "Folder",
          order: order++,
          createdAt: Date.now(),
        });
        walk(item.children, folderId);
      }
    }
  };

  for (const preview of selectedPreviews) {
    const raw = preview.rawNode as ChromeBookmarkTreeNode;
    if (!raw) continue;
    const folderId = uid("fld");
    collected.push({
      id: folderId,
      parentId: targetParentId,
      type: "folder",
      title: raw.title || preview.title,
      order: topOrder++,
      createdAt: Date.now(),
    });
    if (raw.children) {
      walk(raw.children, folderId);
    }
  }

  return collected;
}

/**
 * Exact 1-to-1 Sync with Chrome Bookmarks:
 *  - Bookmarks Bar loose links -> directly at root (parentId: null)
 *  - Bookmarks Bar folders -> directly at root as exact folders (preserving infinite nesting)
 *  - Other Bookmarks (and Mobile Bookmarks if any) -> one clean folder at root
 *  - Preserves already-cached HD icons for matching URLs
 *  - Keeps the special visually distinct "پیشنهادی TabOS" folder tucked neatly at root
 */
export async function syncWithChromeBookmarks(
  existingNodes: BookmarkNode[]
): Promise<{ nodes: BookmarkNode[]; syncedCount: number }> {
  const iconCacheByUrl = new Map<string, string>();
  for (const n of existingNodes) {
    if (n.type === "bookmark" && n.url && n.iconDataUrl) {
      iconCacheByUrl.set(n.url, n.iconDataUrl);
    }
  }

  // Keep existing suggested folder (or seed it cleanly)
  const existingSuggestedRoot = existingNodes.find(
    (n) => n.id === "fld_suggested_devtab" || n.specialVariant === "suggested"
  );
  const suggestedSubtree: BookmarkNode[] = [];
  if (existingSuggestedRoot) {
    const collect = (id: string) => {
      const node = existingNodes.find((x) => x.id === id);
      if (node) suggestedSubtree.push(node);
      existingNodes
        .filter((x) => x.parentId === id)
        .forEach((c) => collect(c.id));
    };
    collect(existingSuggestedRoot.id);
  } else {
    suggestedSubtree.push(
      ...INITIAL_SEED_NODES.map((n) => ({
        ...n,
        iconDataUrl: n.url ? iconCacheByUrl.get(n.url) : undefined,
      }))
    );
  }

  const c = getChromeApi();
  if (!c?.bookmarks?.getTree) {
    // Fallback preview sync outside Chrome Extension
    const demoSynced: BookmarkNode[] = [
      {
        id: "sync_fld_ai",
        parentId: null,
        type: "folder",
        title: "Ai",
        order: 0,
        accentColor: "#a78bfa",
        createdAt: Date.now(),
      },
      {
        id: "sync_bm_1",
        parentId: "sync_fld_ai",
        type: "bookmark",
        title: "ChatGPT",
        url: "https://chatgpt.com",
        order: 0,
        iconDataUrl: iconCacheByUrl.get("https://chatgpt.com"),
        createdAt: Date.now(),
      },
      {
        id: "sync_fld_work",
        parentId: null,
        type: "folder",
        title: "Work",
        order: 1,
        accentColor: "#38bdf8",
        createdAt: Date.now(),
      },
      {
        id: "sync_bm_2",
        parentId: "sync_fld_work",
        type: "bookmark",
        title: "GitHub",
        url: "https://github.com",
        order: 0,
        iconDataUrl: iconCacheByUrl.get("https://github.com"),
        createdAt: Date.now(),
      },
      {
        id: "sync_loose_1",
        parentId: null,
        type: "bookmark",
        title: "Vercel",
        url: "https://vercel.com",
        order: 2,
        iconDataUrl: iconCacheByUrl.get("https://vercel.com"),
        createdAt: Date.now(),
      },
      {
        id: "sync_other_fld",
        parentId: null,
        type: "folder",
        title: "Other Bookmarks",
        order: 3,
        accentColor: "#94a3b8",
        specialVariant: "other-bookmarks",
        createdAt: Date.now(),
      },
      {
        id: "sync_other_bm",
        parentId: "sync_other_fld",
        type: "bookmark",
        title: "MDN Web Docs",
        url: "https://developer.mozilla.org",
        order: 0,
        iconDataUrl: iconCacheByUrl.get("https://developer.mozilla.org"),
        createdAt: Date.now(),
      },
    ];
    const maxOrder = 4;
    const adjustedSuggested = suggestedSubtree.map((n) =>
      n.parentId === null ? { ...n, order: maxOrder } : n
    );
    return {
      nodes: [...demoSynced, ...adjustedSuggested],
      syncedCount: demoSynced.length,
    };
  }

  const tree: ChromeBookmarkTreeNode[] = await new Promise((resolve) =>
    c.bookmarks.getTree((res: ChromeBookmarkTreeNode[]) => resolve(res || []))
  );

  const synced: BookmarkNode[] = [];
  let rootOrder = 0;

  const walkChildren = (
    items: ChromeBookmarkTreeNode[],
    parentId: string | null
  ) => {
    let localOrder = 0;
    for (const item of items) {
      if (item.url) {
        if (!isSafeNavigationUrl(item.url)) continue;
        synced.push({
          id: `chr_bm_${item.id}`,
          parentId,
          type: "bookmark",
          title: item.title || deriveTitleFromUrl(item.url),
          url: item.url,
          order: parentId === null ? rootOrder++ : localOrder++,
          iconDataUrl: iconCacheByUrl.get(item.url),
          createdAt: Date.now(),
        });
      } else if (item.children) {
        const folderId = `chr_fld_${item.id}`;
        synced.push({
          id: folderId,
          parentId,
          type: "folder",
          title: item.title || "Folder",
          order: parentId === null ? rootOrder++ : localOrder++,
          createdAt: Date.now(),
        });
        walkChildren(item.children, folderId);
      }
    }
  };

  for (const root of tree) {
    const bars = root.children || [];
    for (let i = 0; i < bars.length; i++) {
      const bar = bars[i];
      const barChildren = bar.children || [];
      if (barChildren.length === 0) continue;

      const isBookmarksBar =
        bar.id === "1" ||
        i === 0 ||
        /bookmarks bar|نوار بوک/i.test(bar.title || "");

      if (isBookmarksBar) {
        // Bookmarks Bar: folders AND loose links sit directly at root (کف کار!)
        walkChildren(barChildren, null);
      } else {
        // Other Bookmarks / Mobile Bookmarks: one clean folder at root
        const otherFolderId = `chr_other_${bar.id}`;
        synced.push({
          id: otherFolderId,
          parentId: null,
          type: "folder",
          title: bar.title || "Other Bookmarks",
          order: rootOrder++,
          accentColor: "#94a3b8",
          specialVariant: "other-bookmarks",
          createdAt: Date.now(),
        });
        walkChildren(barChildren, otherFolderId);
      }
    }
  }

  // Place special curated "پیشنهادی TabOS" folder neatly at the end of root
  const adjustedSuggested = suggestedSubtree.map((n) =>
    n.parentId === null ? { ...n, order: rootOrder++ } : n
  );

  return {
    nodes: [...synced, ...adjustedSuggested],
    syncedCount: synced.length,
  };
}

/**
 * Parses standard Netscape Bookmark HTML file exported from Chrome/Firefox/Safari/Brave
 */
export function parseBookmarksHtmlFile(
  htmlText: string,
  targetParentId: string | null,
  startingOrder: number
): BookmarkNode[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlText, "text/html");
  const result: BookmarkNode[] = [];
  let rootOrder = startingOrder;

  const walkDl = (dlElement: Element, parentId: string | null) => {
    let order = 0;
    const children = Array.from(dlElement.children);
    for (let i = 0; i < children.length; i++) {
      const el = children[i];
      if (el.tagName !== "DT") continue;
      const h3 = el.querySelector(":scope > h3, :scope > H3");
      const a = el.querySelector(":scope > a, :scope > A");
      const subDl =
        el.querySelector(":scope > dl, :scope > DL") ||
        (children[i + 1]?.tagName === "DD"
          ? children[i + 1].querySelector("dl, DL")
          : null);

      if (h3) {
        const folderId = uid("fld");
        result.push({
          id: folderId,
          parentId,
          type: "folder",
          title: h3.textContent?.trim() || "Folder",
          order: parentId === targetParentId ? rootOrder++ : order++,
          createdAt: Date.now(),
        });
        if (subDl) {
          walkDl(subDl, folderId);
        }
      } else if (a) {
        const href = a.getAttribute("href");
        if (href && !href.startsWith("place:")) {
          const iconAttr = a.getAttribute("icon");
          result.push({
            id: uid("bm"),
            parentId,
            type: "bookmark",
            title: a.textContent?.trim() || deriveTitleFromUrl(href),
            url: normalizeUrl(href),
            iconDataUrl: iconAttr?.startsWith("data:image")
              ? iconAttr
              : undefined,
            order: parentId === targetParentId ? rootOrder++ : order++,
            createdAt: Date.now(),
          });
        }
      }
    }
  };

  const rootDl = doc.querySelector("dl, DL");
  if (rootDl) {
    walkDl(rootDl, targetParentId);
  }
  return result;
}

/**
 * Parses JSON backup exported by TabOS
 */
export function parseJsonBackup(
  jsonText: string,
  targetParentId: string | null,
  startingOrder: number
): BookmarkNode[] {
  try {
    const parsed = JSON.parse(jsonText);
    const rawNodes: BookmarkNode[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.nodes)
        ? parsed.nodes
        : [];
    if (rawNodes.length === 0) return [];

    // Remap IDs cleanly so importing into existing tree never collides
    const idMap = new Map<string, string>();
    for (const n of rawNodes) {
      idMap.set(n.id, uid(n.type === "folder" ? "fld" : "bm"));
    }

    let rootOrder = startingOrder;
    return rawNodes.map((n) => {
      const mappedParent =
        n.parentId && idMap.has(n.parentId)
          ? idMap.get(n.parentId)!
          : targetParentId;
      return {
        ...n,
        id: idMap.get(n.id)!,
        parentId: mappedParent,
        order: mappedParent === targetParentId ? rootOrder++ : n.order,
      };
    });
  } catch {
    return [];
  }
}

export function parseBulkBookmarkLines(rawText: string): Array<{
  title: string;
  url: string;
}> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const parsed: Array<{ title: string; url: string }> = [];

  for (const line of lines) {
    const mdMatch = line.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (mdMatch) {
      const url = normalizeUrl(mdMatch[2]);
      if (url) parsed.push({ title: mdMatch[1].trim(), url });
      continue;
    }

    if (line.includes("|")) {
      const [left, right] = line.split("|").map((s) => s.trim());
      if (right && (right.includes(".") || right.includes("localhost"))) {
        parsed.push({
          title: left || deriveTitleFromUrl(right),
          url: normalizeUrl(right),
        });
        continue;
      }
    }

    const dashMatch = line.match(/^(.+?)\s+[-–—]\s+(https?:\/\/\S+|\S+\.\S+)$/);
    if (dashMatch) {
      const url = normalizeUrl(dashMatch[2]);
      parsed.push({
        title: dashMatch[1].trim() || deriveTitleFromUrl(url),
        url,
      });
      continue;
    }

    if (line.includes(".") || line.includes("localhost") || line.includes("://")) {
      const url = normalizeUrl(line);
      parsed.push({
        title: deriveTitleFromUrl(url),
        url,
      });
    }
  }

  return parsed;
}

export async function fetchRecentAndOpenTabs(): Promise<RecentTabItem[]> {
  const c = getChromeApi();
  const items: RecentTabItem[] = [];

  if (c?.tabs?.query) {
    try {
      const openTabs = await new Promise<
        Array<{
          id?: number;
          title?: string;
          url?: string;
          favIconUrl?: string;
          lastAccessed?: number;
        }>
      >((res) => c.tabs.query({}, (tabs: never[]) => res(tabs || [])));
      for (const t of openTabs) {
        if (
          !t.url ||
          t.url.startsWith("chrome://newtab") ||
          t.url.startsWith("chrome-extension://")
        ) {
          continue;
        }
        items.push({
          id: `open_${t.id}`,
          tabId: t.id,
          title: t.title || deriveTitleFromUrl(t.url),
          url: t.url,
          status: "open",
          timestamp: t.lastAccessed || Date.now(),
          favIconUrl: t.favIconUrl,
        });
      }
    } catch {
      // ignore
    }
  }

  if (c?.sessions?.getRecentlyClosed) {
    try {
      const closed = await new Promise<
        Array<{
          lastModified?: number;
          tab?: {
            sessionId?: string;
            title?: string;
            url?: string;
            favIconUrl?: string;
          };
          window?: {
            tabs?: Array<{
              sessionId?: string;
              title?: string;
              url?: string;
              favIconUrl?: string;
            }>;
          };
        }>
      >((res) =>
        c.sessions.getRecentlyClosed({ maxResults: 20 }, (s: never[]) =>
          res(s || [])
        )
      );

      for (const entry of closed) {
        const ts = (entry.lastModified || Math.floor(Date.now() / 1000)) * 1000;
        if (entry.tab?.url && !entry.tab.url.startsWith("chrome://")) {
          items.push({
            id: `closed_${entry.tab.sessionId || Math.random()}`,
            sessionId: entry.tab.sessionId,
            title: entry.tab.title || deriveTitleFromUrl(entry.tab.url),
            url: entry.tab.url,
            status: "closed",
            timestamp: ts,
            favIconUrl: entry.tab.favIconUrl,
          });
        } else if (entry.window?.tabs) {
          for (const wt of entry.window.tabs) {
            if (wt.url && !wt.url.startsWith("chrome://")) {
              items.push({
                id: `closed_${wt.sessionId || Math.random()}`,
                sessionId: wt.sessionId,
                title: wt.title || deriveTitleFromUrl(wt.url),
                url: wt.url,
                status: "closed",
                timestamp: ts,
                favIconUrl: wt.favIconUrl,
              });
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  if (items.length > 0) return items;

  const now = Date.now();
  return [
    {
      id: "demo_open_1",
      tabId: 101,
      title: "GitHub — Pull Requests & Issues",
      url: "https://github.com/pulls",
      status: "open",
      timestamp: now - 120_000,
    },
    {
      id: "demo_open_2",
      tabId: 102,
      title: "Figma — Liquid Glass Design System",
      url: "https://figma.com",
      status: "open",
      timestamp: now - 480_000,
    },
    {
      id: "demo_closed_1",
      sessionId: "sess_1",
      title: "Chrome Extensions Manifest V3 Docs",
      url: "https://developer.chrome.com/docs/extensions",
      status: "closed",
      timestamp: now - 1_500_000,
    },
  ];
}

export async function fetchBrowserHistory(
  query = ""
): Promise<BrowserHistoryItem[]> {
  const c = getChromeApi();
  if (c?.history?.search) {
    try {
      const results = await new Promise<
        Array<{
          id: string;
          title?: string;
          url?: string;
          lastVisitTime?: number;
          visitCount?: number;
        }>
      >((res) =>
        c.history.search(
          {
            text: query,
            maxResults: 45,
            startTime: Date.now() - 1000 * 60 * 60 * 24 * 14,
          },
          (items: never[]) => res(items || [])
        )
      );
      return results
        .filter((r) => r.url && !r.url.startsWith("chrome-extension://"))
        .map((r) => ({
          id: r.id,
          title: r.title || deriveTitleFromUrl(r.url!),
          url: r.url!,
          lastVisitTime: r.lastVisitTime || Date.now(),
          visitCount: r.visitCount,
        }));
    } catch {
      // ignore
    }
  }

  const now = Date.now();
  const sample: BrowserHistoryItem[] = [
    {
      id: "h1",
      title: "React 19 Official Documentation",
      url: "https://react.dev",
      lastVisitTime: now - 600_000,
      visitCount: 14,
    },
    {
      id: "h2",
      title: "Apple Human Interface Guidelines — Liquid Glass",
      url: "https://developer.apple.com/design/human-interface-guidelines",
      lastVisitTime: now - 2_400_000,
      visitCount: 6,
    },
    {
      id: "h3",
      title: "ChatGPT — مکالمات اخیر",
      url: "https://chatgpt.com",
      lastVisitTime: now - 9_600_000,
      visitCount: 41,
    },
  ];

  if (!query.trim()) return sample;
  const q = query.toLowerCase();
  return sample.filter(
    (item) =>
      item.title.toLowerCase().includes(q) || item.url.toLowerCase().includes(q)
  );
}

/**
 * Omnibox-style history suggestions for the search box.
 * An empty query returns the most recent history, like Chrome's new tab box.
 * Dedupes by URL and returns nothing outside the extension environment.
 */
export async function fetchHistorySuggestions(
  query: string,
  limit = 6
): Promise<BrowserHistoryItem[]> {
  const q = query.trim();
  const c = getChromeApi();
  if (!c?.history?.search) return [];

  try {
    const results = await new Promise<
      Array<{
        id: string;
        title?: string;
        url?: string;
        lastVisitTime?: number;
        visitCount?: number;
      }>
    >((res) =>
      c.history.search(
        { text: q, maxResults: Math.max(12, limit * 3), startTime: 0 },
        (items: never[]) => res(items || [])
      )
    );

    const seen = new Set<string>();
    const out: BrowserHistoryItem[] = [];
    for (const r of results) {
      if (!r.url) continue;
      if (r.url.startsWith("chrome://") || r.url.startsWith("chrome-extension://")) {
        continue;
      }
      if (seen.has(r.url)) continue;
      seen.add(r.url);
      out.push({
        id: r.id,
        title: r.title || deriveTitleFromUrl(r.url),
        url: r.url,
        lastVisitTime: r.lastVisitTime || Date.now(),
        visitCount: r.visitCount,
      });
      if (out.length >= limit) break;
    }
    return out;
  } catch {
    return [];
  }
}

/** Deletes a single URL from Chrome history (used by the suggestion "remove" button). */
export function deleteHistoryUrl(url: string): void {
  if (!isSafeNavigationUrl(url)) return;
  const c = getChromeApi();
  try {
    c?.history?.deleteUrl?.({ url });
  } catch {
    // ignore
  }
}

export function activateOrRestoreTab(item: RecentTabItem): void {
  const c = getChromeApi();
  if (item.status === "open" && item.tabId && c?.tabs?.update) {
    c.tabs.update(item.tabId, { active: true });
    return;
  }
  if (item.status === "closed" && item.sessionId && c?.sessions?.restore) {
    c.sessions.restore(item.sessionId);
    return;
  }
  openBookmarkUrl(item.url, true);
}

/**
 * Safely opens any validated URL (blocks javascript: / data: injection).
 * In Workspace Mode, ALWAYS opens in a new tab inside the active Chrome Tab Group
 * so TabOS remains open as the persistent workspace hub!
 */
export function openBookmarkUrl(url: string, newTab = false): void {
  if (!isSafeNavigationUrl(url)) return;
  const c = getChromeApi();
  const ws = getActiveWorkspaceContext();
  const openInNewTab = newTab || ws.enabled;

  if (c?.tabs) {
    if (openInNewTab && c.tabs.create) {
      c.tabs.create({ url, active: true }, (created: { id?: number }) => {
        if (
          ws.enabled &&
          typeof ws.groupId === "number" &&
          ws.groupId >= 0 &&
          typeof created?.id === "number" &&
          c.tabs.group
        ) {
          try {
            c.tabs.group({ tabIds: [created.id], groupId: ws.groupId });
          } catch {
            // ignore if group was closed
          }
        }
      });
      return;
    }
    if (!openInNewTab && c.tabs.update) {
      c.tabs.update({ url });
      return;
    }
  }
  if (openInNewTab) {
    window.open(url, "_blank", "noopener,noreferrer");
  } else {
    window.location.href = url;
  }
}

/**
 * Opens multiple validated bookmark URLs at once without hitting popup blockers inside Chrome Extension
 */
export function openMultipleUrls(urls: string[]): void {
  const safeUrls = urls.filter(isSafeNavigationUrl);
  if (safeUrls.length === 0) return;
  const c = getChromeApi();
  const ws = getActiveWorkspaceContext();
  if (c?.tabs?.create) {
    safeUrls.forEach((url, idx) => {
      c.tabs.create(
        { url, active: idx === 0 },
        (created: { id?: number }) => {
          if (
            ws.enabled &&
            typeof ws.groupId === "number" &&
            ws.groupId >= 0 &&
            typeof created?.id === "number" &&
            c.tabs.group
          ) {
            try {
              c.tabs.group({ tabIds: [created.id], groupId: ws.groupId });
            } catch {
              // ignore
            }
          }
        }
      );
    });
    return;
  }
  safeUrls.forEach((url) => {
    window.open(url, "_blank", "noopener,noreferrer");
  });
}

const AUTO_SUBMIT_AI_BASE_URLS: Record<string, string> = {
  ai_gemini: "https://gemini.google.com/app",
  ai_chatgpt: "https://chatgpt.com/",
  ai_claude: "https://claude.ai/new",
  ai_grok: "https://grok.com/",
  ai_deepseek: "https://chat.deepseek.com/",
  ai_copilot: "https://copilot.microsoft.com/",
};

/**
 * Opens an AI assistant and automatically types + submits the prompt via background.js
 * (using chrome.scripting) so the user never has to press Send manually.
 * In Workspace Mode, opens in a new tab inside the Workspace's Chrome Tab Group!
 */
export function launchAiPrompt(
  engineId: string,
  fallbackUrl: string,
  prompt: string,
  newTab = false
): void {
  const c = getChromeApi();
  const ws = getActiveWorkspaceContext();
  const openInNewTab = newTab || ws.enabled;
  const baseUrl = AUTO_SUBMIT_AI_BASE_URLS[engineId];

  if (baseUrl && c?.runtime?.sendMessage) {
    c.runtime.sendMessage(
      {
        type: "ASK_AI_PROMPT",
        engineId,
        targetUrl: baseUrl,
        prompt,
        newTab: openInNewTab,
        workspaceGroupId: ws.enabled ? ws.groupId : null,
      },
      () => {
        if (c.runtime.lastError) {
          openBookmarkUrl(fallbackUrl, openInNewTab);
        }
      }
    );
    return;
  }

  openBookmarkUrl(fallbackUrl, openInNewTab);
}

/**
 * Opens any website inside Chrome's native Side Panel (via chrome.sidePanel).
 */
export function openInChromeSidePanel(url: string, title?: string): void {
  if (!isSafeNavigationUrl(url)) return;
  const c = getChromeApi();
  if (c?.runtime?.sendMessage) {
    c.runtime.sendMessage({
      type: "OPEN_IN_SIDE_PANEL",
      url,
      title: title || deriveTitleFromUrl(url),
    });
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

// ============================================================================
// NATIVE 2-WAY LIVE CHROME BOOKMARKS ENGINE (Chrome as Single Source of Truth)
// ============================================================================

export function hasChromeBookmarksApi(): boolean {
  const c = getChromeApi();
  return Boolean(c?.bookmarks?.getTree);
}

function resolveChromeParentId(nodeId: string | null): string {
  if (!nodeId) return "1"; // Chrome Bookmarks Bar
  if (nodeId.startsWith("chr_")) return nodeId.slice(4);
  return "1";
}

/**
 * Reads Chrome's live bookmark tree directly as the Single Source of Truth,
 * overlaying TabOS UI metadata (HD icons, Dock pins, Desktop shortcuts, folder tint).
 */
export async function loadLiveChromeBookmarks(
  metaMap: Record<string, NodeMetaOverlay>,
  lang: "fa" | "en"
): Promise<BookmarkNode[]> {
  const c = getChromeApi();
  if (!c?.bookmarks?.getTree) return [];

  const tree: ChromeBookmarkTreeNode[] = await new Promise((resolve) =>
    c.bookmarks.getTree((res: ChromeBookmarkTreeNode[]) => resolve(res || []))
  );

  const result: BookmarkNode[] = [];

  const walkChildren = (
    children: ChromeBookmarkTreeNode[],
    parentNodeId: string | null
  ) => {
    children.forEach((child, idx) => {
      const nodeId = `chr_${child.id}`;
      const meta = metaMap[nodeId] || {};

      if (child.url) {
        if (!isSafeNavigationUrl(child.url)) return;
        result.push({
          id: nodeId,
          chromeId: child.id,
          parentId: parentNodeId,
          type: "bookmark",
          title: child.title || deriveTitleFromUrl(child.url),
          url: child.url,
          order: idx,
          pinned: meta.pinned,
          dockOrder: meta.dockOrder,
          onDesktop: meta.onDesktop,
          iconDataUrl: meta.iconDataUrl,
          fallbackPreset: meta.fallbackPreset,
          createdAt: idx,
        });
      } else if (child.children) {
        result.push({
          id: nodeId,
          chromeId: child.id,
          parentId: parentNodeId,
          type: "folder",
          title: child.title || (lang === "fa" ? "پوشه" : "Folder"),
          order: idx,
          pinned: meta.pinned,
          dockOrder: meta.dockOrder,
          onDesktop: meta.onDesktop,
          accentColor: meta.accentColor,
          createdAt: idx,
        });
        walkChildren(child.children, nodeId);
      }
    });
  };

  for (const root of tree) {
    for (const bar of root.children || []) {
      const children = bar.children || [];
      if (bar.id === "1") {
        // Bookmarks Bar items live directly at TabOS root!
        walkChildren(children, null);
      } else if (children.length > 0) {
        // Other Bookmarks / Mobile Bookmarks live in their own root folder
        const folderId = `chr_${bar.id}`;
        const meta = metaMap[folderId] || {};
        result.push({
          id: folderId,
          chromeId: bar.id,
          parentId: null,
          type: "folder",
          title:
            bar.id === "2"
              ? lang === "fa"
                ? "سایر بوک‌مارک‌ها"
                : "Other Bookmarks"
              : bar.title || "Bookmarks",
          order: 9000 + Number(bar.id || 0),
          pinned: meta.pinned,
          dockOrder: meta.dockOrder,
          onDesktop: meta.onDesktop,
          accentColor: meta.accentColor || "#94a3b8",
          specialVariant: bar.id === "2" ? "other-bookmarks" : undefined,
          createdAt: 9000,
        });
        walkChildren(children, folderId);
      }
    }
  }

  return result;
}

export async function createChromeBookmark(
  parentNodeId: string | null,
  title: string,
  url: string
): Promise<string | null> {
  const c = getChromeApi();
  if (!c?.bookmarks?.create || !isSafeNavigationUrl(url)) return null;
  try {
    const created = await c.bookmarks.create({
      parentId: resolveChromeParentId(parentNodeId),
      title,
      url,
    });
    return created?.id ? `chr_${created.id}` : null;
  } catch {
    return null;
  }
}

export async function createChromeFolder(
  parentNodeId: string | null,
  title: string
): Promise<string | null> {
  const c = getChromeApi();
  if (!c?.bookmarks?.create) return null;
  try {
    const created = await c.bookmarks.create({
      parentId: resolveChromeParentId(parentNodeId),
      title,
    });
    return created?.id ? `chr_${created.id}` : null;
  } catch {
    return null;
  }
}

export async function updateChromeBookmarkNode(
  chromeId: string,
  changes: { title?: string; url?: string }
): Promise<void> {
  const c = getChromeApi();
  if (!c?.bookmarks?.update) return;
  try {
    await c.bookmarks.update(chromeId, changes);
  } catch {
    // ignore
  }
}

export async function deleteChromeBookmarkNode(
  chromeId: string,
  isFolder: boolean
): Promise<void> {
  const c = getChromeApi();
  if (!c?.bookmarks) return;
  try {
    if (isFolder && c.bookmarks.removeTree) {
      await c.bookmarks.removeTree(chromeId);
    } else if (c.bookmarks.remove) {
      await c.bookmarks.remove(chromeId);
    }
  } catch {
    // ignore
  }
}

export async function moveChromeBookmarkNode(
  chromeId: string,
  targetParentNodeId: string | null,
  index?: number
): Promise<void> {
  const c = getChromeApi();
  if (!c?.bookmarks?.move) return;
  try {
    const dest: { parentId: string; index?: number } = {
      parentId: resolveChromeParentId(targetParentNodeId),
    };
    if (typeof index === "number" && index >= 0) {
      dest.index = index;
    }
    await c.bookmarks.move(chromeId, dest);
  } catch {
    // ignore
  }
}

export function subscribeChromeBookmarks(onChange: () => void): () => void {
  const c = getChromeApi();
  if (!c?.bookmarks) return () => {};
  c.bookmarks.onCreated?.addListener(onChange);
  c.bookmarks.onRemoved?.addListener(onChange);
  c.bookmarks.onChanged?.addListener(onChange);
  c.bookmarks.onMoved?.addListener(onChange);
  c.bookmarks.onChildrenReordered?.addListener(onChange);
  return () => {
    c.bookmarks.onCreated?.removeListener(onChange);
    c.bookmarks.onRemoved?.removeListener(onChange);
    c.bookmarks.onChanged?.removeListener(onChange);
    c.bookmarks.onMoved?.removeListener(onChange);
    c.bookmarks.onChildrenReordered?.removeListener(onChange);
  };
}

/**
 * Fetches live Google Autocomplete search suggestions via background.js (CORS-free).
 * Returns clean UTF-8 suggestion strings for both Persian and English queries.
 */
export async function fetchLiveSearchSuggestions(
  query: string,
  lang: "fa" | "en"
): Promise<string[]> {
  const q = query.trim();
  if (!q) return [];
  const c = getChromeApi();

  if (c?.runtime?.id && c.runtime.sendMessage) {
    try {
      const resp = await new Promise<{
        ok?: boolean;
        suggestions?: string[];
      } | null>((resolve) => {
        const timer = window.setTimeout(() => resolve(null), 2600);
        c.runtime.sendMessage(
          { type: "FETCH_SEARCH_SUGGESTIONS", query: q, lang },
          (r: { ok?: boolean; suggestions?: string[] } | undefined) => {
            window.clearTimeout(timer);
            if (c.runtime?.lastError) {
              resolve(null);
              return;
            }
            resolve(r || null);
          }
        );
      });
      if (resp?.ok && Array.isArray(resp.suggestions)) {
        return resp.suggestions;
      }
    } catch {
      // fall through
    }
  }
  return [];
}
