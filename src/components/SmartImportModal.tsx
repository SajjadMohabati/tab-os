import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  FileCode2,
  FileJson,
  Folder,
  Globe,
  Laptop,
  Layers,
  X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import type {
  BookmarkNode,
  ChromeRootFolderPreview,
  RecentTabItem,
} from "../types";
import {
  convertChromeFoldersToNodes,
  fetchRecentAndOpenTabs,
  listChromeBookmarkFolders,
  parseBookmarksHtmlFile,
  parseBulkBookmarkLines,
  parseJsonBackup,
} from "../lib/chromeBridge";
import { fmt, getLocale } from "../lib/i18n";
import { cn, formatDigits } from "../lib/utils";
import { BookmarkIcon } from "./BookmarkIcon";

type ImportSource = "menu" | "chrome" | "tabs" | "bulk";

interface SmartImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nodes: BookmarkNode[];
  currentFolderId: string | null;
  lang: "fa" | "en";
  onImportNodes: (imported: BookmarkNode[]) => void;
  onImportBulkLinks: (
    items: Array<{ title: string; url: string }>,
    targetParentId: string | null
  ) => void;
}

export function SmartImportModal({
  open,
  onOpenChange,
  nodes,
  currentFolderId,
  lang,
  onImportNodes,
  onImportBulkLinks,
}: SmartImportModalProps) {
  const loc = getLocale(lang);
  const t = loc.import;
  const tb = loc.bookmarks;
  const [source, setSource] = useState<ImportSource>("menu");
  const [targetParentId, setTargetParentId] = useState<string | null>(
    currentFolderId
  );

  // Chrome folders
  const [chromeFolders, setChromeFolders] = useState<ChromeRootFolderPreview[]>(
    []
  );
  const [selectedChromeIds, setSelectedChromeIds] = useState<
    Record<string, boolean>
  >({});

  // Open tabs
  const [openTabs, setOpenTabs] = useState<RecentTabItem[]>([]);
  const [selectedTabIds, setSelectedTabIds] = useState<Record<string, boolean>>(
    {}
  );

  // Bulk text
  const [bulkText, setBulkText] = useState("");

  const htmlInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setSource("menu");
    setTargetParentId(currentFolderId);
    setBulkText("");

    listChromeBookmarkFolders().then((list) => {
      setChromeFolders(list);
      const allSel: Record<string, boolean> = {};
      list.forEach((f) => {
        allSel[f.id] = true;
      });
      setSelectedChromeIds(allSel);
    });

    fetchRecentAndOpenTabs().then((items) => {
      const onlyOpen = items.filter((i) => i.status === "open");
      setOpenTabs(onlyOpen);
      const allTabs: Record<string, boolean> = {};
      onlyOpen.forEach((o) => {
        allTabs[o.id] = true;
      });
      setSelectedTabIds(allTabs);
    });
  }, [open, currentFolderId]);

  const folderOptions = useMemo(() => {
    const result: Array<{ id: string; label: string }> = [];
    const walk = (pid: string | null, prefix: string) => {
      nodes
        .filter((n) => n.type === "folder" && n.parentId === pid)
        .sort((a, b) => a.order - b.order)
        .forEach((f) => {
          result.push({ id: f.id, label: `${prefix}${f.title}` });
          walk(f.id, `${prefix}— `);
        });
    };
    walk(null, "");
    return result;
  }, [nodes]);

  const getStartOrder = () => {
    const siblings = nodes.filter((n) => n.parentId === targetParentId);
    return siblings.reduce((m, s) => Math.max(m, s.order), -1) + 1;
  };

  const handleImportChrome = (importAll: boolean) => {
    const chosen = importAll
      ? chromeFolders
      : chromeFolders.filter((f) => selectedChromeIds[f.id]);
    if (chosen.length === 0) return;
    const converted = convertChromeFoldersToNodes(
      chosen,
      targetParentId,
      getStartOrder()
    );
    onImportNodes(converted);
    onOpenChange(false);
  };

  const handleHtmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseBookmarksHtmlFile(text, targetParentId, getStartOrder());
    if (parsed.length > 0) {
      onImportNodes(parsed);
      onOpenChange(false);
    }
    e.target.value = "";
  };

  const handleJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseJsonBackup(text, targetParentId, getStartOrder());
    if (parsed.length > 0) {
      onImportNodes(parsed);
      onOpenChange(false);
    }
    e.target.value = "";
  };

  const handleImportTabs = () => {
    const chosen = openTabs
      .filter((tb) => selectedTabIds[tb.id])
      .map((tb) => ({ title: tb.title, url: tb.url }));
    if (chosen.length === 0) return;
    onImportBulkLinks(chosen, targetParentId);
    onOpenChange(false);
  };

  const parsedBulk = useMemo(() => parseBulkBookmarkLines(bulkText), [bulkText]);

  const handleImportBulk = () => {
    if (parsedBulk.length === 0) return;
    onImportBulkLinks(parsedBulk, targetParentId);
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md" />
        <Dialog.Content
          dir={lang === "fa" ? "rtl" : "ltr"}
          className="liquid-glass-modal fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100vw-24px)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[30px] p-5 text-glass-primary outline-none sm:p-6"
        >
          {/* Header */}
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {source !== "menu" && (
                <button
                  type="button"
                  onClick={() => setSource("menu")}
                  className="liquid-pill flex h-9 w-9 items-center justify-center rounded-full text-glass-secondary cursor-pointer"
                >
                  <ArrowRight
                    className={cn("h-4 w-4", lang === "en" && "rotate-180")}
                  />
                </button>
              )}
              <Dialog.Title className="text-base font-extrabold text-glass-primary">
                {source === "menu"
                  ? t.modalTitle
                  : source === "chrome"
                    ? t.chromeTitle
                    : source === "tabs"
                      ? t.tabsTitle
                      : t.bulkTitle}
              </Dialog.Title>
            </div>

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

          {/* Destination Folder Selector */}
          <div className="mb-4 flex flex-col gap-1.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-glass-secondary">
              <Folder className="h-3.5 w-3.5 accent-text" />
              {tb.targetFolderLabel}
            </label>
            <select
              value={targetParentId ?? "__ROOT__"}
              onChange={(e) =>
                setTargetParentId(
                  e.target.value === "__ROOT__" ? null : e.target.value
                )
              }
              className="liquid-input h-11 w-full rounded-2xl px-3 text-xs font-semibold outline-none"
            >
              <option value="__ROOT__" className="bg-slate-900 text-white">
                {tb.rootFolder}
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

          {/* Hidden File Inputs for HTML / JSON */}
          <input
            ref={htmlInputRef}
            type="file"
            accept=".html,.htm"
            onChange={handleHtmlUpload}
            className="hidden"
          />
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json"
            onChange={handleJsonUpload}
            className="hidden"
          />

          {/* Step 1: Source Picker Menu */}
          {source === "menu" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSource("chrome")}
                className="liquid-glass flex flex-col items-start gap-2 rounded-2xl p-4 text-start transition-transform hover:scale-[1.02] cursor-pointer sm:col-span-2"
              >
                <div className="flex w-full items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/12">
                    <Globe className="h-5 w-5 accent-text" />
                  </div>
                  <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-bold text-glass-secondary">
                    {fmt(t.foldersCount, {
                      count: formatDigits(chromeFolders.length, lang),
                    })}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-extrabold text-glass-primary">
                    {t.chromeTitle}
                  </div>
                  <div className="mt-0.5 text-xs text-glass-muted">
                    {t.chromeDesc}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => htmlInputRef.current?.click()}
                className="liquid-glass flex flex-col items-start gap-2 rounded-2xl p-4 text-start transition-transform hover:scale-[1.02] cursor-pointer"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/12">
                  <FileCode2 className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-glass-primary">
                    {t.htmlTitle}
                  </div>
                  <div className="mt-0.5 text-[11px] text-glass-muted">
                    {t.htmlDesc}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="liquid-glass flex flex-col items-start gap-2 rounded-2xl p-4 text-start transition-transform hover:scale-[1.02] cursor-pointer"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/12">
                  <FileJson className="h-5 w-5 text-amber-400" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-glass-primary">
                    {t.jsonTitle}
                  </div>
                  <div className="mt-0.5 text-[11px] text-glass-muted">
                    {t.jsonDesc}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSource("tabs")}
                className="liquid-glass flex flex-col items-start gap-2 rounded-2xl p-4 text-start transition-transform hover:scale-[1.02] cursor-pointer"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/12">
                  <Laptop className="h-5 w-5 text-sky-400" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-glass-primary">
                    {t.tabsTitle}
                  </div>
                  <div className="mt-0.5 text-[11px] text-glass-muted">
                    {t.tabsDesc}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSource("bulk")}
                className="liquid-glass flex flex-col items-start gap-2 rounded-2xl p-4 text-start transition-transform hover:scale-[1.02] cursor-pointer"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/12">
                  <Layers className="h-5 w-5 text-violet-400" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-glass-primary">
                    {t.bulkTitle}
                  </div>
                  <div className="mt-0.5 text-[11px] text-glass-muted">
                    {t.bulkDesc}
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Step 2A: Chrome Folders Granular / 1-Click Picker */}
          {source === "chrome" && (
            <div className="flex flex-col gap-3">
              <div className="glass-scroll flex max-h-60 flex-col gap-1.5 overflow-y-auto rounded-2xl border border-white/12 bg-black/15 p-2">
                {chromeFolders.map((f) => (
                  <label
                    key={f.id}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-1.5 hover:bg-white/10 cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedChromeIds[f.id])}
                        onChange={(e) =>
                          setSelectedChromeIds((prev) => ({
                            ...prev,
                            [f.id]: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 accent-white"
                      />
                      <Folder className="h-4 w-4 shrink-0 accent-text" />
                      <span className="truncate text-xs font-bold text-glass-primary">
                        {f.title}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-glass-muted">
                      {formatDigits(f.itemCount, lang)} {tb.itemsWord}
                    </span>
                  </label>
                ))}
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => handleImportChrome(false)}
                  className="liquid-pill min-h-11 rounded-full px-5 text-xs font-bold text-glass-primary cursor-pointer"
                >
                  {t.importSelected}
                </button>
                <button
                  type="button"
                  onClick={() => handleImportChrome(true)}
                  style={{ backgroundColor: "var(--lg-accent)" }}
                  className="min-h-11 rounded-full px-6 text-xs font-extrabold text-slate-950 shadow-lg cursor-pointer"
                >
                  {t.importAllOneClick}
                </button>
              </div>
            </div>
          )}

          {/* Step 2B: Open Tabs Picker */}
          {source === "tabs" && (
            <div className="flex flex-col gap-3">
              <div className="glass-scroll flex max-h-60 flex-col gap-1.5 overflow-y-auto rounded-2xl border border-white/12 bg-black/15 p-2">
                {openTabs.map((tb) => (
                  <label
                    key={tb.id}
                    className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-1.5 hover:bg-white/10 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(selectedTabIds[tb.id])}
                      onChange={(e) =>
                        setSelectedTabIds((prev) => ({
                          ...prev,
                          [tb.id]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-white"
                    />
                    <BookmarkIcon
                      title={tb.title}
                      url={tb.url}
                      iconDataUrl={tb.favIconUrl}
                      size="xs"
                    />
                    <span className="truncate text-xs font-semibold text-glass-primary">
                      {tb.title}
                    </span>
                  </label>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleImportTabs}
                  style={{ backgroundColor: "var(--lg-accent)" }}
                  className="min-h-11 rounded-full px-6 text-xs font-extrabold text-slate-950 shadow-lg cursor-pointer"
                >
                  {t.importSelected}
                </button>
              </div>
            </div>
          )}

          {/* Step 2C: Bulk Paste Links */}
          {source === "bulk" && (
            <div className="flex flex-col gap-3">
              <textarea
                rows={7}
                dir="ltr"
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={t.bulkPlaceholder}
                className="liquid-input glass-scroll w-full rounded-2xl p-3.5 text-xs leading-relaxed outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold accent-text">
                  {formatDigits(parsedBulk.length, lang)} {t.bulkCountPreview}
                </span>
                <button
                  type="button"
                  onClick={handleImportBulk}
                  style={{ backgroundColor: "var(--lg-accent)" }}
                  className="min-h-11 rounded-full px-6 text-xs font-extrabold text-slate-950 shadow-lg cursor-pointer"
                >
                  {t.importSelected}
                </button>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
