import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  Check,
  Code2,
  Copy,
  Download,
  Folder,
  FolderPlus,
  Globe,
  Moon,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Timer,
} from "lucide-react";
import { Dialog } from "radix-ui";
import type { BookmarkNode } from "../types";
import type { DevToolId } from "../lib/devUtils";
import { openBookmarkUrl } from "../lib/chromeBridge";
import { fmt, getLocale } from "../lib/i18n";
import { cn, extractDomain } from "../lib/utils";
import { BookmarkIcon } from "./BookmarkIcon";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nodes: BookmarkNode[];
  lang: "fa" | "en";
  theme: "dark" | "light";
  onNavigateFolder: (folderId: string | null) => void;
  onOpenDevTool: (tool: DevToolId) => void;
  onToggleTheme: () => void;
  onStartFocus: () => void;
  onOpenStudio: () => void;
  onOpenImport: () => void;
  onAddBookmark: () => void;
  onAddFolder: () => void;
}

interface PaletteItem {
  id: string;
  group: "math" | "devtools" | "folders" | "bookmarks" | "actions" | "web";
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  onRun: () => void;
}

const DEV_TOOL_SHORTCUTS: Array<{
  id: DevToolId;
  titleFa: string;
  titleEn: string;
  keys: string;
}> = [
  { id: "json", titleFa: "JSON Studio (+ TypeScript / YAML)", titleEn: "JSON Studio & TS/YAML", keys: "json format yaml typescript" },
  { id: "jwt", titleFa: "دی‌کدر آفلاین JWT", titleEn: "JWT Debugger", keys: "jwt token bearer decode" },
  { id: "encoders", titleFa: "Base64 / URL / Unicode / HTML", titleEn: "Encoders & Decoders", keys: "base64 url unicode html" },
  { id: "regex", titleFa: "تست زنده Regex", titleEn: "Regex Live Tester", keys: "regex pattern match" },
  { id: "timestamp", titleFa: "مبدل Unix Timestamp", titleEn: "Unix Epoch Converter", keys: "unix timestamp epoch date" },
  { id: "hash", titleFa: "تولید Hash (MD5 / SHA-256)", titleEn: "Hash Generator", keys: "hash md5 sha256 sha512" },
  { id: "generators", titleFa: "UUID / رمز امن / Secret Key", titleEn: "UUID, Password & Secrets", keys: "uuid password secret key" },
  { id: "diff", titleFa: "مقایسه کد و متن (Diff)", titleEn: "Code Diff Checker", keys: "diff compare text" },
  { id: "cron", titleFa: "تحلیلگر Cron Expression", titleEn: "Cron Schedule Parser", keys: "cron schedule job" },
  { id: "color", titleFa: "مبدل رنگ و کنتراست WCAG", titleEn: "Color & WCAG Contrast", keys: "color hex rgb hsl" },
  { id: "bases", titleFa: "مبنای اعداد و حجم داده", titleEn: "Number Bases & Bytes", keys: "hex binary octal bytes mb gb" },
  { id: "scratchpad", titleFa: "چرک‌نویس کد و کدهای HTTP", titleEn: "Scratchpad & HTTP Codes", keys: "notes scratchpad http 404 500" },
];

/**
 * 100% Chrome MV3 CSP-Safe Recursive-Descent Math Evaluator (zero eval / zero new Function)
 * Supports: +, -, *, /, %, ** / ^, parentheses (...), unary +/-, decimals, and 0x hex literals
 */
function evaluateSafeMath(expr: string): string | null {
  const s = expr.trim();
  if (!s || s.length > 80) return null;
  if (!/^[0-9a-fA-FxX+\-*/().,%\s^]+$/.test(s)) return null;
  if (!/[+\-*/%^]|0x/i.test(s)) return null;

  // Tokenize
  const tokens: string[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "*" && s[i + 1] === "*") {
      tokens.push("^");
      i += 2;
      continue;
    }
    if ("+-*/%^()".includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (ch === "0" && (s[i + 1] === "x" || s[i + 1] === "X")) {
      let j = i + 2;
      while (j < s.length && /[0-9a-fA-F]/.test(s[j])) j++;
      if (j === i + 2) return null;
      tokens.push(String(parseInt(s.slice(i + 2, j), 16)));
      i = j;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9._]/.test(s[j])) j++;
      tokens.push(s.slice(i, j).replace(/_/g, ""));
      i = j;
      continue;
    }
    return null;
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  const parseExpr = (): number => {
    let val = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = next();
      const rhs = parseTerm();
      val = op === "+" ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = next();
      const rhs = parsePower();
      if (op === "*") val *= rhs;
      else if (op === "/") val /= rhs;
      else val %= rhs;
    }
    return val;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek() === "^") {
      next();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === "+") {
      next();
      return parseUnary();
    }
    if (peek() === "-") {
      next();
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (peek() === "(") {
      next();
      const val = parseExpr();
      if (next() !== ")") throw new Error("Unclosed paren");
      return val;
    }
    const tok = next();
    if (tok === undefined) throw new Error("Unexpected end");
    const num = Number(tok);
    if (isNaN(num)) throw new Error("NaN");
    return num;
  };

  try {
    const res = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(res)) return null;
    return Number.isInteger(res)
      ? res.toLocaleString("en-US")
      : Number(res.toFixed(6)).toString();
  } catch {
    return null;
  }
}

export function CommandPalette({
  open,
  onOpenChange,
  nodes,
  lang,
  theme,
  onNavigateFolder,
  onOpenDevTool,
  onToggleTheme,
  onStartFocus,
  onOpenStudio,
  onOpenImport,
  onAddBookmark,
  onAddFolder,
}: CommandPaletteProps) {
  const loc = getLocale(lang);
  const tp = loc.palette;
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copiedMath, setCopiedMath] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
      setCopiedMath(false);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const mathResult = useMemo(() => evaluateSafeMath(query), [query]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    if (mathResult !== null) {
      list.push({
        id: "math_result",
        group: "math",
        title: `= ${mathResult}`,
        subtitle: tp.copyResultHint,
        icon: copiedMath ? (
          <Check className="h-4 w-4 text-emerald-400" />
        ) : (
          <Calculator className="h-4 w-4 accent-text" />
        ),
        onRun: () => {
          navigator.clipboard?.writeText(mathResult.replace(/,/g, "")).catch(() => {});
          setCopiedMath(true);
          setTimeout(() => onOpenChange(false), 350);
        },
      });
    }

    // Matching Bookmarks
    const matchingBms = nodes
      .filter(
        (n) =>
          n.type === "bookmark" &&
          (!q ||
            n.title.toLowerCase().includes(q) ||
            (n.url && n.url.toLowerCase().includes(q)))
      )
      .slice(0, q ? 8 : 4);

    for (const bm of matchingBms) {
      list.push({
        id: `bm_${bm.id}`,
        group: "bookmarks",
        title: bm.title,
        subtitle: extractDomain(bm.url),
        icon: (
          <BookmarkIcon
            title={bm.title}
            url={bm.url}
            iconDataUrl={bm.iconDataUrl}
            fallbackPreset={bm.fallbackPreset}
            size="xs"
            className="h-6 w-6 rounded-lg"
          />
        ),
        onRun: () => {
          onOpenChange(false);
          if (bm.url) openBookmarkUrl(bm.url, false);
        },
      });
    }

    // Matching Nested Folders
    const matchingFolders = nodes
      .filter(
        (n) =>
          n.type === "folder" && (!q || n.title.toLowerCase().includes(q))
      )
      .slice(0, q ? 5 : 3);

    for (const fld of matchingFolders) {
      list.push({
        id: `fld_${fld.id}`,
        group: "folders",
        title: fld.title,
        subtitle: tp.openFolder,
        icon: (
          <Folder
            className="h-4 w-4"
            style={{ color: fld.accentColor || "var(--lg-accent)" }}
          />
        ),
        onRun: () => {
          onNavigateFolder(fld.id);
          onOpenChange(false);
        },
      });
    }

    // Direct DevTools Launch
    const matchingTools = DEV_TOOL_SHORTCUTS.filter(
      (t) =>
        !q ||
        t.titleFa.toLowerCase().includes(q) ||
        t.titleEn.toLowerCase().includes(q) ||
        t.keys.includes(q)
    ).slice(0, q ? 6 : 4);

    for (const tool of matchingTools) {
      list.push({
        id: `tool_${tool.id}`,
        group: "devtools",
        title: lang === "fa" ? tool.titleFa : tool.titleEn,
        subtitle: tp.offlineDevTool,
        icon: <Code2 className="h-4 w-4 accent-text" />,
        onRun: () => {
          onOpenChange(false);
          onOpenDevTool(tool.id);
        },
      });
    }

    // Quick Actions
    const actions: Array<{
      id: string;
      label: string;
      keys: string;
      icon: React.ReactNode;
      run: () => void;
    }> = [
      {
        id: "act_focus",
        label: tp.startFocus,
        keys: "pomodoro focus timer deep work تمرکز تایمر پومودورو",
        icon: <Timer className="h-4 w-4 text-emerald-400" />,
        run: () => {
          onOpenChange(false);
          onStartFocus();
        },
      },
      {
        id: "act_add_bm",
        label: tp.addBookmark,
        keys: "add bookmark new افزودن بوک مارک",
        icon: <Plus className="h-4 w-4 accent-text" />,
        run: () => {
          onOpenChange(false);
          onAddBookmark();
        },
      },
      {
        id: "act_add_fld",
        label: tp.createFolder,
        keys: "new folder پوشه جدید",
        icon: <FolderPlus className="h-4 w-4 accent-text" />,
        run: () => {
          onOpenChange(false);
          onAddFolder();
        },
      },
      {
        id: "act_import",
        label: tp.smartImport,
        keys: "import chrome html json ایمپورت",
        icon: <Download className="h-4 w-4 text-sky-400" />,
        run: () => {
          onOpenChange(false);
          onOpenImport();
        },
      },
      {
        id: "act_studio",
        label: tp.openStudio,
        keys: "studio settings glass blur wallpaper تنظیمات شیشه",
        icon: <SlidersHorizontal className="h-4 w-4 text-violet-400" />,
        run: () => {
          onOpenChange(false);
          onOpenStudio();
        },
      },
      {
        id: "act_theme",
        label: theme === "dark" ? tp.switchToLight : tp.switchToDark,
        keys: "theme dark light تم روشن تیره",
        icon:
          theme === "dark" ? (
            <Sun className="h-4 w-4 text-amber-300" />
          ) : (
            <Moon className="h-4 w-4 text-indigo-400" />
          ),
        run: () => {
          onToggleTheme();
          onOpenChange(false);
        },
      },
    ];

    for (const act of actions) {
      if (!q || act.label.toLowerCase().includes(q) || act.keys.includes(q)) {
        list.push({
          id: act.id,
          group: "actions",
          title: act.label,
          icon: act.icon,
          onRun: act.run,
        });
      }
    }

    if (q) {
      list.push({
        id: "web_google",
        group: "web",
        title: fmt(tp.searchGoogleFor, { query: query.trim() }),
        icon: <Globe className="h-4 w-4 text-glass-muted" />,
        onRun: () => {
          openBookmarkUrl(
            `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`,
            false
          );
        },
      });
    }

    return list;
  }, [
    query,
    mathResult,
    copiedMath,
    nodes,
    lang,
    theme,
    onOpenChange,
    onNavigateFolder,
    onOpenDevTool,
    onToggleTheme,
    onStartFocus,
    onOpenStudio,
    onOpenImport,
    onAddBookmark,
    onAddFolder,
  ]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) =>
        items.length ? (i - 1 + items.length) % items.length : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[selectedIdx]?.onRun();
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md" />
        <Dialog.Content
          dir={lang === "fa" ? "rtl" : "ltr"}
          onKeyDown={handleKeyDown}
          className="liquid-glass-modal fixed left-1/2 top-1/2 z-50 flex max-h-[82vh] w-[calc(100vw-24px)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[28px] text-glass-primary outline-none"
        >
          <Dialog.Title className="sr-only">{tp.title}</Dialog.Title>

          {/* Spotlight Input */}
          <div className="flex items-center gap-3 border-b border-white/12 px-4 py-3.5">
            <Search className="h-5 w-5 shrink-0 accent-text" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tp.placeholder}
              className="w-full bg-transparent text-sm font-medium text-glass-primary placeholder:text-glass-muted outline-none"
            />
            <kbd
              dir="ltr"
              className="hidden rounded-lg border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-bold text-glass-muted sm:inline-block"
            >
              ESC
            </kbd>
          </div>

          {/* Results */}
          <div className="glass-scroll max-h-[420px] overflow-y-auto p-2">
            {items.map((item, idx) => {
              const active = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={item.onRun}
                  className={cn(
                    "flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2 text-start transition-colors cursor-pointer",
                    active ? "bg-white/18 text-glass-primary" : "text-glass-secondary hover:bg-white/8"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white/10">
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-glass-primary">
                        {item.title}
                      </div>
                      {item.subtitle && (
                        <div className="truncate text-[11px] text-glass-muted">
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>

                  {item.group === "math" && (
                    <Copy className="h-3.5 w-3.5 shrink-0 text-glass-muted" />
                  )}
                  {active && item.group !== "math" && (
                    <span className="shrink-0 rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-glass-muted">
                      ↵
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Footer Hint */}
          <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-[10px] text-glass-muted">
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 accent-text" />
              {tp.footerHint}
            </span>
            <span dir="ltr" className="font-mono">
              ⌘K
            </span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
