import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Folder,
  FolderInput,
  FolderPlus,
  Home,
  Monitor,
  MoreHorizontal,
  PanelRight,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { motion } from "motion/react";
import type { BookmarkNode, LayoutConfig, NativeAppId } from "../types";
import { openBookmarkUrl, openMultipleUrls } from "../lib/chromeBridge";
import { getLocale } from "../lib/i18n";
import { cn, extractDomain, formatDigits } from "../lib/utils";
import { BookmarkIcon } from "./BookmarkIcon";
import { NativeAppIcon } from "./NativeAppIcon";

interface BookmarkWorkspaceProps {
  nodes: BookmarkNode[];
  currentFolderId: string | null;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  lang: "fa" | "en";
  layout: LayoutConfig;
  refreshingIds: Record<string, boolean>;
  autoFocusSearch?: boolean;
  onNavigateFolder: (folderId: string | null) => void;
  onAddBookmark: () => void;
  onAddFolder: () => void;
  onRefreshAllIcons?: () => void;
  onOpenNativeApp?: (appId: NativeAppId) => void;
  onOpenInSidePanel?: (url: string, title: string) => void;
  onOpenInWindow?: (node: BookmarkNode) => void;
  onContextMenuNode?: (e: React.MouseEvent, node: BookmarkNode) => void;
  onEditNode: (node: BookmarkNode) => void;
  onDeleteNode: (node: BookmarkNode) => void;
  onMoveNodeModal: (node: BookmarkNode) => void;
  onTogglePin: (node: BookmarkNode) => void;
  onToggleDesktop: (node: BookmarkNode) => void;
  onRefreshHdIcon: (node: BookmarkNode) => void;
  onStepOrder: (node: BookmarkNode, direction: -1 | 1) => void;
  onReorderOrNest: (
    draggedId: string,
    targetId: string,
    mode: "before" | "after" | "inside"
  ) => void;
  onDropIntoFolder: (draggedId: string, folderId: string | null) => void;
}

export function BookmarkWorkspace({
  nodes,
  currentFolderId,
  searchQuery,
  onSearchQueryChange,
  lang,
  layout,
  refreshingIds,
  autoFocusSearch = false,
  onNavigateFolder,
  onAddBookmark,
  onAddFolder,
  onRefreshAllIcons,
  onOpenNativeApp,
  onOpenInSidePanel,
  onOpenInWindow,
  onContextMenuNode,
  onEditNode,
  onDeleteNode,
  onMoveNodeModal,
  onTogglePin,
  onToggleDesktop,
  onRefreshHdIcon,
  onStepOrder,
  onReorderOrNest,
  onDropIntoFolder,
}: BookmarkWorkspaceProps) {
  const t = getLocale(lang).bookmarks;
  const common = getLocale(lang).common;
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!autoFocusSearch) return;
    const id = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(id);
  }, [autoFocusSearch]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<{
    targetId: string;
    mode: "before" | "after" | "inside";
  } | null>(null);
  const [crumbDropId, setCrumbDropId] = useState<string | "ROOT" | null>(null);

  const breadcrumbs = useMemo(() => {
    const chain: BookmarkNode[] = [];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    let cursor = currentFolderId ? byId.get(currentFolderId) : undefined;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor.id)) {
      guard.add(cursor.id);
      chain.unshift(cursor);
      cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
    }
    return chain;
  }, [nodes, currentFolderId]);

  const isSearching = searchQuery.trim().length > 0;

  // Pre-index children by parentId in O(N) so 1,000+ bookmarks & nested folders render instantaneously
  const childrenByParent = useMemo(() => {
    const map = new Map<string | null, BookmarkNode[]>();
    for (const n of nodes) {
      const list = map.get(n.parentId);
      if (list) list.push(n);
      else map.set(n.parentId, [n]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.order - b.order);
    }
    return map;
  }, [nodes]);

  // Unified ordered items
  const visibleItems = useMemo(() => {
    if (isSearching) {
      const q = searchQuery.trim().toLowerCase();
      return nodes
        .filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            (n.url && n.url.toLowerCase().includes(q))
        )
        .sort((a, b) => a.order - b.order);
    }
    return childrenByParent.get(currentFolderId) || [];
  }, [nodes, childrenByParent, currentFolderId, isSearching, searchQuery]);

  const getFolderChildren = (folderId: string) =>
    childrenByParent.get(folderId) || [];

  const computeDropMode = (
    e: React.DragEvent<HTMLElement>,
    target: BookmarkNode
  ): "before" | "after" | "inside" => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const isRtl = lang === "fa";

    if (target.type === "folder") {
      if (relX > 0.22 && relX < 0.78) {
        return "inside";
      }
      if (isRtl) return relX >= 0.78 ? "before" : "after";
      return relX <= 0.22 ? "before" : "after";
    }

    if (isRtl) return relX >= 0.5 ? "before" : "after";
    return relX < 0.5 ? "before" : "after";
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggingId(id);
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDropIndicator(null);
    setCrumbDropId(null);
  };

  const isInsideSystemFolder = useMemo(() => {
    if (!currentFolderId) return false;
    const cur = nodes.find((n) => n.id === currentFolderId);
    return Boolean(cur?.isSystem);
  }, [nodes, currentFolderId]);

  const handleOpenBookmark = (e: React.MouseEvent, node: BookmarkNode) => {
    if (draggingId) return;
    if (node.nativeAppId) {
      onOpenNativeApp?.(node.nativeAppId);
      return;
    }
    if (!node.url) return;
    openBookmarkUrl(node.url, e.metaKey || e.ctrlKey || e.button === 1);
  };

  const tileBoxSize = {
    sm: "h-14 w-14 rounded-[18px]",
    md: "h-[68px] w-[68px] rounded-[22px]",
    lg: "h-20 w-20 rounded-[26px]",
  }[layout.iconSize];

  const handleOpenAllInFolder = (folderId: string) => {
    const urls = nodes
      .filter((n) => n.parentId === folderId && n.type === "bookmark" && n.url)
      .map((b) => b.url as string);
    if (urls.length > 0) openMultipleUrls(urls);
  };

  const renderContextMenu = (node: BookmarkNode) => (
    <DropdownMenu.Root dir={lang === "fa" ? "rtl" : "ltr"}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          aria-label={t.moreOptionsAria}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white/90 backdrop-blur-md transition-all hover:bg-black/60 cursor-pointer"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          sideOffset={6}
          align={lang === "fa" ? "start" : "end"}
          onClick={(e) => e.stopPropagation()}
          className="liquid-glass-modal z-50 min-w-[185px] rounded-2xl p-1.5 text-xs font-medium text-glass-primary"
        >
          {node.type === "folder" && node.specialVariant !== "tools" && (
            <DropdownMenu.Item
              onSelect={() => handleOpenAllInFolder(node.id)}
              className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5 text-emerald-400" />
              {t.openAllInTabs}
            </DropdownMenu.Item>
          )}

          {node.type === "bookmark" && !node.nativeAppId && node.url && (
            <>
              <DropdownMenu.Item
                onSelect={() => openBookmarkUrl(node.url!, true)}
                className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
                {t.openInNewTab}
              </DropdownMenu.Item>

              {onOpenInSidePanel && (
                <DropdownMenu.Item
                  onSelect={() => onOpenInSidePanel(node.url!, node.title)}
                  className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
                >
                  <PanelRight className="h-3.5 w-3.5 text-violet-400" />
                  {t.openInSidePanel}
                </DropdownMenu.Item>
              )}

              {onOpenInWindow && (
                <DropdownMenu.Item
                  onSelect={() => onOpenInWindow(node)}
                  className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
                >
                  <AppWindow className="h-3.5 w-3.5 text-emerald-400" />
                  {t.openInWindow}
                </DropdownMenu.Item>
              )}

              <DropdownMenu.Separator className="my-1 h-px bg-white/12" />
            </>
          )}

          {node.nativeAppId && onOpenNativeApp && (
            <>
              <DropdownMenu.Item
                onSelect={() => onOpenNativeApp(node.nativeAppId!)}
                className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
              >
                <AppWindow className="h-3.5 w-3.5 text-emerald-400" />
                {t.openAppWindow}
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1 h-px bg-white/12" />
            </>
          )}

          {!node.isSystem && (
            <>
              <DropdownMenu.Item
                onSelect={() => onEditNode(node)}
                className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 accent-text" />
                {t.edit}
              </DropdownMenu.Item>

              <DropdownMenu.Item
                onSelect={() => onMoveNodeModal(node)}
                className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
              >
                <FolderInput className="h-3.5 w-3.5 accent-text" />
                {t.moveTo}
              </DropdownMenu.Item>

              <DropdownMenu.Item
                onSelect={() => onStepOrder(node, -1)}
                className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
              >
                {lang === "fa" ? (
                  <ArrowRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowLeft className="h-3.5 w-3.5" />
                )}
                {t.moveEarlier}
              </DropdownMenu.Item>

              <DropdownMenu.Item
                onSelect={() => onStepOrder(node, 1)}
                className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
              >
                {lang === "fa" ? (
                  <ArrowLeft className="h-3.5 w-3.5" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5" />
                )}
                {t.moveLater}
              </DropdownMenu.Item>
            </>
          )}

          <DropdownMenu.Item
            onSelect={() => onToggleDesktop(node)}
            className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
          >
            <Monitor className="h-3.5 w-3.5 text-sky-400" />
            {node.onDesktop ? t.removeFromDesktop : t.addToDesktop}
          </DropdownMenu.Item>

          {node.type === "bookmark" && !node.nativeAppId && (
            <>
              <DropdownMenu.Item
                onSelect={() => onTogglePin(node)}
                className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
              >
                <Pin className="h-3.5 w-3.5 text-amber-400" />
                {node.pinned ? t.unpin : t.pin}
              </DropdownMenu.Item>

              <DropdownMenu.Item
                onSelect={() => onRefreshHdIcon(node)}
                className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 outline-none hover:bg-white/12 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />
                {t.refreshHdIcon}
              </DropdownMenu.Item>
            </>
          )}

          {!node.isSystem && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-white/12" />

              <DropdownMenu.Item
                onSelect={() => onDeleteNode(node)}
                className="flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 text-rose-400 outline-none hover:bg-rose-500/15 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.delete}
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Minimal Floating Breadcrumb & Actions Pill Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Breadcrumb Path + Back Button when inside a folder */}
        <div className="liquid-glass glass-scroll flex max-w-full items-center gap-1 overflow-x-auto rounded-full px-2 py-1">
          {currentFolderId !== null && (
            <button
              type="button"
              onClick={() => {
                const parentId =
                  breadcrumbs.length > 1
                    ? breadcrumbs[breadcrumbs.length - 2].id
                    : null;
                onNavigateFolder(parentId);
              }}
              title={common.back}
              aria-label={common.back}
              className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-white/12 px-2.5 text-xs font-bold text-glass-primary transition-all hover:bg-white/22 active:scale-95 cursor-pointer"
            >
              {lang === "fa" ? (
                <ArrowRight className="h-3.5 w-3.5 accent-text" />
              ) : (
                <ArrowLeft className="h-3.5 w-3.5 accent-text" />
              )}
              <span className="hidden sm:inline">{common.back}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigateFolder(null)}
            onDragOver={(e) => {
              e.preventDefault();
              setCrumbDropId("ROOT");
            }}
            onDragLeave={() => {
              if (crumbDropId === "ROOT") setCrumbDropId(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setCrumbDropId(null);
              const id = draggingId || e.dataTransfer.getData("text/plain");
              if (id) onDropIntoFolder(id, null);
              handleDragEnd();
            }}
            className={cn(
              "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-all cursor-pointer",
              currentFolderId === null
                ? "bg-white/20 text-glass-primary"
                : "text-glass-secondary hover:bg-white/10",
              crumbDropId === "ROOT" && "ring-2 ring-white bg-white/30 scale-105"
            )}
          >
            <Home className="h-3.5 w-3.5 accent-text" />
            <span>{t.rootFolder}</span>
          </button>

          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            const isHover = crumbDropId === crumb.id;
            return (
              <div key={crumb.id} className="flex shrink-0 items-center gap-1">
                {lang === "fa" ? (
                  <ChevronLeft className="h-3.5 w-3.5 text-glass-muted" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-glass-muted" />
                )}
                <button
                  type="button"
                  onClick={() => onNavigateFolder(crumb.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setCrumbDropId(crumb.id);
                  }}
                  onDragLeave={() => {
                    if (crumbDropId === crumb.id) setCrumbDropId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setCrumbDropId(null);
                    const id = draggingId || e.dataTransfer.getData("text/plain");
                    if (id && id !== crumb.id) onDropIntoFolder(id, crumb.id);
                    handleDragEnd();
                  }}
                  className={cn(
                    "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all cursor-pointer",
                    isLast
                      ? "bg-white/20 text-glass-primary font-bold"
                      : "text-glass-secondary hover:bg-white/10",
                    isHover && "ring-2 ring-white bg-white/30 scale-105"
                  )}
                >
                  <Folder
                    className="h-3.5 w-3.5"
                    style={{ color: crumb.accentColor || "var(--lg-accent)" }}
                  />
                  <span className="max-w-[130px] truncate">{crumb.title}</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Clean Minimal Action Bar: Instant Search + New Folder + Consolidated Manage Menu */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Instant Bookmark & Folder Search Box */}
          <div className="liquid-input relative flex h-10 w-full items-center rounded-full px-3 transition-all duration-150 focus-within:ring-2 focus-within:ring-white/30 sm:w-56">
            <Search className="h-3.5 w-3.5 shrink-0 text-glass-muted" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Backspace" &&
                  !searchQuery &&
                  currentFolderId !== null
                ) {
                  e.preventDefault();
                  const parentId =
                    breadcrumbs.length > 1
                      ? breadcrumbs[breadcrumbs.length - 2].id
                      : null;
                  onNavigateFolder(parentId);
                }
              }}
              placeholder={t.searchPlaceholder}
              className="h-full w-full bg-transparent px-2 text-xs font-medium text-glass-primary placeholder:text-glass-muted outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange("")}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-glass-muted hover:bg-white/15 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {!isInsideSystemFolder && (
            <button
              type="button"
              onClick={onAddFolder}
              className="liquid-pill inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-glass-primary cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5 accent-text" />
              <span>{t.newFolder}</span>
            </button>
          )}

          {onRefreshAllIcons && (
            <button
              type="button"
              onClick={onRefreshAllIcons}
              title={t.refreshAllIcons}
              className="liquid-pill inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-glass-primary cursor-pointer"
            >
              <Sparkles
                className={cn(
                  "h-3.5 w-3.5 text-emerald-400",
                  Object.keys(refreshingIds).length > 0 && "animate-pulse"
                )}
              />
              <span className="hidden sm:inline">{t.refreshAllIcons}</span>
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {visibleItems.length === 0 ? (
        <div className="liquid-glass flex flex-col items-center justify-center rounded-[32px] px-6 py-12 text-center">
          <p className="mb-1 text-base font-extrabold text-glass-primary">
            {t.emptyTitle}
          </p>
          <p className="mb-5 max-w-sm text-xs leading-relaxed text-glass-muted">
            {t.emptyDesc}
          </p>
          {!isInsideSystemFolder && (
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={onAddBookmark}
                style={{ backgroundColor: "var(--lg-accent)" }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-extrabold text-slate-950 shadow-lg cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {t.addBookmark}
              </button>
              <button
                type="button"
                onClick={onAddFolder}
                className="liquid-pill inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-bold text-glass-primary cursor-pointer"
              >
                <FolderPlus className="h-4 w-4 accent-text" />
                {t.newFolder}
              </button>
            </div>
          )}
        </div>
      ) : layout.bookmarkStyle === "squircle" ? (
        /* =========================================================
           APPLE SQUIRCLE LAUNCHPAD GRID (Airy, Luminous, True D&D)
           ========================================================= */
        <motion.div
          key={`sq_${currentFolderId ?? "root"}_${isSearching ? "s" : "n"}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "grid gap-x-3 gap-y-5 pt-2",
            layout.iconSize === "sm"
              ? "grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7"
              : layout.iconSize === "lg"
                ? "grid-cols-3 sm:grid-cols-4 md:grid-cols-5"
                : "grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6"
          )}
        >
          {visibleItems.map((node, idx) => {
            const isDragging = draggingId === node.id;
            const isDrop = dropIndicator?.targetId === node.id;
            const dropMode = isDrop ? dropIndicator?.mode : null;
            const isRefreshing = Boolean(refreshingIds[node.id]);

            if (node.type === "folder") {
              const children = getFolderChildren(node.id);
              const preview = children.slice(0, 4);

              return (
                <motion.div
                  key={node.id}
                  layout="position"
                  initial={{ opacity: 0, scale: 0.88, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{
                    duration: 0.26,
                    delay: Math.min(idx * 0.025, 0.22),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                <div
                  draggable
                  onDragStart={(e) => handleDragStart(e, node.id)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (draggingId === node.id) return;
                    const mode = computeDropMode(e, node);
                    setDropIndicator({ targetId: node.id, mode });
                  }}
                  onDragLeave={() => {
                    if (dropIndicator?.targetId === node.id) {
                      setDropIndicator(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const mode = computeDropMode(e, node);
                    const id =
                      draggingId || e.dataTransfer.getData("text/plain");
                    handleDragEnd();
                    if (id && id !== node.id) {
                      onReorderOrNest(id, node.id, mode);
                    }
                  }}
                  onClick={() => onNavigateFolder(node.id)}
                  className={cn(
                    "group relative flex flex-col items-center gap-2 select-none cursor-pointer transition-all",
                    isDragging && "opacity-40 scale-95"
                  )}
                >
                  {/* Vertical Insertion Line for Before / After Reorder */}
                  {dropMode === "before" && (
                    <span className="pointer-events-none absolute -start-1.5 top-1 bottom-6 w-1 rounded-full bg-white shadow-[0_0_12px_white]" />
                  )}
                  {dropMode === "after" && (
                    <span className="pointer-events-none absolute -end-1.5 top-1 bottom-6 w-1 rounded-full bg-white shadow-[0_0_12px_white]" />
                  )}

                  {/* Apple Liquid Glass 2x2 Folder Squircle (distinct prismatic style for Suggested folder!) */}
                  <div
                    style={
                      dropMode === "inside"
                        ? {
                            boxShadow:
                              "0 0 0 3px rgba(255,255,255,0.9), 0 0 32px color-mix(in srgb, var(--lg-accent) 80%, transparent)",
                          }
                        : node.specialVariant === "suggested"
                          ? {
                              background:
                                "linear-gradient(135deg, rgba(16,185,129,0.22) 0%, rgba(56,189,248,0.18) 55%, rgba(139,92,246,0.22) 100%)",
                              boxShadow:
                                "0 12px 30px -8px rgba(16,185,129,0.35), inset 0 1.5px 1px rgba(255,255,255,0.7)",
                            }
                          : undefined
                    }
                    className={cn(
                      "liquid-squircle relative grid grid-cols-2 grid-rows-2 gap-1.5 p-2.5 transition-transform",
                      tileBoxSize,
                      dropMode === "inside" && "scale-110 bg-white/25"
                    )}
                  >
                    {node.specialVariant === "suggested" && (
                      <span className="pointer-events-none absolute -start-1.5 -top-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-400 text-slate-950 shadow-md">
                        <Sparkles className="h-3 w-3" />
                      </span>
                    )}
                    {preview.length > 0 ? (
                      preview.map((child) =>
                        child.type === "folder" ? (
                          <div
                            key={child.id}
                            className="flex items-center justify-center rounded-lg bg-white/18"
                          >
                            <Folder
                              className="h-3.5 w-3.5"
                              style={{
                                color: child.accentColor || "var(--lg-accent)",
                              }}
                            />
                          </div>
                        ) : (
                          <BookmarkIcon
                            key={child.id}
                            title={child.title}
                            url={child.url}
                            iconDataUrl={child.iconDataUrl}
                            fallbackPreset={child.fallbackPreset}
                            size="xs"
                            className="h-full w-full rounded-lg p-0.5"
                          />
                        )
                      )
                    ) : (
                      <div className="col-span-2 row-span-2 flex items-center justify-center">
                        <Folder
                          className="h-7 w-7 opacity-85"
                          style={{
                            color: node.accentColor || "var(--lg-accent)",
                          }}
                        />
                      </div>
                    )}

                    {/* Floating Context Menu */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute -end-2 -top-2 z-20 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 sm:opacity-0 max-sm:opacity-100"
                    >
                      {renderContextMenu(node)}
                    </div>

                    {/* Item count subtle pill */}
                    <span className="pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full border border-white/25 bg-black/55 px-1.5 py-0.2 text-[9px] font-bold text-white backdrop-blur-md">
                      {formatDigits(children.length, lang)}
                    </span>
                  </div>

                  <span
                    dir="auto"
                    className="line-clamp-2 max-w-[116px] text-center text-xs leading-snug font-semibold text-glass-primary drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]"
                  >
                    {dropMode === "inside" ? t.dropInsideHint : node.title}
                  </span>

                  {/* Full-Title Floating Liquid Glass Tooltip on Hover */}
                  <div className="pointer-events-none absolute -top-2 left-1/2 z-30 w-max max-w-[260px] -translate-x-1/2 -translate-y-full rounded-2xl border border-white/20 bg-slate-950/92 px-3 py-1.5 text-center text-xs font-bold text-white opacity-0 shadow-2xl backdrop-blur-xl transition-all duration-150 group-hover:opacity-100">
                    <div dir="auto" className="break-words leading-snug">
                      {node.title}
                    </div>
                  </div>
                </div>
                </motion.div>
              );
            }

            // Bookmark Squircle Tile
            return (
              <motion.div
                key={node.id}
                layout="position"
                initial={{ opacity: 0, scale: 0.88, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{
                  duration: 0.26,
                  delay: Math.min(idx * 0.025, 0.22),
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
              <div
                draggable
                onDragStart={(e) => handleDragStart(e, node.id)}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggingId === node.id) return;
                  const mode = computeDropMode(e, node);
                  setDropIndicator({ targetId: node.id, mode });
                }}
                onDragLeave={() => {
                  if (dropIndicator?.targetId === node.id) {
                    setDropIndicator(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const mode = computeDropMode(e, node);
                  const id = draggingId || e.dataTransfer.getData("text/plain");
                  handleDragEnd();
                  if (id && id !== node.id) {
                    onReorderOrNest(id, node.id, mode);
                  }
                }}
                onClick={(e) => handleOpenBookmark(e, node)}
                onContextMenu={(e) => onContextMenuNode?.(e, node)}
                className={cn(
                  "group relative flex flex-col items-center gap-2 select-none cursor-pointer transition-all",
                  isDragging && "opacity-40 scale-95"
                )}
              >
                {dropMode === "before" && (
                  <span className="pointer-events-none absolute -start-1.5 top-1 bottom-6 w-1 rounded-full bg-white shadow-[0_0_12px_white]" />
                )}
                {dropMode === "after" && (
                  <span className="pointer-events-none absolute -end-1.5 top-1 bottom-6 w-1 rounded-full bg-white shadow-[0_0_12px_white]" />
                )}

                <div
                  className={cn(
                    "liquid-squircle relative flex items-center justify-center",
                    node.nativeAppId ? "p-1.5" : "p-2.5",
                    tileBoxSize
                  )}
                >
                  {node.nativeAppId ? (
                    <NativeAppIcon
                      appId={node.nativeAppId}
                      className="pointer-events-none h-full w-full"
                    />
                  ) : (
                    <BookmarkIcon
                      title={node.title}
                      url={node.url}
                      iconDataUrl={node.iconDataUrl}
                      fallbackPreset={node.fallbackPreset}
                      size={layout.iconSize === "sm" ? "sm" : "md"}
                      className="pointer-events-none h-full w-full border-0 bg-transparent p-0 shadow-none"
                    />
                  )}

                  {isRefreshing && (
                    <span className="absolute -bottom-1 -end-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white">
                      <RefreshCw className="h-3 w-3 animate-spin" />
                    </span>
                  )}

                  {node.pinned && (
                    <span className="absolute -top-1 -start-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow">
                      <Pin className="h-2.5 w-2.5 fill-current" />
                    </span>
                  )}

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute -end-2 -top-2 z-20 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 max-sm:opacity-100"
                  >
                    {renderContextMenu(node)}
                  </div>
                </div>

                <span
                  dir="auto"
                  className="line-clamp-2 max-w-[116px] text-center text-xs leading-snug font-semibold text-glass-primary drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]"
                >
                  {node.title}
                </span>

                {/* Full-Title + Domain Floating Liquid Glass Tooltip on Hover */}
                <div className="pointer-events-none absolute -top-2 left-1/2 z-30 w-max max-w-[280px] -translate-x-1/2 -translate-y-full rounded-2xl border border-white/20 bg-slate-950/92 px-3 py-2 text-center opacity-0 shadow-2xl backdrop-blur-xl transition-all duration-150 group-hover:opacity-100">
                  <div
                    dir="auto"
                    className="break-words text-xs font-bold leading-snug text-white"
                  >
                    {node.title}
                  </div>
                  {node.url && (
                    <div
                      dir="ltr"
                      className="mt-0.5 truncate font-mono text-[10px] text-emerald-300/90"
                    >
                      {extractDomain(node.url)}
                    </div>
                  )}
                </div>
              </div>
              </motion.div>
            );
          })}

          {/* Clean Floating "+" Add Tile — only inside real Chrome Bookmark folders */}
          {!isInsideSystemFolder && (
            <button
              type="button"
              onClick={onAddBookmark}
              className="group flex flex-col items-center gap-2 cursor-pointer"
            >
              <div
                className={cn(
                  "liquid-squircle flex items-center justify-center text-glass-secondary transition-colors group-hover:text-glass-primary",
                  tileBoxSize
                )}
              >
                <Plus className="h-7 w-7 stroke-[1.8]" />
              </div>
              <span className="text-xs font-medium text-glass-muted group-hover:text-glass-primary">
                {t.addBookmark}
              </span>
            </button>
          )}
        </motion.div>
      ) : (
        /* =========================================================
           COMPACT CARD MODE (For users with 100s of links)
           ========================================================= */
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((node) => {
            const isDragging = draggingId === node.id;
            const isDrop = dropIndicator?.targetId === node.id;
            const dropMode = isDrop ? dropIndicator?.mode : null;
            const childrenCount =
              node.type === "folder" ? getFolderChildren(node.id).length : 0;

            return (
              <div
                key={node.id}
                draggable
                onDragStart={(e) => handleDragStart(e, node.id)}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggingId === node.id) return;
                  setDropIndicator({
                    targetId: node.id,
                    mode: computeDropMode(e, node),
                  });
                }}
                onDragLeave={() => {
                  if (dropIndicator?.targetId === node.id) {
                    setDropIndicator(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const mode = computeDropMode(e, node);
                  const id = draggingId || e.dataTransfer.getData("text/plain");
                  handleDragEnd();
                  if (id && id !== node.id) {
                    onReorderOrNest(id, node.id, mode);
                  }
                }}
                onClick={(e) =>
                  node.type === "folder"
                    ? onNavigateFolder(node.id)
                    : handleOpenBookmark(e, node)
                }
                onContextMenu={(e) => {
                  if (node.type !== "folder") {
                    onContextMenuNode?.(e, node);
                  }
                }}
                className={cn(
                  "liquid-glass group relative flex items-center justify-between gap-3 rounded-[22px] p-3 select-none cursor-pointer transition-all hover:bg-white/15",
                  isDragging && "opacity-40 scale-95",
                  dropMode === "inside" && "ring-2 ring-white scale-[1.03]",
                  dropMode === "before" && "ring-2 ring-white/80",
                  dropMode === "after" && "ring-2 ring-white/50"
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  {node.type === "folder" ? (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/12">
                      <Folder
                        className="h-5 w-5"
                        style={{
                          color: node.accentColor || "var(--lg-accent)",
                        }}
                      />
                    </div>
                  ) : node.nativeAppId ? (
                    <div className="h-9 w-9 shrink-0">
                      <NativeAppIcon appId={node.nativeAppId} />
                    </div>
                  ) : (
                    <BookmarkIcon
                      title={node.title}
                      url={node.url}
                      iconDataUrl={node.iconDataUrl}
                      fallbackPreset={node.fallbackPreset}
                      size="sm"
                      className="pointer-events-none"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-glass-primary">
                      {node.title}
                    </div>
                    <div className="truncate text-[11px] text-glass-muted">
                      {node.type === "folder"
                        ? `${formatDigits(childrenCount, lang)} ${t.itemsWord}`
                        : extractDomain(node.url)}
                    </div>
                  </div>
                </div>

                <div onClick={(e) => e.stopPropagation()}>
                  {renderContextMenu(node)}
                </div>
              </div>
            );
          })}

          {!isInsideSystemFolder && (
            <button
              type="button"
              onClick={onAddBookmark}
              className="liquid-glass flex min-h-[68px] items-center justify-center gap-2 rounded-[22px] text-xs font-bold text-glass-secondary hover:bg-white/15 hover:text-glass-primary cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {t.addBookmark}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
