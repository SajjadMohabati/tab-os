import { useMemo } from "react";
import { Folder, Home, X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { BookmarkNode } from "../types";
import { getLocale } from "../lib/i18n";
import { cn } from "../lib/utils";

interface MoveNodeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  movingNode: BookmarkNode | null;
  nodes: BookmarkNode[];
  lang: "fa" | "en";
  onConfirmMove: (nodeId: string, targetFolderId: string | null) => void;
}

export function MoveNodeModal({
  open,
  onOpenChange,
  movingNode,
  nodes,
  lang,
  onConfirmMove,
}: MoveNodeModalProps) {
  const loc = getLocale(lang);
  const t = loc.bookmarks;

  const validTargets = useMemo(() => {
    if (!movingNode) return [];
    const blocked = new Set<string>();
    if (movingNode.type === "folder") {
      const collect = (id: string) => {
        blocked.add(id);
        nodes
          .filter((n) => n.parentId === id && n.type === "folder")
          .forEach((c) => collect(c.id));
      };
      collect(movingNode.id);
    }

    const list: Array<{ id: string; title: string; depth: number; color?: string }> =
      [];
    const walk = (pid: string | null, depth: number) => {
      nodes
        .filter(
          (n) =>
            n.type === "folder" && n.parentId === pid && !blocked.has(n.id)
        )
        .sort((a, b) => a.order - b.order)
        .forEach((f) => {
          list.push({
            id: f.id,
            title: f.title,
            depth,
            color: f.accentColor,
          });
          walk(f.id, depth + 1);
        });
    };
    walk(null, 0);
    return list;
  }, [movingNode, nodes]);

  if (!movingNode) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm" />
        <Dialog.Content
          dir={lang === "fa" ? "rtl" : "ltr"}
          className="liquid-glass-modal fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[calc(100vw-24px)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[28px] p-5 text-glass-primary outline-none"
        >
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="text-sm font-extrabold">
              {t.moveModalTitle}: «{movingNode.title}»
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={loc.common.close}
                className="liquid-pill flex h-10 w-10 items-center justify-center rounded-full cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="glass-scroll flex max-h-80 flex-col gap-1.5 overflow-y-auto py-1">
            <button
              type="button"
              onClick={() => {
                onConfirmMove(movingNode.id, null);
                onOpenChange(false);
              }}
              className={cn(
                "flex min-h-11 items-center gap-2.5 rounded-2xl px-3.5 text-xs font-bold transition-all cursor-pointer",
                movingNode.parentId === null
                  ? "bg-cyan-500/20 ring-1 ring-cyan-400"
                  : "liquid-pill hover:bg-white/15"
              )}
            >
              <Home className="h-4 w-4 text-cyan-400" />
              <span>{t.rootFolder}</span>
            </button>

            {validTargets.map((folder) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => {
                  onConfirmMove(movingNode.id, folder.id);
                  onOpenChange(false);
                }}
                style={{
                  paddingInlineStart: `${Math.min(folder.depth * 16, 128) + 14}px`,
                }}
                className={cn(
                  "flex min-h-11 items-center gap-2.5 rounded-2xl pe-3.5 text-xs font-semibold transition-all cursor-pointer",
                  movingNode.parentId === folder.id
                    ? "bg-cyan-500/20 ring-1 ring-cyan-400 font-bold"
                    : "liquid-pill hover:bg-white/15"
                )}
              >
                <Folder
                  className="h-4 w-4 shrink-0"
                  style={{ color: folder.color || "#38bdf8" }}
                />
                <span className="truncate">{folder.title}</span>
              </button>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
