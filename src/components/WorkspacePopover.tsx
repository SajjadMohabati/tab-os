import { useState } from "react";
import {
  BookmarkCheck,
  Check,
  ChevronDown,
  FolderClosed,
  Globe,
  Layers,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Popover } from "radix-ui";
import type {
  WorkspaceColor,
  WorkspaceProfile,
  WorkspaceTabInfo,
} from "../types";
import { fmt, getLocale } from "../lib/i18n";
import { cn } from "../lib/utils";
import {
  getWorkspaceColorHex,
  WORKSPACE_COLORS,
} from "../lib/workspaceBridge";

interface WorkspacePopoverProps {
  lang: "fa" | "en";
  osMode: "single" | "workspace";
  workspaces: WorkspaceProfile[];
  activeWorkspace: WorkspaceProfile | null;
  groupTabs: WorkspaceTabInfo[];
  isGroupCollapsed: boolean;
  onSwitchToSingle: () => void;
  onActivateWorkspace: (ws: WorkspaceProfile) => void;
  onCreateWorkspace: (name: string, color: WorkspaceColor) => void;
  onDeleteWorkspace: (id: string) => void;
  onFocusTab: (tabId: number) => void;
  onCloseTab: (tabId: number) => void;
  onToggleCollapseGroup: () => void;
  onSaveTabs: () => void;
  onCloseGroup: () => void;
  onRefreshTabs: () => void;
}

export function WorkspacePopover({
  lang,
  osMode,
  workspaces,
  activeWorkspace,
  groupTabs,
  isGroupCollapsed,
  onSwitchToSingle,
  onActivateWorkspace,
  onCreateWorkspace,
  onDeleteWorkspace,
  onFocusTab,
  onCloseTab,
  onToggleCollapseGroup,
  onSaveTabs,
  onCloseGroup,
  onRefreshTabs,
}: WorkspacePopoverProps) {
  const w = getLocale(lang).workspace;
  const common = getLocale(lang).common;
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [colorInput, setColorInput] = useState<WorkspaceColor>("blue");

  const isWsMode = osMode === "workspace" && Boolean(activeWorkspace);
  const activeHex = activeWorkspace
    ? getWorkspaceColorHex(activeWorkspace.color)
    : "#38bdf8";

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned) return;
    onCreateWorkspace(cleaned, colorInput);
    setNameInput("");
    setCreating(false);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setCreating(false);
          onRefreshTabs();
        }
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold transition-all duration-150 active:scale-95 outline-none cursor-pointer",
            isWsMode
              ? "bg-white/14 text-glass-primary ring-1 ring-white/25 hover:bg-white/20"
              : "text-glass-secondary hover:bg-black/6 hover:text-glass-primary dark:hover:bg-white/10"
          )}
        >
          {isWsMode && activeWorkspace ? (
            <>
              <span
                style={{
                  backgroundColor: activeHex,
                  boxShadow: `0 0 8px ${activeHex}`,
                }}
                className="h-2 w-2 rounded-full"
              />
              <span className="max-w-[90px] truncate">
                {activeWorkspace.name}
              </span>
              {groupTabs.length > 0 && (
                <span className="rounded-full bg-white/14 px-1.5 py-0.5 font-mono text-[10px] leading-none text-glass-secondary">
                  {groupTabs.length}
                </span>
              )}
            </>
          ) : (
            <>
              <Layers className="h-3.5 w-3.5 text-glass-muted" />
              <span className="hidden sm:inline">{w.singleMode}</span>
            </>
          )}
          <ChevronDown className="h-3 w-3 text-glass-muted" />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          collisionPadding={16}
          align="start"
          onOpenAutoFocus={(e) => e.preventDefault()}
          dir={lang === "fa" ? "rtl" : "ltr"}
          className="z-50 w-[calc(100vw-24px)] max-w-[340px] rounded-[22px] border border-black/10 bg-white/96 p-3 text-glass-primary shadow-[0_24px_64px_-12px_rgba(0,0,0,0.45)] backdrop-blur-3xl outline-none dark:border-white/12 dark:bg-[#0b0f1a]/96 dark:shadow-[0_28px_72px_-12px_rgba(0,0,0,0.88)]"
        >
          {/* OS Mode Segmented Switcher: Single Tab | Workspace */}
          <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-black/8 p-0.5 dark:bg-white/6">
            <button
              type="button"
              onClick={() => {
                onSwitchToSingle();
                setCreating(false);
              }}
              className={cn(
                "h-8 rounded-[10px] text-[11px] font-bold transition-all cursor-pointer",
                !isWsMode
                  ? "bg-white text-slate-950 shadow-xs dark:bg-white/18 dark:text-white"
                  : "text-glass-muted hover:text-glass-primary"
              )}
            >
              {w.singleMode}
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeWorkspace) {
                  onActivateWorkspace(activeWorkspace);
                } else if (workspaces.length > 0) {
                  onActivateWorkspace(workspaces[0]);
                } else {
                  setCreating(true);
                }
              }}
              className={cn(
                "h-8 rounded-[10px] text-[11px] font-bold transition-all cursor-pointer",
                isWsMode
                  ? "bg-white text-slate-950 shadow-xs dark:bg-white/18 dark:text-white"
                  : "text-glass-muted hover:text-glass-primary"
              )}
            >
              {w.workspaceMode}
            </button>
          </div>

          <p className="mb-3 px-1 text-[11px] leading-relaxed text-glass-muted">
            {isWsMode ? w.workspaceDesc : w.singleDesc}
          </p>

          {/* Active Workspace Live Tab Manager */}
          {isWsMode && activeWorkspace && !creating && (
            <div className="mb-3 rounded-2xl border border-black/8 bg-black/[0.03] p-2.5 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    style={{ backgroundColor: activeHex }}
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                  />
                  <span className="truncate text-xs font-extrabold text-glass-primary">
                    {activeWorkspace.name}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={onSaveTabs}
                    title={w.saveTabs}
                    className="flex h-7 items-center gap-1 rounded-lg px-2 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/15 cursor-pointer"
                  >
                    <BookmarkCheck className="h-3.5 w-3.5" />
                    <span>{w.saveTabs}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleCollapseGroup}
                    title={isGroupCollapsed ? w.expandGroup : w.collapseGroup}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-glass-secondary hover:bg-white/10 hover:text-glass-primary cursor-pointer"
                  >
                    <FolderClosed className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onCloseGroup}
                    title={w.closeGroup}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mb-1.5 px-0.5 text-[10px] font-bold uppercase tracking-wider text-glass-muted">
                {w.openTabs} ({groupTabs.length})
              </div>

              {groupTabs.length <= 1 ? (
                <p className="rounded-xl bg-black/5 px-2.5 py-2 text-[11px] text-glass-muted dark:bg-white/5">
                  {w.noExtraTabs}
                </p>
              ) : (
                <div className="glass-scroll flex max-h-40 flex-col gap-1 overflow-y-auto">
                  {groupTabs.map((tab) => (
                    <div
                      key={tab.id}
                      onClick={() => onFocusTab(tab.id)}
                      className={cn(
                        "group flex min-h-8 items-center justify-between gap-2 rounded-xl px-2 py-1 text-xs transition-colors cursor-pointer",
                        tab.active
                          ? "bg-white/14 font-bold text-glass-primary"
                          : "text-glass-secondary hover:bg-white/8 hover:text-glass-primary"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {tab.favIconUrl ? (
                          <img
                            src={tab.favIconUrl}
                            alt=""
                            className="h-3.5 w-3.5 shrink-0 object-contain"
                          />
                        ) : (
                          <Globe className="h-3.5 w-3.5 shrink-0 text-glass-muted" />
                        )}
                        <span className="truncate text-[11px]">
                          {tab.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCloseTab(tab.id);
                        }}
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-glass-muted opacity-0 hover:bg-rose-500/20 hover:text-rose-400 group-hover:opacity-100 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Create New Workspace Form */}
          {creating ? (
            <form onSubmit={handleCreate} className="flex flex-col gap-2.5">
              <input
                type="text"
                required
                autoFocus
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={w.namePlaceholder}
                className="liquid-input h-9 rounded-xl px-3 text-xs outline-none"
              />

              <div>
                <div className="mb-1.5 px-0.5 text-[10px] font-bold uppercase tracking-wider text-glass-muted">
                  {w.colorLabel}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {WORKSPACE_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setColorInput(c.id)}
                      style={{ backgroundColor: c.hex }}
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full transition-transform hover:scale-110 cursor-pointer",
                        colorInput === c.id &&
                          "ring-2 ring-white ring-offset-2 ring-offset-[#0b0f1a]"
                      )}
                    >
                      {colorInput === c.id && (
                        <Check className="h-3 w-3 text-slate-950 stroke-[3]" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="h-8 rounded-full px-3 text-xs font-semibold text-glass-muted hover:bg-white/10 cursor-pointer"
                >
                  {common.cancel}
                </button>
                <button
                  type="submit"
                  style={{
                    backgroundColor: getWorkspaceColorHex(colorInput),
                  }}
                  className="h-8 rounded-full px-4 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  {w.createAndStart}
                </button>
              </div>
            </form>
          ) : (
            <div>
              <div className="mb-1.5 flex items-center justify-between px-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-glass-muted">
                  {w.savedWorkspaces}
                </span>
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold accent-text hover:bg-white/10 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>{w.newWorkspace}</span>
                </button>
              </div>

              {workspaces.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/18 text-xs font-semibold text-glass-secondary transition-colors hover:bg-white/8 hover:text-glass-primary cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 accent-text" />
                  <span>{w.newWorkspace}</span>
                </button>
              ) : (
                <div className="flex flex-col gap-1">
                  {workspaces.map((ws) => {
                    const hex = getWorkspaceColorHex(ws.color);
                    const selected = isWsMode && activeWorkspace?.id === ws.id;
                    return (
                      <div
                        key={ws.id}
                        onClick={() => {
                          onActivateWorkspace(ws);
                        }}
                        className={cn(
                          "group flex min-h-9 items-center justify-between gap-2 rounded-xl px-2.5 text-xs font-semibold transition-colors cursor-pointer",
                          selected
                            ? "bg-white/14 text-glass-primary"
                            : "text-glass-secondary hover:bg-white/8 hover:text-glass-primary"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            style={{ backgroundColor: hex }}
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                          />
                          <span className="truncate">{ws.name}</span>
                          {ws.savedTabs && ws.savedTabs.length > 0 && (
                            <span className="shrink-0 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-glass-muted">
                              {fmt(w.savedTabsCount, {
                                count: ws.savedTabs.length,
                              })}
                            </span>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {selected && <Check className="h-3.5 w-3.5 accent-text" />}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteWorkspace(ws.id);
                            }}
                            title={w.deleteWorkspace}
                            className="flex h-6 w-6 items-center justify-center rounded-full text-rose-400 opacity-0 hover:bg-rose-500/20 group-hover:opacity-100 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
