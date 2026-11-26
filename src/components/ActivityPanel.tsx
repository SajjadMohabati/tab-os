import { useEffect, useState } from "react";
import {
  BookmarkPlus,
  Check,
  ExternalLink,
  History,
  Laptop,
  RotateCcw,
  Search,
} from "lucide-react";
import type { BrowserHistoryItem, RecentTabItem } from "../types";
import {
  activateOrRestoreTab,
  fetchBrowserHistory,
  fetchRecentAndOpenTabs,
} from "../lib/chromeBridge";
import { getLocale } from "../lib/i18n";
import { cn, extractDomain, formatRelativeTime } from "../lib/utils";
import { BookmarkIcon } from "./BookmarkIcon";

interface ActivityPanelProps {
  lang: "fa" | "en";
  existingUrls: Set<string>;
  embedded?: boolean;
  onQuickBookmark: (title: string, url: string) => void;
}

export function ActivityPanel({
  lang,
  existingUrls,
  embedded = false,
  onQuickBookmark,
}: ActivityPanelProps) {
  const t = getLocale(lang).activity;
  const [activeTab, setActiveTab] = useState<"tabs" | "history">("tabs");
  const [filterQuery, setFilterQuery] = useState("");
  const [recentTabs, setRecentTabs] = useState<RecentTabItem[]>([]);
  const [historyItems, setHistoryItems] = useState<BrowserHistoryItem[]>([]);
  const [justSaved, setJustSaved] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchRecentAndOpenTabs().then(setRecentTabs);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBrowserHistory(filterQuery).then(setHistoryItems);
    }, 120);
    return () => clearTimeout(timer);
  }, [filterQuery]);

  const filteredTabs = recentTabs.filter((item) => {
    if (!filterQuery.trim()) return true;
    const q = filterQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) || item.url.toLowerCase().includes(q)
    );
  });

  const handleSave = (id: string, title: string, url: string) => {
    onQuickBookmark(title, url);
    setJustSaved((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <div
      className={cn(
        "flex flex-col",
        embedded ? "h-full" : "liquid-glass rounded-[28px] p-4 sm:p-5"
      )}
    >
      {/* Segmented Liquid Glass Tabs */}
      <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-2xl bg-black/10 p-1 dark:bg-white/8">
        <button
          type="button"
          onClick={() => setActiveTab("tabs")}
          className={cn(
            "flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition-all cursor-pointer",
            activeTab === "tabs"
              ? "bg-white/75 text-slate-900 shadow-sm dark:bg-white/20 dark:text-white"
              : "text-glass-secondary hover:text-glass-primary"
          )}
        >
          <Laptop className="h-3.5 w-3.5 text-cyan-500 dark:text-cyan-300" />
          <span className="truncate">{t.openTabs}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={cn(
            "flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition-all cursor-pointer",
            activeTab === "history"
              ? "bg-white/75 text-slate-900 shadow-sm dark:bg-white/20 dark:text-white"
              : "text-glass-secondary hover:text-glass-primary"
          )}
        >
          <History className="h-3.5 w-3.5 text-violet-500 dark:text-violet-300" />
          <span className="truncate">{t.browserHistory}</span>
        </button>
      </div>

      {/* Quick Filter */}
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-glass-muted" />
        <input
          type="text"
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="liquid-input h-10 w-full rounded-2xl ps-9 pe-3 text-xs outline-none focus:ring-2 focus:ring-cyan-400/60"
        />
      </div>

      {/* Scrollable List */}
      <div className="glass-scroll flex max-h-[360px] flex-col gap-2 overflow-y-auto pe-1">
        {activeTab === "tabs" ? (
          filteredTabs.length === 0 ? (
            <div className="py-8 text-center text-xs text-glass-muted">
              {t.noResults}
            </div>
          ) : (
            filteredTabs.map((item) => {
              const isSaved =
                Boolean(justSaved[item.id]) || existingUrls.has(item.url);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/8 p-2.5 transition-colors hover:bg-white/15"
                >
                  <button
                    type="button"
                    onClick={() => activateOrRestoreTab(item)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-start cursor-pointer"
                  >
                    <BookmarkIcon
                      title={item.title}
                      url={item.url}
                      iconDataUrl={item.favIconUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-glass-primary">
                        {item.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-glass-muted">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                            item.status === "open"
                              ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"
                              : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                          )}
                        >
                          {item.status === "open" ? (
                            <ExternalLink className="h-2.5 w-2.5" />
                          ) : (
                            <RotateCcw className="h-2.5 w-2.5" />
                          )}
                          {item.status === "open"
                            ? t.openTabs
                            : t.recentClosed}
                        </span>
                        <span className="truncate">
                          {formatRelativeTime(item.timestamp, lang)}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isSaved}
                    onClick={() => handleSave(item.id, item.title, item.url)}
                    title={t.saveToFolder}
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all cursor-pointer",
                      isSaved
                        ? "bg-emerald-500/20 text-emerald-500"
                        : "liquid-pill text-cyan-600 dark:text-cyan-300"
                    )}
                  >
                    {isSaved ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <BookmarkPlus className="h-4 w-4" />
                    )}
                  </button>
                </div>
              );
            })
          )
        ) : historyItems.length === 0 ? (
          <div className="py-8 text-center text-xs text-glass-muted">
            {t.noResults}
          </div>
        ) : (
          historyItems.map((h) => {
            const isSaved = Boolean(justSaved[h.id]) || existingUrls.has(h.url);
            return (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/8 p-2.5 transition-colors hover:bg-white/15"
              >
                <a
                  href={h.url}
                  className="flex min-w-0 flex-1 items-center gap-2.5"
                >
                  <BookmarkIcon title={h.title} url={h.url} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-glass-primary">
                      {h.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-glass-muted">
                      <span dir="ltr" className="truncate">
                        {extractDomain(h.url)}
                      </span>
                      <span>•</span>
                      <span className="shrink-0">
                        {formatRelativeTime(h.lastVisitTime, lang)}
                      </span>
                    </div>
                  </div>
                </a>

                <button
                  type="button"
                  disabled={isSaved}
                  onClick={() => handleSave(h.id, h.title, h.url)}
                  title={t.saveToFolder}
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all cursor-pointer",
                    isSaved
                      ? "bg-emerald-500/20 text-emerald-500"
                      : "liquid-pill text-cyan-600 dark:text-cyan-300"
                  )}
                >
                  {isSaved ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <BookmarkPlus className="h-4 w-4" />
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
