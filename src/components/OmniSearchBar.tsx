import { useEffect, useMemo, useRef, useState } from "react";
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
import { motion } from "motion/react";
import { Popover } from "radix-ui";
import type {
  BrowserHistoryItem,
  SearchEngineCategory,
  SearchEngineItem,
} from "../types";
import {
  deleteHistoryUrl,
  fetchHistorySuggestions,
  fetchLiveSearchSuggestions,
  launchAiPrompt,
  openBookmarkUrl,
} from "../lib/chromeBridge";
import { fmt, getLocale } from "../lib/i18n";
import {
  BUILTIN_SEARCH_ENGINES,
  buildSearchUrl,
} from "../lib/searchEngines";
import { cn, extractDomain, normalizeUrl, uid } from "../lib/utils";
import { getChromeNativeFaviconUrl } from "./BookmarkIcon";
import { EngineLogo } from "./EngineLogo";

interface OmniSearchBarProps {
  lang: "fa" | "en";
  /**
   * "combined"    -> Search Mode + Ask AI Mode with Shift+Enter opposite-mode trigger
   * "ai-only"     -> Ultra-minimal standalone AI prompt box
   * "search-only" -> Ultra-minimal standalone Web Search box
   */
  variant?: "combined" | "ai-only" | "search-only";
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

/** Chrome Omnibox style suggestion text: bolds the autocomplete tail when prefix matches */
function SuggestionText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  if (lowerText.startsWith(lowerQ) && text.length > q.length) {
    return (
      <>
        <span className="font-normal">{text.slice(0, q.length)}</span>
        <strong className="font-bold text-glass-primary">
          {text.slice(q.length)}
        </strong>
      </>
    );
  }
  const at = lowerText.indexOf(lowerQ);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <strong className="font-bold text-glass-primary">
        {text.slice(at, at + q.length)}
      </strong>
      {text.slice(at + q.length)}
    </>
  );
}

type UnifiedSuggestion =
  | { kind: "google"; id: string; text: string }
  | { kind: "history"; id: string; item: BrowserHistoryItem };

export function OmniSearchBar({
  lang,
  variant = "combined",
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
  const [searchRegionTab, setSearchRegionTab] = useState<"global" | "iranian">(
    "global"
  );
  const [addingCustom, setAddingCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [historyItems, setHistoryItems] = useState<BrowserHistoryItem[]>([]);
  const [googleSuggestions, setGoogleSuggestions] = useState<string[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [openUpward, setOpenUpward] = useState(false);
  const [maxMenuHeight, setMaxMenuHeight] = useState(248);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);

  const allEngines = useMemo(
    () => [...customEngines, ...BUILTIN_SEARCH_ENGINES],
    [customEngines]
  );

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
      BUILTIN_SEARCH_ENGINES.find((e) => e.id === "ai_gemini")!,
    [allEngines, defaultAiId]
  );

  const isAiMode =
    variant === "ai-only"
      ? true
      : variant === "search-only"
        ? false
        : searchMode === "ai";

  const activeEngine = isAiMode ? defaultAiEngine : defaultSearchEngine;
  const oppositeEngine = isAiMode ? defaultSearchEngine : defaultAiEngine;

  // Live Google autocomplete + compact local history (only for Web Search mode)
  const canSuggest = !isAiMode;
  const trimmedQuery = query.trim();

  const unifiedRows = useMemo<UnifiedSuggestion[]>(() => {
    const rows: UnifiedSuggestion[] = [];
    if (trimmedQuery) {
      const seen = new Set<string>();
      // Up to 4 real Google autocomplete suggestions first (just like Chrome Omnibox)
      for (const s of googleSuggestions) {
        const clean = s.trim();
        const key = clean.toLowerCase();
        if (!clean || seen.has(key)) continue;
        seen.add(key);
        rows.push({ kind: "google", id: `g_${key}`, text: clean });
        if (rows.length >= 4) break;
      }
      // Up to 2 compact matching history entries underneath
      let histCount = 0;
      for (const item of historyItems) {
        if (histCount >= 2) break;
        rows.push({ kind: "history", id: `h_${item.id}_${item.url}`, item });
        histCount++;
      }
    } else {
      // Empty focus: up to 4 clean recent history rows
      for (const item of historyItems.slice(0, 4)) {
        rows.push({ kind: "history", id: `h_${item.id}_${item.url}`, item });
      }
    }
    return rows;
  }, [trimmedQuery, googleSuggestions, historyItems]);

  const totalRows = unifiedRows.length;

  const runEngine = (
    engine: SearchEngineItem,
    newTab = false,
    overrideQuery?: string
  ) => {
    const q = (overrideQuery ?? trimmedQuery).trim();
    if (!q) return;
    const url = buildSearchUrl(engine.urlTemplate, q);
    if (!url) return;
    if (engine.category === "ai") {
      launchAiPrompt(engine.id, url, q, newTab);
    } else {
      openBookmarkUrl(url, newTab);
    }
  };

  const runHistoryItem = (item: BrowserHistoryItem, newTab = false) => {
    openBookmarkUrl(item.url, newTab);
    setSuggestOpen(false);
    setActiveIdx(-1);
  };

  const closeSuggestions = () => {
    setSuggestOpen(false);
    setActiveIdx(-1);
  };

  // Debounced live Google Autocomplete + Chrome History lookup
  useEffect(() => {
    if (!canSuggest) {
      setHistoryItems([]);
      setGoogleSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetchHistorySuggestions(trimmedQuery, trimmedQuery ? 3 : 4).then(
        (items) => {
          if (!cancelled) setHistoryItems(items);
        }
      );
      if (trimmedQuery) {
        fetchLiveSearchSuggestions(trimmedQuery, lang).then((list) => {
          if (!cancelled) setGoogleSuggestions(list);
        });
      } else {
        setGoogleSuggestions([]);
      }
    }, 100);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmedQuery, canSuggest, lang]);

  // Measure available vertical space so dropdown opens DOWNWARD & NEVER collides with Bottom Dock!
  const measureDropdownBounds = () => {
    const rect = pillRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dockReserve = 86;
    const topBarReserve = 56;
    const spaceBelow = Math.floor(window.innerHeight - rect.bottom - dockReserve);
    const spaceAbove = Math.floor(rect.top - topBarReserve);

    // Prefer opening downward unless very little space remains below (< 120px)
    const shouldFlipUp = spaceBelow < 120 && spaceAbove > spaceBelow;
    setOpenUpward(shouldFlipUp);
    const available = shouldFlipUp ? spaceAbove : spaceBelow;
    setMaxMenuHeight(Math.max(112, Math.min(252, available)));
  };

  // Close on outside click & keep maxHeight adapted on window resize
  useEffect(() => {
    if (!suggestOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) closeSuggestions();
    };
    const onResize = () => measureDropdownBounds();
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("resize", onResize);
    };
  }, [suggestOpen]);

  const openSuggestions = () => {
    if (!canSuggest) return;
    measureDropdownBounds();
    setSuggestOpen(true);
  };

  const suggestionsVisible =
    suggestOpen && canSuggest && !pickerOpen && unifiedRows.length > 0;

  // Enter -> current mode's default engine (or the highlighted history row)
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runEngine(activeEngine, false);
    closeSuggestions();
  };

  const runOpposite = () => {
    runEngine(oppositeEngine, false);
    closeSuggestions();
  };

  // Shift+Enter -> in combined mode, triggers the OPPOSITE mode's default engine
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (variant === "combined" && e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      runOpposite();
      return;
    }

    if (!canSuggest) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!suggestionsVisible) openSuggestions();
      setActiveIdx((i) => (i >= totalRows - 1 ? 0 : i + 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!suggestionsVisible) openSuggestions();
      setActiveIdx((i) => (i <= 0 ? totalRows - 1 : i - 1));
      return;
    }
    if (e.key === "Escape" && suggestOpen) {
      e.preventDefault();
      closeSuggestions();
      return;
    }
    if (e.key === "Enter" && suggestionsVisible && activeIdx >= 0) {
      e.preventDefault();
      const row = unifiedRows[activeIdx];
      if (!row) return;
      if (row.kind === "google") {
        runEngine(activeEngine, e.metaKey || e.ctrlKey, row.text);
        closeSuggestions();
      } else {
        runHistoryItem(row.item, e.metaKey || e.ctrlKey);
      }
    }
  };

  const handleSelectEngine = (eng: SearchEngineItem) => {
    if (eng.category === "ai") {
      onSelectDefaultAi(eng.id);
      if (variant === "combined") onChangeSearchMode("ai");
    } else {
      onSelectDefaultSearch(eng.id);
      if (variant === "combined") onChangeSearchMode("search");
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

    const category: SearchEngineCategory = isAiMode ? "ai" : searchRegionTab;
    const created: SearchEngineItem = {
      id: uid("eng"),
      name,
      category,
      urlTemplate,
      badge: name.slice(0, 2).toUpperCase(),
      color: category === "ai" ? "#34d399" : "#38bdf8",
      isCustom: true,
    };
    onAddCustomEngine(created);
    if (category === "ai") {
      onSelectDefaultAi(created.id);
    } else {
      onSelectDefaultSearch(created.id);
    }
    setCustomName("");
    setCustomUrl("");
    setAddingCustom(false);
    setPickerOpen(false);
  };

  // Completely separated engine lists: AI picker NEVER shows Search Engines, and vice versa!
  const visibleEngines = useMemo(() => {
    if (isAiMode) {
      return allEngines.filter((e) => e.category === "ai");
    }
    return allEngines.filter((e) => e.category === searchRegionTab);
  }, [allEngines, isAiMode, searchRegionTab]);

  const placeholderText =
    variant === "ai-only"
      ? fmt(t.search.minimalAiPlaceholder, { name: activeEngine.name })
      : variant === "search-only"
        ? fmt(t.search.minimalSearchPlaceholder, { name: activeEngine.name })
        : isAiMode
          ? fmt(t.search.askPlaceholder, {
              name: activeEngine.name,
              other: oppositeEngine.name,
            })
          : fmt(t.search.searchPlaceholder, {
              name: activeEngine.name,
              other: oppositeEngine.name,
            });

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-2.5">
      {/* Compact Segmented Mode Switcher — ONLY in Combined Widget */}
      {variant === "combined" && (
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
              closeSuggestions();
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
      )}

      <div ref={wrapRef} className="relative w-full">
        {/* Main Liquid Glass Pill */}
        <form onSubmit={handleSubmit} className="w-full">
          <div
            ref={pillRef}
            className="liquid-glass flex items-center gap-1.5 rounded-full p-1.5 ps-2 transition-all duration-200 focus-within:ring-2 focus-within:ring-white/30 focus-within:shadow-[0_0_38px_-10px_color-mix(in_srgb,var(--lg-accent)_45%,transparent)]"
          >
            {/* Separated Sleek macOS / Raycast Engine Picker Popover */}
            <Popover.Root
              open={pickerOpen}
              onOpenChange={(open) => {
                if (open) {
                  setAddingCustom(false);
                  closeSuggestions();
                  if (!isAiMode && defaultSearchEngine.category === "iranian") {
                    setSearchRegionTab("iranian");
                  } else if (!isAiMode) {
                    setSearchRegionTab("global");
                  }
                }
                setPickerOpen(open);
              }}
            >
              <Popover.Trigger asChild>
                <button
                  type="button"
                  title={t.search.switchTooltip}
                  className="liquid-pill flex h-10 shrink-0 items-center gap-2 rounded-full px-2.5 text-xs font-bold text-glass-primary outline-none cursor-pointer"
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
                  side="top"
                  sideOffset={10}
                  collisionPadding={16}
                  align="start"
                  onOpenAutoFocus={(e) => e.preventDefault()}
                  dir={lang === "fa" ? "rtl" : "ltr"}
                  className="z-50 w-[calc(100vw-28px)] max-w-[348px] rounded-[22px] border border-black/10 bg-white/96 p-3 text-glass-primary shadow-[0_24px_64px_-12px_rgba(0,0,0,0.45)] backdrop-blur-3xl outline-none dark:border-white/12 dark:bg-[#0b0f1a]/96 dark:shadow-[0_28px_72px_-12px_rgba(0,0,0,0.88)]"
                >
                  {/* Clean Header: Separate AI Title OR Global/Iranian Toggle + subtle + button */}
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    {isAiMode ? (
                      <div className="flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-glass-muted">
                        <Sparkles className="h-3.5 w-3.5 accent-text" />
                        <span>{t.search.pickAiTitle}</span>
                      </div>
                    ) : (
                      <div className="inline-flex rounded-xl bg-black/8 p-0.5 dark:bg-white/6">
                        {(
                          [
                            { id: "global", label: t.search.catGlobal },
                            { id: "iranian", label: t.search.catIranian },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setSearchRegionTab(tab.id);
                              setAddingCustom(false);
                            }}
                            className={cn(
                              "h-7 rounded-[10px] px-3 text-[11px] font-bold outline-none transition-all cursor-pointer",
                              searchRegionTab === tab.id && !addingCustom
                                ? "bg-white text-slate-950 shadow-xs dark:bg-white/18 dark:text-white"
                                : "text-glass-muted hover:text-glass-primary"
                            )}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setAddingCustom((v) => !v)}
                      title={t.search.addCustomBtn}
                      className={cn(
                        "flex h-7 w-7 items-center justify-center rounded-full outline-none transition-colors cursor-pointer",
                        addingCustom
                          ? "bg-white/18 text-glass-primary"
                          : "text-glass-muted hover:bg-black/8 hover:text-glass-primary dark:hover:bg-white/10"
                      )}
                    >
                      {addingCustom ? (
                        <X className="h-3.5 w-3.5" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  {addingCustom ? (
                    <form
                      onSubmit={handleAddCustom}
                      className="flex flex-col gap-2 pt-0.5"
                    >
                      <input
                        type="text"
                        required
                        autoFocus
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder={t.search.customNamePlaceholder}
                        className="liquid-input h-9 rounded-xl px-3 text-xs outline-none"
                      />
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={customUrl}
                        onChange={(e) => setCustomUrl(e.target.value)}
                        placeholder={t.search.customUrlPlaceholder}
                        className="liquid-input h-9 rounded-xl px-3 font-mono text-xs outline-none"
                      />
                      <p className="px-0.5 text-[10px] text-glass-muted">
                        {t.search.customHint}
                      </p>
                      <div className="flex justify-end gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setAddingCustom(false)}
                          className="h-8 rounded-full px-3 text-xs font-semibold text-glass-muted hover:bg-white/10 cursor-pointer"
                        >
                          {t.common.cancel}
                        </button>
                        <button
                          type="submit"
                          style={{ backgroundColor: "var(--lg-accent)" }}
                          className="h-8 rounded-full px-4 text-xs font-bold text-slate-950 cursor-pointer"
                        >
                          {t.common.save}
                        </button>
                      </div>
                    </form>
                  ) : (
                    /* Crisp 3-Column Icon-Tile Grid (Zero Scroll, Zero Bloat) */
                    <div className="grid grid-cols-3 gap-1.5">
                      {visibleEngines.map((eng) => {
                        const isSelected = eng.id === activeEngine.id;
                        return (
                          <div
                            key={eng.id}
                            onClick={() => handleSelectEngine(eng)}
                            className={cn(
                              "group relative flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-2.5 text-center transition-all duration-150 active:scale-95 cursor-pointer",
                              isSelected
                                ? "bg-black/8 ring-1 ring-black/15 dark:bg-white/14 dark:ring-white/30"
                                : "bg-black/[0.03] hover:bg-black/7 dark:bg-white/[0.04] dark:hover:bg-white/10"
                            )}
                          >
                            {isSelected && (
                              <span
                                style={{ backgroundColor: "var(--lg-accent)" }}
                                className="absolute end-2 top-2 flex h-3.5 w-3.5 items-center justify-center rounded-full text-slate-950"
                              >
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </span>
                            )}
                            {eng.isCustom && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteCustomEngine(eng.id);
                                }}
                                className="absolute start-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full text-rose-400 opacity-0 hover:bg-rose-500/20 group-hover:opacity-100 cursor-pointer"
                              >
                                <Trash2 className="h-2.5 w-2.5" />
                              </button>
                            )}
                            <EngineLogo engine={eng} size="md" />
                            <span
                              dir="ltr"
                              className="w-full truncate text-[11px] font-semibold text-glass-primary"
                            >
                              {eng.name}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>

            {/* Prompt / Search Input */}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIdx(-1);
                openSuggestions();
              }}
              onFocus={openSuggestions}
              onClick={openSuggestions}
              onKeyDown={handleKeyDown}
              placeholder={placeholderText}
              className="h-10 w-full bg-transparent px-2 text-sm font-medium text-glass-primary placeholder:text-glass-muted outline-none"
            />

            {/* Right Action Controls */}
            {query.trim() ? (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    closeSuggestions();
                    inputRef.current?.focus();
                  }}
                  aria-label={t.search.clearAria}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-glass-muted hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>

                {variant === "combined" && (
                  <button
                    type="button"
                    onClick={runOpposite}
                    title={
                      isAiMode
                        ? fmt(t.search.searchTooltip, {
                            name: oppositeEngine.name,
                          })
                        : fmt(t.search.askTooltip, { name: oppositeEngine.name })
                    }
                    className="liquid-pill inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-glass-primary cursor-pointer"
                  >
                    <EngineLogo
                      engine={oppositeEngine}
                      size="sm"
                      className="h-4 w-4"
                    />
                    <span className="hidden sm:inline">
                      {oppositeEngine.name}
                    </span>
                  </button>
                )}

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

        {/* ===== Ultra-Clean Chrome Omnibox Suggestion Dropdown (Live Google + History) ===== */}
        {suggestionsVisible && (
          <motion.div
            initial={{ opacity: 0, y: openUpward ? 4 : -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            dir={lang === "fa" ? "rtl" : "ltr"}
            style={{
              transformOrigin: openUpward ? "bottom center" : "top center",
            }}
            className={cn(
              "absolute inset-x-0 z-50 overflow-hidden rounded-[20px] border border-black/10 bg-white/96 p-1.5 shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)] backdrop-blur-2xl dark:border-white/14 dark:bg-[#121726]/96",
              openUpward ? "bottom-[calc(100%+8px)]" : "top-[calc(100%+8px)]"
            )}
            role="listbox"
            aria-label={t.search.suggestionsTitle}
          >
            <div
              style={{ maxHeight: maxMenuHeight }}
              className="glass-scroll flex flex-col gap-0.5 overflow-y-auto"
            >
              {unifiedRows.map((row, idx) => {
                const isActive = activeIdx === idx;
                if (row.kind === "google") {
                  return (
                    <div
                      key={row.id}
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={(e) => {
                        runEngine(
                          activeEngine,
                          e.metaKey || e.ctrlKey,
                          row.text
                        );
                        closeSuggestions();
                      }}
                      className={cn(
                        "flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-start text-[13px] transition-colors duration-100 cursor-pointer",
                        isActive
                          ? "bg-black/8 text-glass-primary dark:bg-white/12"
                          : "text-glass-secondary hover:bg-black/6 dark:hover:bg-white/8"
                      )}
                    >
                      <Search className="h-3.5 w-3.5 shrink-0 text-glass-muted" />
                      <span dir="auto" className="min-w-0 flex-1 truncate">
                        <SuggestionText text={row.text} query={trimmedQuery} />
                      </span>
                    </div>
                  );
                }

                const { item } = row;
                const favicon = getChromeNativeFaviconUrl(item.url);
                const domain = extractDomain(item.url);

                return (
                  <div
                    key={row.id}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={(e) =>
                      runHistoryItem(item, e.metaKey || e.ctrlKey)
                    }
                    className={cn(
                      "group/sug flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-start text-[13px] transition-colors duration-100 cursor-pointer",
                      isActive
                        ? "bg-black/8 text-glass-primary dark:bg-white/12"
                        : "text-glass-secondary hover:bg-black/6 dark:hover:bg-white/8"
                    )}
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-sm">
                      {favicon ? (
                        <img
                          src={favicon}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-4 w-4 object-contain"
                        />
                      ) : (
                        <Globe className="h-3.5 w-3.5 text-glass-muted" />
                      )}
                    </span>

                    <div className="flex min-w-0 flex-1 items-baseline gap-1.5 truncate">
                      <span dir="auto" className="truncate font-medium">
                        <SuggestionText text={item.title} query={trimmedQuery} />
                      </span>
                      {domain && (
                        <span
                          dir="ltr"
                          className="hidden shrink-0 text-[11px] font-normal text-glass-muted sm:inline"
                        >
                          — {domain}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      title={t.search.removeHistory}
                      aria-label={t.search.removeHistory}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteHistoryUrl(item.url);
                        setHistoryItems((prev) =>
                          prev.filter((h) => h.url !== item.url)
                        );
                        setActiveIdx(-1);
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-glass-muted opacity-0 transition-opacity hover:bg-rose-500/20 hover:text-rose-400 group-hover/sug:opacity-100 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
