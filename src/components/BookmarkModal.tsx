import { useEffect, useMemo, useState } from "react";
import { Check, Folder, Sparkles, X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { BookmarkNode } from "../types";
import { GLASS_ICON_PRESETS } from "../lib/hdIconEngine";
import { getLocale } from "../lib/i18n";
import { cn, deriveTitleFromUrl, normalizeUrl } from "../lib/utils";
import { BookmarkIcon } from "./BookmarkIcon";

const FOLDER_COLORS = [
  "#60a5fa",
  "#a78bfa",
  "#f472b6",
  "#fb7185",
  "#34d399",
  "#fbbf24",
  "#38bdf8",
  "#e2e8f0",
];

interface BookmarkModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "add-bookmark" | "add-folder" | "edit-node";
  editingNode?: BookmarkNode | null;
  currentFolderId: string | null;
  nodes: BookmarkNode[];
  lang: "fa" | "en";
  onSaveSingleBookmark: (data: {
    id?: string;
    title: string;
    url: string;
    parentId: string | null;
    fallbackPreset?: string;
  }) => void;
  onSaveFolder: (data: {
    id?: string;
    title: string;
    parentId: string | null;
    accentColor: string;
  }) => void;
}

export function BookmarkModal({
  open,
  onOpenChange,
  mode,
  editingNode,
  currentFolderId,
  nodes,
  lang,
  onSaveSingleBookmark,
  onSaveFolder,
}: BookmarkModalProps) {
  const loc = getLocale(lang);
  const t = loc.bookmarks;
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [parentId, setParentId] = useState<string | null>(currentFolderId);
  const [preset, setPreset] = useState<string>("auto");
  const [folderColor, setFolderColor] = useState<string>("#60a5fa");

  useEffect(() => {
    if (!open) return;
    if (mode === "edit-node" && editingNode) {
      setTitle(editingNode.title);
      setUrl(editingNode.url || "");
      setParentId(editingNode.parentId);
      setPreset(editingNode.fallbackPreset || "auto");
      setFolderColor(editingNode.accentColor || "#60a5fa");
    } else {
      setTitle("");
      setUrl("");
      setParentId(currentFolderId);
      setPreset("auto");
      setFolderColor("#60a5fa");
    }
  }, [open, mode, editingNode, currentFolderId]);

  const folderOptions = useMemo(() => {
    const blocked = new Set<string>();
    if (mode === "edit-node" && editingNode?.type === "folder") {
      const mark = (id: string) => {
        blocked.add(id);
        nodes
          .filter((n) => n.parentId === id && n.type === "folder")
          .forEach((c) => mark(c.id));
      };
      mark(editingNode.id);
    }

    const result: Array<{ id: string; label: string }> = [];
    const walk = (pid: string | null, prefix: string) => {
      nodes
        .filter(
          (n) =>
            n.type === "folder" && n.parentId === pid && !blocked.has(n.id)
        )
        .sort((a, b) => a.order - b.order)
        .forEach((f) => {
          result.push({ id: f.id, label: `${prefix}${f.title}` });
          walk(f.id, `${prefix}— `);
        });
    };
    walk(null, "");
    return result;
  }, [nodes, mode, editingNode]);

  const isFolderForm =
    mode === "add-folder" ||
    (mode === "edit-node" && editingNode?.type === "folder");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFolderForm) {
      if (!title.trim()) return;
      onSaveFolder({
        id: mode === "edit-node" ? editingNode?.id : undefined,
        title: title.trim(),
        parentId,
        accentColor: folderColor,
      });
      onOpenChange(false);
      return;
    }

    const normalized = normalizeUrl(url);
    if (!normalized) return;
    onSaveSingleBookmark({
      id: mode === "edit-node" ? editingNode?.id : undefined,
      title: title.trim() || deriveTitleFromUrl(normalized),
      url: normalized,
      parentId,
      fallbackPreset: preset === "auto" ? undefined : preset,
    });
    onOpenChange(false);
  };

  const dialogTitle = isFolderForm
    ? mode === "edit-node"
      ? t.modalEditFolder
      : t.modalAddFolder
    : mode === "edit-node"
      ? t.modalEditBookmark
      : t.modalAddBookmark;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md" />
        <Dialog.Content
          dir={lang === "fa" ? "rtl" : "ltr"}
          className="liquid-glass-modal fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100vw-24px)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[30px] p-5 text-glass-primary outline-none sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <Dialog.Title className="text-base font-extrabold text-glass-primary">
              {dialogTitle}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={loc.common.close}
                className="liquid-pill flex h-10 w-10 items-center justify-center rounded-full text-glass-secondary cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {isFolderForm ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-glass-secondary">
                    {t.folderNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="liquid-input h-11 w-full rounded-2xl px-3.5 text-sm outline-none"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-glass-secondary">
                    {t.folderTintLabel}
                  </span>
                  <div className="flex flex-wrap gap-2.5">
                    {FOLDER_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setFolderColor(col)}
                        style={{ backgroundColor: col }}
                        className={cn(
                          "flex h-10 w-10 items-center justify-center rounded-2xl border border-white/40 transition-transform cursor-pointer",
                          folderColor === col && "scale-110 ring-2 ring-white"
                        )}
                      >
                        {folderColor === col && (
                          <Check className="h-4 w-4 text-slate-950" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 rounded-2xl border border-white/12 bg-white/6 p-3">
                  <BookmarkIcon
                    title={title || "Preview"}
                    url={url}
                    iconDataUrl={
                      preset === "auto" ? editingNode?.iconDataUrl : undefined
                    }
                    fallbackPreset={preset === "auto" ? undefined : preset}
                    size="lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-glass-primary">
                      {title || deriveTitleFromUrl(url) || t.addBookmark}
                    </div>
                    <p className="mt-0.5 text-[11px] text-glass-muted">
                      {t.autoHdHint}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-glass-secondary">
                    {t.urlLabel}
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    autoFocus
                    placeholder="https://example.com"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="liquid-input h-11 w-full rounded-2xl px-3.5 text-sm outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-glass-secondary">
                    {t.titleLabel}
                  </label>
                  <input
                    type="text"
                    placeholder={t.titleOptionalPlaceholder}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="liquid-input h-11 w-full rounded-2xl px-3.5 text-sm outline-none"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-glass-secondary">
                    {t.defaultIconStyle}
                  </span>
                  <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
                    <button
                      type="button"
                      onClick={() => setPreset("auto")}
                      className={cn(
                        "flex h-11 flex-col items-center justify-center rounded-2xl border border-white/20 bg-white/8 text-[10px] font-bold cursor-pointer",
                        preset === "auto" && "ring-2 ring-white bg-white/20"
                      )}
                    >
                      <Sparkles className="h-4 w-4 accent-text" />
                      <span>{t.autoLabel}</span>
                    </button>
                    {GLASS_ICON_PRESETS.slice(0, 14).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        title={lang === "fa" ? p.labelFa : p.labelEn}
                        onClick={() => setPreset(p.id)}
                        className={cn(
                          "flex h-11 items-center justify-center rounded-2xl p-0.5 transition-transform cursor-pointer",
                          preset === p.id && "scale-108 ring-2 ring-white"
                        )}
                      >
                        <BookmarkIcon
                          title={p.labelEn}
                          fallbackPreset={p.id}
                          size="sm"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-xs font-bold text-glass-secondary">
                <Folder className="h-3.5 w-3.5 accent-text" />
                {t.targetFolderLabel}
              </label>
              <select
                value={parentId ?? "__ROOT__"}
                onChange={(e) =>
                  setParentId(
                    e.target.value === "__ROOT__" ? null : e.target.value
                  )
                }
                className="liquid-input h-11 w-full rounded-2xl px-3 text-xs font-semibold outline-none"
              >
                <option value="__ROOT__" className="bg-slate-900 text-white">
                  {t.rootFolder}
                </option>
                {folderOptions.map((opt) => (
                  <option
                    key={opt.id}
                    value={opt.id}
                    className="bg-slate-900 text-white"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="liquid-pill min-h-11 rounded-full px-5 text-xs font-bold text-glass-secondary cursor-pointer"
                >
                  {loc.common.cancel}
                </button>
              </Dialog.Close>

              <button
                type="submit"
                style={{ backgroundColor: "var(--lg-accent)" }}
                className="min-h-11 rounded-full px-6 text-xs font-extrabold text-slate-950 shadow-lg cursor-pointer"
              >
                {loc.common.save}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
