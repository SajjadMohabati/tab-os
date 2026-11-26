import { useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Code2,
  Globe,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Popover } from "radix-ui";
import type { SearchEngineCategory, SearchEngineItem } from "../types";
import { openBookmarkUrl } from "../lib/chromeBridge";
import { fmt, getLocale } from "../lib/i18n";
import {
  BUILTIN_SEARCH_ENGINES,
  buildSearchUrl,
} from "../lib/searchEngines";
import { cn, normalizeUrl, uid } from "../lib/utils";
import { EngineLogo } from "./EngineLogo";

interface OmniSearchBarProps {
  lang: "fa" | "en";
  activeEngineId: string;
  defaultAiId: string;
  customEngines: SearchEngineItem[];
  onSelectEngine: (id: string) => void;
  onSelectDefaultAi: (id: string) => void;
  onAddCustomEngine: (engine: SearchEngineItem) => void;
  onDeleteCustomEngine: (id: string) => void;
  onOpenPalette: () => void;
  onOpenDevTools: () => void;
}

export function OmniSearchBar({
  lang,
  activeEngineId,
  defaultAiId,
  customEngines,
  onSelectEngine,
  onSelectDefaultAi,
  onAddCustomEngine,
  onDeleteCustomEngine,
  onOpenPalette,
  onOpenDevTools,
}: OmniSearchBarProps) {
  const t = getLocale(lang);
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<SearchEngineCategory>("ai");
  const [addingCustom, setAddingCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [customCat, setCustomCat] = useState<SearchEngineCategory>("global");
  const inputRef = useRef<HTMLInputElement>(null);

  const allEngines = useMemo(
    () => [...customEngines, ...BUILTIN_SEARCH_ENGINES],
    [customEngines]
  );

  const activeEngine = useMemo(
    () =>
      allEngines.find((e) => e.id === activeEngineId) ||
      BUILTIN_SEARCH_ENGINES.find((e) => e.id === "eng_google")!,
    [allEngines, activeEngineId]
  );

  const activeAi = useMemo(
    () =>
      allEngines.find((e) => e.id === defaultAiId) ||
      BUILTIN_SEARCH_ENGINES.find((e) => e.id === "ai_chatgpt")!,
    [allEngines, defaultAiId]
  );

  const runSearch = (engine: SearchEngineItem, newTab = false) => {
    const q = query.trim();
    if (!q) return;
    const url = buildSearchUrl(engine.urlTemplate, q);
    if (url) {
      openBookmarkUrl(url, newTab);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(activeEngine, false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      runSearch(activeAi, false);
    }
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim();
    const cleaned = normalizeUrl(customUrl.trim());
    if (!name || !cleaned) return;
    const urlTemplate = cleaned.includes("%s")
      ? cleaned
      : `${cleaned}${cleaned.includes("?") ? "&q=%s" : "?q=%s"}`;

    const created: SearchEngineItem = {
      id: uid("eng"),
      name,
      category: customCat,
      urlTemplate,
      badge: name.slice(0, 2).toUpperCase(),
      color: customCat === "ai" ? "#34d399" : "#38bdf8",
      isCustom: true,
    };
    onAddCustomEngine(created);
    onSelectEngine(created.id);
    if (customCat === "ai") onSelectDefaultAi(created.id);
    setCustomName("");
    setCustomUrl("");
    setAddingCustom(false);
    setPickerOpen(false);
  };

  const tabEngines = allEngines.filter((e) => e.category === pickerTab);
  const quickAiPills = allEngines
    .filter((e) => e.category === "ai")
    .slice(0, 5);

  const isAiActive = activeEngine.category === "ai";

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-3">
      {/* Main Liquid Glass Search & Ask-AI Pill */}
      <form onSubmit={handleSubmit} className="w-full">
        <div className="liquid-glass flex items-center gap-1.5 rounded-full p-1.5 ps-2">
          {/* Active Engine / AI Switcher Popover */}
          <Popover.Root open={pickerOpen} onOpenChange={setPickerOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                title={t.search.switchTooltip}
                className="liquid-pill flex h-10 shrink-0 items-center gap-2 rounded-full px-2.5 text-xs font-bold text-glass-primary cursor-pointer"
              >
                <EngineLogo engine={activeEngine} size="sm" />
                <span className="hidden max-w-[96px] truncate sm:inline">
                  {activeEngine.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-glass-muted" />
              </button>
            </Popover.Trigger>

            <Popover.Portal>
              <Popover.Content
                sideOffset={10}
                align="start"
                dir={lang === "fa" ? "rtl" : "ltr"}
                className="liquid-glass-modal z-50 w-[calc(100vw-24px)] max-w-md rounded-[26px] p-3.5 text-glass-primary shadow-2xl outline-none"
              >
                {/* 3 Separated Category Tabs: AI | Global Search | Iranian Search */}
                <div className="mb-3 grid grid-cols-3 gap-1 rounded-2xl bg-black/20 p-1">
                  {(
                    [
                      { id: "ai", label: t.search.tabAi },
                      { id: "global", label: t.search.tabGlobal },
                      { id: "iranian", label: t.search.tabIranian },
                    ] as const
                  ).map((tb) => (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => {
                        setPickerTab(tb.id);
                        setAddingCustom(false);
                      }}
                      className={cn(
                        "min-h-9 rounded-xl text-[11px] font-bold transition-all cursor-pointer",
                        pickerTab === tb.id && !addingCustom
                          ? "bg-white/22 text-glass-primary shadow-sm"
                          : "text-glass-muted hover:text-glass-primary"
                      )}
                    >
                      {tb.label}
                    </button>
                  ))}
                </div>

                {addingCustom ? (
                  <form
                    onSubmit={handleAddCustom}
                    className="flex flex-col gap-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder={t.search.customNamePlaceholder}
                      className="liquid-input h-10 rounded-xl px-3 text-xs outline-none"
                    />
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={customUrl}
                      onChange={(e) => setCustomUrl(e.target.value)}
                      placeholder={t.search.customUrlPlaceholder}
                      className="liquid-input h-10 rounded-xl px-3 font-mono text-xs outline-none"
                    />
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "ai", label: t.search.catAi },
                          { id: "global", label: t.search.catGlobal },
                          { id: "iranian", label: t.search.catIranian },
                        ] as const
                      ).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCustomCat(c.id)}
                          className={cn(
                            "liquid-pill min-h-9 rounded-xl text-[11px] font-bold cursor-pointer",
                            customCat === c.id && "bg-white/25 ring-1 ring-white"
                          )}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-glass-muted">
                      {t.search.customHint}
                    </p>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setAddingCustom(false)}
                        className="liquid-pill min-h-9 rounded-full px-3.5 text-xs font-bold cursor-pointer"
                      >
                        {t.common.cancel}
                      </button>
                      <button
                        type="submit"
                        style={{ backgroundColor: "var(--lg-accent)" }}
                        className="min-h-9 rounded-full px-4 text-xs font-extrabold text-slate-950 cursor-pointer"
                      >
                        {t.common.save}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="glass-scroll grid max-h-64 grid-cols-2 gap-1.5 overflow-y-auto pe-0.5">
                      {tabEngines.map((eng) => {
                        const isSelected = eng.id === activeEngine.id;
                        return (
                          <div
                            key={eng.id}
                            onClick={() => {
                              onSelectEngine(eng.id);
                              if (eng.category === "ai") {
                                onSelectDefaultAi(eng.id);
                              }
                              setPickerOpen(false);
                              inputRef.current?.focus();
                            }}
                            className={cn(
                              "group flex min-h-10 items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                              isSelected
                                ? "bg-white/22 text-glass-primary ring-1 ring-white/40"
                                : "bg-white/5 text-glass-secondary hover:bg-white/14 hover:text-glass-primary"
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <EngineLogo engine={eng} size="sm" />
                              <span dir="ltr" className="truncate font-semibold">
                                {eng.name}
                              </span>
                            </div>

                            {eng.isCustom ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteCustomEngine(eng.id);
                                }}
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            ) : isSelected ? (
                              <Check className="h-3.5 w-3.5 shrink-0 accent-text" />
                            ) : null}
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setCustomCat(pickerTab);
                        setAddingCustom(true);
                      }}
                      className="liquid-pill mt-3 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-glass-primary cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 accent-text" />
                      <span>{t.search.addCustomBtn}</span>
                    </button>
                  </>
                )}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          {/* Search / AI Prompt Input */}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isAiActive
                ? fmt(t.search.askPlaceholder, { name: activeEngine.name })
                : fmt(t.search.searchPlaceholder, { name: activeEngine.name })
            }
            className="h-10 w-full bg-transparent px-2 text-sm font-medium text-glass-primary placeholder:text-glass-muted outline-none"
          />

          {/* Right Action Controls */}
          {query.trim() ? (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t.search.clearAria}
                className="flex h-8 w-8 items-center justify-center rounded-full text-glass-muted hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              {!isAiActive && (
                <button
                  type="button"
                  onClick={() => runSearch(activeAi, false)}
                  title={fmt(t.search.askTooltip, { name: activeAi.name })}
                  className="liquid-pill inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-glass-primary cursor-pointer"
                >
                  <EngineLogo engine={activeAi} size="sm" className="h-4 w-4" />
                  <span className="hidden sm:inline">{activeAi.name}</span>
                </button>
              )}

              <button
                type="submit"
                style={{ backgroundColor: "var(--lg-accent)" }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold text-slate-950 shadow-md cursor-pointer"
              >
                {isAiActive ? (
                  <Sparkles className="h-3.5 w-3.5" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                <span>
                  {isAiActive ? t.search.askBtn : t.search.searchBtn}
                </span>
              </button>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenPalette}
                dir="ltr"
                title={t.search.paletteTooltip}
                className="liquid-pill hidden h-9 items-center justify-center rounded-full px-2.5 font-mono text-[11px] font-bold text-glass-muted hover:text-glass-primary cursor-pointer sm:inline-flex"
              >
                ⌘K
              </button>
              <button
                type="button"
                onClick={onOpenDevTools}
                title={t.search.devTooltip}
                className="liquid-pill inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-glass-secondary hover:text-glass-primary cursor-pointer"
              >
                <Code2 className="h-3.5 w-3.5 accent-text" />
                <span className="hidden sm:inline">{t.search.devBtn}</span>
              </button>
            </div>
          )}
        </div>
      </form>

      {/* Direct Ask-AI Quick Pills with Real Brand Logos */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <span className="inline-flex items-center gap-1 px-1.5 text-[11px] font-semibold text-glass-muted">
          <Sparkles className="h-3 w-3 accent-text" />
          {t.search.askDirectLabel}
        </span>
        {quickAiPills.map((ai) => {
          const selected = activeEngine.id === ai.id;
          return (
            <button
              key={ai.id}
              type="button"
              onClick={() => {
                if (query.trim()) {
                  runSearch(ai, false);
                } else {
                  onSelectEngine(ai.id);
                  onSelectDefaultAi(ai.id);
                  inputRef.current?.focus();
                }
              }}
              className={cn(
                "liquid-pill inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold transition-all cursor-pointer",
                selected
                  ? "bg-white/22 text-glass-primary ring-1 ring-white/45"
                  : "text-glass-secondary hover:text-glass-primary"
              )}
            >
              <EngineLogo engine={ai} size="sm" className="h-4 w-4" />
              <span dir="ltr">{ai.name}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            setPickerTab("global");
            setPickerOpen(true);
          }}
          className="liquid-pill inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-glass-muted hover:text-glass-primary cursor-pointer"
        >
          <Globe className="h-3 w-3" />
          <span>{t.search.allEngines}</span>
        </button>
      </div>
    </div>
  );
}
