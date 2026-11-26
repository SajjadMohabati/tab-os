import { useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Home,
} from "lucide-react";
import type { BookmarkNode } from "../types";
import { getLocale } from "../lib/i18n";
import { cn, formatDigits } from "../lib/utils";

interface FolderTreeSidebarProps {
  nodes: BookmarkNode[];
  currentFolderId: string | null;
  lang: "fa" | "en";
  embedded?: boolean;
  onSelectFolder: (folderId: string | null) => void;
  onCreateSubfolder: (parentId: string | null) => void;
  onDropNodeIntoFolder: (draggedId: string, targetFolderId: string | null) => void;
}

export function FolderTreeSidebar({
  nodes,
  currentFolderId,
  lang,
  embedded = false,
  onSelectFolder,
  onCreateSubfolder,
  onDropNodeIntoFolder,
}: FolderTreeSidebarProps) {
  const t = getLocale(lang).bookmarks;
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    fld_dev: true,
    fld_dev_frontend: true,
  });
  const [dropHoverId, setDropHoverId] = useState<string | "ROOT" | null>(null);

  const folders = nodes
    .filter((n) => n.type === "folder")
    .sort((a, b) => a.order - b.order);

  const countDirectItems = (folderId: string | null) =>
    nodes.filter((n) => n.parentId === folderId).length;

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderBranch = (parentId: string | null, depth: number) => {
    const childFolders = folders.filter((f) => f.parentId === parentId);
    if (childFolders.length === 0) return null;

    return (
      <div className="flex flex-col gap-0.5">
        {childFolders.map((folder) => {
          const hasSubfolders = folders.some((f) => f.parentId === folder.id);
          const isOpen = Boolean(expanded[folder.id]);
          const isActive = currentFolderId === folder.id;
          const isDropTarget = dropHoverId === folder.id;
          const count = countDirectItems(folder.id);

          return (
            <div key={folder.id} className="flex flex-col">
              <div
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.setData("text/plain", folder.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDropHoverId(folder.id);
                }}
                onDragLeave={(e) => {
                  e.stopPropagation();
                  if (dropHoverId === folder.id) setDropHoverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDropHoverId(null);
                  const draggedId = e.dataTransfer.getData("text/plain");
                  if (draggedId && draggedId !== folder.id) {
                    onDropNodeIntoFolder(draggedId, folder.id);
                    setExpanded((prev) => ({ ...prev, [folder.id]: true }));
                  }
                }}
                style={{
                  paddingInlineStart: `${Math.min(depth * 14, 112) + 8}px`,
                }}
                onClick={() => onSelectFolder(folder.id)}
                className={cn(
                  "group flex min-h-10 items-center justify-between gap-1.5 rounded-2xl pe-2 py-1.5 text-xs font-medium transition-all cursor-pointer select-none",
                  isActive
                    ? "bg-cyan-400/20 text-glass-primary ring-1 ring-cyan-400/50 font-bold"
                    : "text-glass-secondary hover:bg-white/12",
                  isDropTarget &&
                    "bg-cyan-400/30 ring-2 ring-cyan-300 scale-[1.01]"
                )}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  {hasSubfolders ? (
                    <button
                      type="button"
                      onClick={(e) => toggleExpand(folder.id, e)}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg hover:bg-white/15"
                    >
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : lang === "fa" ? (
                        <ChevronLeft className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                  ) : (
                    <span className="w-6 shrink-0" />
                  )}

                  {isActive || isOpen ? (
                    <FolderOpen
                      className="h-4 w-4 shrink-0"
                      style={{ color: folder.accentColor || "#38bdf8" }}
                    />
                  ) : (
                    <Folder
                      className="h-4 w-4 shrink-0"
                      style={{ color: folder.accentColor || "#38bdf8" }}
                    />
                  )}

                  <span className="truncate">{folder.title}</span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title={t.newFolder}
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpanded((prev) => ({ ...prev, [folder.id]: true }));
                      onCreateSubfolder(folder.id);
                    }}
                    className="flex h-6 w-6 items-center justify-center rounded-lg opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white/20"
                  >
                    <FolderPlus className="h-3.5 w-3.5 text-cyan-400" />
                  </button>
                  <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-glass-muted">
                    {formatDigits(count, lang)}
                  </span>
                </div>
              </div>

              {hasSubfolders && isOpen && renderBranch(folder.id, depth + 1)}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className={cn(
        "flex flex-col",
        embedded ? "h-full" : "liquid-glass rounded-[28px] p-4"
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <span className="text-xs font-bold tracking-wide text-glass-secondary">
          {t.folderTree}
        </span>
        <button
          type="button"
          onClick={() => onCreateSubfolder(currentFolderId)}
          className="liquid-pill inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-xs font-semibold text-cyan-600 dark:text-cyan-300 cursor-pointer"
        >
          <FolderPlus className="h-3.5 w-3.5" />
          <span>{t.newFolder}</span>
        </button>
      </div>

      <div className="glass-scroll max-h-[340px] overflow-y-auto pe-1">
        {/* Root item */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDropHoverId("ROOT");
          }}
          onDragLeave={() => {
            if (dropHoverId === "ROOT") setDropHoverId(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDropHoverId(null);
            const draggedId = e.dataTransfer.getData("text/plain");
            if (draggedId) onDropNodeIntoFolder(draggedId, null);
          }}
          onClick={() => onSelectFolder(null)}
          className={cn(
            "mb-1 flex min-h-10 items-center justify-between rounded-2xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer select-none",
            currentFolderId === null
              ? "bg-cyan-400/20 text-glass-primary ring-1 ring-cyan-400/50 font-bold"
              : "text-glass-secondary hover:bg-white/12",
            dropHoverId === "ROOT" && "bg-cyan-400/30 ring-2 ring-cyan-300"
          )}
        >
          <span className="flex items-center gap-2">
            <Home className="h-4 w-4 text-cyan-400" />
            {t.rootFolder}
          </span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-glass-muted">
            {formatDigits(countDirectItems(null), lang)}
          </span>
        </div>

        {renderBranch(null, 0)}
      </div>
    </div>
  );
}
