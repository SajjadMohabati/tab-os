import { useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Globe,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Popover } from "radix-ui";
import type { SearchEngineCategory, SearchEngineItem } from "../types";
import { launchAiPrompt, openBookmarkUrl } from "../lib/chromeBridge";
import { fmt, getLocale } from "../lib/i18n";
import {
  BUILTIN_SEARCH_ENGINES,
  buildSearchUrl,
} from "../lib/searchEngines";
import { cn, normalizeUrl, uid } from "../lib/utils";
import { EngineLogo } from "./EngineLogo";

interface OmniSearchBarProps {
  lang: "fa" | "en";
  searchMode: "search" | "ai";
  defaultSearchId: string;
  defaultAiId: string;
  customEngines: SearchEngineItem[];
  onChangeSearchMode: (mode: "search" | "ai") => void;
  onSelectDefaultSearch: (id: string) => void;
  onSelectDefaultAi: (id: string) => void;
  onAddCustomEngine: (engine: SearchEngineItem) => void;
  onDeleteCustomEngine: (id: string) => void;
}

export function OmniSearchBar({
  lang,
  searchMode,
  defaultSearchId,
  defaultAiId,
  customEngines,
  onChangeSearchMode,
  onSelectDefaultSearch,
  onSelectDefaultAi,
  onAddCustomEngine,
  onDeleteCustomEngine,
}: OmniSearchBarProps) {
  const t = getLocale(lang);
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<SearchEngineCategory>(
    searchMode === "ai" ? "ai" : "global"
  );
  const [addingCustom, setAddingCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [customCat, setCustomCat] = useState<SearchEngineCategory>("global");
  const inputRef = useRef<HTMLInputElement>(null);

  const allEngines = useMemo(
    () => [...customEngines, ...BUILTIN_SEARCH_ENGINES],
    [customEngines]
  );

  // Separate persistent defaults for Search Mode and Ask (AI) Mode
  const defaultSearchEngine = useMemo(
    () =>
      allEngines.find(
        (e) => e.id === defaultSearchId && e.category !== "ai"
      ) || BUILTIN_SEARCH_ENGINES.find((e) => e.id === "eng_google")!,
    [allEngines, defaultSearchId]
  );

  const defaultAiEngine = useMemo(
    () =>
      allEngines.find((e) => e.id === defaultAiId && e.category === "ai") ||
      BUILTIN_SEARCH_ENGINES.find((e) => e.id === "ai_chatgpt")!,
    [allEngines, defaultAiId]
  );

  const isAiMode = searchMode === "ai";
  const activeEngine = isAiMode ? defaultAiEngine : defaultSearchEngine;
  const oppositeEngine = isAiMode ? defaultSearchEngine : defaultAiEngine;

  const runEngine = (engine: SearchEngineItem, newTab = false) => {
    const q = query.trim();
    if (!q) return;
    const url = buildSearchUrl(engine.urlTemplate, q);
    if (!url) return;
    if (engine.category === "ai") {
      launchAiPrompt(engine.id, url, q, newTab);
    } else {
      openBookmarkUrl(url, newTab);
    }
  };

  // Enter -> current mode's default engine
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runEngine(activeEngine, false);
  };

  // Shift+Enter -> always triggers the OPPOSITE mode's default engine!
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      runEngine(oppositeEngine, false);
    }
  };

  const handleSelectFromPicker = (eng: SearchEngineItem) => {
    if (eng.category === "ai") {
      onSelectDefaultAi(eng.id);
      onChangeSearchMode("ai");
    } else {
      onSelectDefaultSearch(eng.id);
      onChangeSearchMode("search");
    }
    setPickerOpen(false);
    inputRef.current?.focus();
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
    if (customCat === "ai") {
      onSelectDefaultAi(created.id);
      onChangeSearchMode("ai");
    } else {
      onSelectDefaultSearch(created.id);
      onChangeSearchMode("search");
    }
    setCustomName("");
    setCustomUrl("");
    setAddingCustom(false);
    setPickerOpen(false);
  };

  const tabEngines = allEngines.filter((e) => e.category === pickerTab);
  const quickAiPills = allEngines
    .filter((e) => e.category === "ai")
    .slice(0, 5);

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-2.5">
      {/* Compact Segmented Mode Switcher: Search Mode | Ask AI Mode */}
      <div className="liquid-glass inline-flex select-none items-center gap-1 rounded-full p-1">
        <button
          type="button"
          onClick={() => {
            onChangeSearchMode("search");
            inputRef.current?.focus();
          }}
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold transition-all duration-150 cursor-pointer",
            !isAiMode
              ? "bg-white/22 text-glass-primary shadow-sm ring-1 ring-white/30"
              : "text-glass-muted hover:text-glass-primary"
          )}
        >
          <Search className="h-3 w-3 accent-text" />
          <span>{t.search.modeSearch}</span>
          <span className="hidden opacity-65 sm:inline">
            · {defaultSearchEngine.name}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onChangeSearchMode("ai");
            inputRef.current?.focus();
          }}
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold transition-all duration-150 cursor-pointer",
            isAiMode
              ? "bg-white/22 text-glass-primary shadow-sm ring-1 ring-white/30"
              : "text-glass-muted hover:text-glass-primary"
          )}
        >
          <Sparkles className="h-3 w-3 accent-text" />
          <span>{t.search.modeAsk}</span>
          <span className="hidden opacity-65 sm:inline">
            · {defaultAiEngine.name}
          </span>
        </button>
      </div>

      {/* Main Liquid Glass Search & Ask-AI Pill */}
      <form onSubmit={handleSubmit} className="w-full">
        <div className="liquid-glass flex items-center gap-1.5 rounded-full p-1.5 ps-2 transition-all duration-200 focus-within:ring-2 focus-within:ring-white/30 focus-within:shadow-[0_0_38px_-10px_color-mix(in_srgb,var(--lg-accent)_45%,transparent)]">
          {/* Active Engine / AI Switcher Popover */}
          <Popover.Root
            open={pickerOpen}
            onOpenChange={(open) => {
              if (open) {
                setPickerTab(isAiMode ? "ai" : "global");
                setAddingCustom(false);
              }
              setPickerOpen(open);
            }}
          >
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
                        "min-h-9 rounded-xl text-[11px] font-bold outline-none transition-all focus-visible:ring-1 focus-visible:ring-white/40 cursor-pointer",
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
                        const isModeDefault =
                          eng.id === defaultSearchEngine.id ||
                          eng.id === defaultAiEngine.id;
                        return (
                          <div
                            key={eng.id}
                            onClick={() => handleSelectFromPicker(eng)}
                            className={cn(
                              "group flex min-h-11 items-center justify-between gap-2 rounded-2xl px-2.5 py-2 transition-all cursor-pointer",
                              isModeDefault
                                ? "bg-white/20 ring-1 ring-white/40"
                                : "bg-white/6 hover:bg-white/14"
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <EngineLogo engine={eng} size="sm" />
                              <span
                                dir="ltr"
                                className="truncate text-xs font-bold text-glass-primary"
                              >
                                {eng.name}
                              </span>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              {isModeDefault && (
                                <Check className="h-3.5 w-3.5 accent-text" />
                              )}
                              {eng.isCustom && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteCustomEngine(eng.id);
                                  }}
                                  className="flex h-6 w-6 items-center justify-center rounded-full text-rose-400 opacity-0 hover:bg-rose-500/20 group-hover:opacity-100 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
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
                      className="liquid-pill mt-3 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-2xl text-xs font-bold text-glass-primary cursor-pointer"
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
              isAiMode
                ? fmt(t.search.askPlaceholder, {
                    name: activeEngine.name,
                    other: oppositeEngine.name,
                  })
                : fmt(t.search.searchPlaceholder, {
                    name: activeEngine.name,
                    other: oppositeEngine.name,
                  })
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

              {/* Opposite-mode one-click button (mirrors Shift+Enter!) */}
              <button
                type="button"
                onClick={() => runEngine(oppositeEngine, false)}
                title={
                  isAiMode
                    ? fmt(t.search.searchTooltip, { name: oppositeEngine.name })
                    : fmt(t.search.askTooltip, { name: oppositeEngine.name })
                }
                className="liquid-pill inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-glass-primary cursor-pointer"
              >
                <EngineLogo
                  engine={oppositeEngine}
                  size="sm"
                  className="h-4 w-4"
                />
                <span className="hidden sm:inline">{oppositeEngine.name}</span>
              </button>

              <button
                type="submit"
                style={{ backgroundColor: "var(--lg-accent)" }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold text-slate-950 shadow-md cursor-pointer"
              >
                {isAiMode ? (
                  <Sparkles className="h-3.5 w-3.5" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                <span>
                  {isAiMode ? t.search.askBtn : t.search.searchBtn}
                </span>
              </button>
            </div>
          ) : (
            <button
              type="submit"
              aria-label={isAiMode ? t.search.askBtn : t.search.searchBtn}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-glass-muted transition-colors hover:bg-white/12 hover:text-glass-primary cursor-pointer"
            >
              {isAiMode ? (
                <Sparkles className="h-4 w-4 accent-text" />
              ) : (
                <Search className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </form>

      {/* Direct Ask-AI Quick Pills with Real Brand Logos */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {quickAiPills.map((ai) => {
          const selected = isAiMode && defaultAiEngine.id === ai.id;
          return (
            <button
              key={ai.id}
              type="button"
              onClick={() => {
                if (query.trim()) {
                  runEngine(ai, false);
                } else {
                  onSelectDefaultAi(ai.id);
                  onChangeSearchMode("ai");
                  inputRef.current?.focus();
                }
              }}
              className={cn(
                "liquid-pill inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold transition-all cursor-pointer",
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
