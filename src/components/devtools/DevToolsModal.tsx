import { useEffect, useMemo, useState } from "react";
import {
  Binary,
  Braces,
  Check,
  Clock,
  Code2,
  Copy,
  FileDiff,
  Hash,
  KeyRound,
  Palette,
  Regex,
  Search,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Timer,
  Wand2,
  X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import { AnimatePresence, motion } from "motion/react";
import {
  base64ToUtf8,
  computeLineDiff,
  decodeJwtOffline,
  decodeUnicodeEscapes,
  encodeUnicodeEscapes,
  escapeHtml,
  getContrastRatio,
  getNextCronRuns,
  hexToRgb,
  jsonToTypeScript,
  jsonToYaml,
  md5,
  rgbToHsl,
  shaHash,
  smartDetectDevTool,
  unescapeHtml,
  utf8ToBase64,
  type DevToolId,
} from "../../lib/devUtils";
import {
  dateToTriple,
  HIJRI_MONTHS_FA,
  JALALI_MONTHS_FA,
} from "../../lib/calendarEngine";
import { fmt, getLocale, type LocaleDict } from "../../lib/i18n";
import { cn, formatDigits } from "../../lib/utils";

interface DevToolsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lang: "fa" | "en";
  initialTool?: DevToolId;
}

interface ToolDef {
  id: DevToolId;
  labelKey: keyof LocaleDict["devtools"];
  keywords: string;
  icon: typeof Braces;
}

const TOOLS: ToolDef[] = [
  { id: "json", labelKey: "toolJson", keywords: "json format minify validate yaml typescript interface", icon: Braces },
  { id: "jwt", labelKey: "toolJwt", keywords: "jwt token bearer header payload exp auth", icon: ShieldCheck },
  { id: "encoders", labelKey: "toolEncoders", keywords: "base64 url encode decode html unicode escape persian", icon: Code2 },
  { id: "regex", labelKey: "toolRegex", keywords: "regex regexp pattern match group", icon: Regex },
  { id: "timestamp", labelKey: "toolTimestamp", keywords: "unix timestamp epoch date iso jalali", icon: Clock },
  { id: "hash", labelKey: "toolHash", keywords: "md5 sha1 sha256 sha384 sha512 checksum crypto", icon: Hash },
  { id: "generators", labelKey: "toolGenerators", keywords: "uuid guid password secret key token random", icon: KeyRound },
  { id: "diff", labelKey: "toolDiff", keywords: "diff compare text code lines", icon: FileDiff },
  { id: "cron", labelKey: "toolCron", keywords: "cron schedule job next runs", icon: Timer },
  { id: "color", labelKey: "toolColor", keywords: "color hex rgb hsl wcag contrast", icon: Palette },
  { id: "bases", labelKey: "toolBases", keywords: "hex binary octal decimal byte kb mb gb", icon: Binary },
  { id: "scratchpad", labelKey: "toolScratchpad", keywords: "notes scratchpad http status codes 200 404 500", icon: StickyNote },
];

const HTTP_CODES = [
  { code: 200, name: "OK", descFa: "درخواست موفق", descEn: "Success" },
  { code: 201, name: "Created", descFa: "منبع جدید ساخته شد", descEn: "Resource created" },
  { code: 204, name: "No Content", descFa: "موفق بدون بدنه پاسخ", descEn: "Success with empty body" },
  { code: 301, name: "Moved Permanently", descFa: "انتقال دائمی آدرس", descEn: "Permanent redirect" },
  { code: 304, name: "Not Modified", descFa: "معتبر بودن کش مرورگر", descEn: "Cached resource valid" },
  { code: 400, name: "Bad Request", descFa: "خطای ورودی یا ساختار درخواست", descEn: "Invalid request syntax" },
  { code: 401, name: "Unauthorized", descFa: "نیاز به احراز هویت / توکن نامعتبر", descEn: "Auth required" },
  { code: 403, name: "Forbidden", descFa: "عدم دسترسی مجاز", descEn: "Permission denied" },
  { code: 404, name: "Not Found", descFa: "منبع یافت نشد", descEn: "Resource not found" },
  { code: 409, name: "Conflict", descFa: "تداخل داده (مثلاً رکورد تکراری)", descEn: "State conflict" },
  { code: 422, name: "Unprocessable Entity", descFa: "خطای اعتبارسنجی فیلدها", descEn: "Validation failed" },
  { code: 429, name: "Too Many Requests", descFa: "محدودیت نرخ درخواست (Rate Limit)", descEn: "Rate limit exceeded" },
  { code: 500, name: "Internal Server Error", descFa: "خطای داخلی سرور", descEn: "Unexpected server error" },
  { code: 502, name: "Bad Gateway", descFa: "پاسخ نامعتبر از سرویس بالادستی", descEn: "Invalid upstream response" },
  { code: 503, name: "Service Unavailable", descFa: "سرویس موقتاً در دسترس نیست", descEn: "Server overloaded / down" },
  { code: 504, name: "Gateway Timeout", descFa: "اتمام زمان انتظار سرویس بالادستی", descEn: "Upstream timeout" },
];

export function DevToolsModal({
  open,
  onOpenChange,
  lang,
  initialTool,
}: DevToolsModalProps) {
  const loc = getLocale(lang);
  const td = loc.devtools;
  const [activeTool, setActiveTool] = useState<DevToolId>(initialTool || "json");

  useEffect(() => {
    if (open && initialTool) {
      setActiveTool(initialTool);
    }
  }, [open, initialTool]);
  const [toolSearch, setToolSearch] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [smartNotice, setSmartNotice] = useState<string | null>(null);

  // Shared states for Smart Paste handoff
  const [jsonInput, setJsonInput] = useState(
    '{\n  "service": "tab-os",\n  "version": 3,\n  "offline": true,\n  "features": ["desktop-os", "bookmarks", "devtools", "jalali"]\n}'
  );
  const [jwtInput, setJwtInput] = useState("");
  const [encoderInput, setEncoderInput] = useState("سلام برنامه‌نویس! Hello Dev");
  const [tsInput, setTsInput] = useState(String(Math.floor(Date.now() / 1000)));
  const [cronInput, setCronInput] = useState("*/15 9-17 * * 1-5");
  const [colorHex, setColorHex] = useState("#60a5fa");

  const copyText = (text: string, key: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1500);
  };

  const handleSmartClipboardDetect = async () => {
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) return;
      const detected = smartDetectDevTool(clip);
      if (detected) {
        setActiveTool(detected);
        if (detected === "json") setJsonInput(clip);
        if (detected === "jwt") setJwtInput(clip);
        if (detected === "encoders") setEncoderInput(clip);
        if (detected === "timestamp") setTsInput(clip);
        if (detected === "cron") setCronInput(clip);
        if (detected === "color") setColorHex(clip);
        const found = TOOLS.find((t) => t.id === detected);
        setSmartNotice(
          fmt(td.detected, { name: found ? td[found.labelKey] : detected })
        );
        setTimeout(() => setSmartNotice(null), 2600);
      } else {
        setSmartNotice(td.notDetected);
        setTimeout(() => setSmartNotice(null), 2600);
      }
    } catch {
      setSmartNotice(td.clipboardDenied);
      setTimeout(() => setSmartNotice(null), 2600);
    }
  };

  const filteredTools = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    if (!q) return TOOLS;
    return TOOLS.filter(
      (t) =>
        td[t.labelKey].toLowerCase().includes(q) || t.keywords.includes(q)
    );
  }, [toolSearch, td]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md" />
        <Dialog.Content
          dir={lang === "fa" ? "rtl" : "ltr"}
          className="liquid-glass-modal fixed left-1/2 top-1/2 z-50 flex h-[90vh] w-[calc(100vw-20px)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[30px] text-glass-primary outline-none"
        >
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/12">
                <Code2 className="h-5 w-5 accent-text" />
              </div>
              <div>
                <Dialog.Title className="text-sm font-extrabold sm:text-base">
                  {td.title}
                </Dialog.Title>
                <p className="text-[11px] text-glass-muted">{td.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSmartClipboardDetect}
                className="liquid-pill inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-glass-primary cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 accent-text" />
                <span>{td.smartPaste}</span>
              </button>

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
          </div>

          {smartNotice && (
            <div className="flex items-center justify-center gap-2 border-b border-white/10 bg-white/10 px-4 py-2 text-xs font-bold accent-text">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{smartNotice}</span>
            </div>
          )}

          {/* Main 2-Pane Workbench */}
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* Sidebar Tool List */}
            <aside className="flex shrink-0 flex-col border-b border-white/12 p-3 md:w-64 md:border-e md:border-b-0">
              <div className="relative mb-2.5">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-glass-muted" />
                <input
                  type="text"
                  value={toolSearch}
                  onChange={(e) => setToolSearch(e.target.value)}
                  placeholder={td.searchTools}
                  className="liquid-input h-10 w-full rounded-2xl ps-9 pe-3 text-xs outline-none"
                />
              </div>

              <div className="glass-scroll flex gap-1 overflow-x-auto pb-1 md:flex-1 md:flex-col md:overflow-y-auto md:overflow-x-hidden">
                {filteredTools.map((tool) => {
                  const Icon = tool.icon;
                  const active = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setActiveTool(tool.id)}
                      className={cn(
                        "flex min-h-10 shrink-0 items-center gap-2.5 rounded-2xl px-3 py-2 text-start text-xs font-bold transition-all cursor-pointer",
                        active
                          ? "bg-white/18 text-glass-primary shadow-sm"
                          : "text-glass-muted hover:bg-white/8 hover:text-glass-primary"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "accent-text" : "text-glass-muted"
                        )}
                      />
                      <span className="truncate">{td[tool.labelKey]}</span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Active Tool Workspace */}
            <div className="glass-scroll flex-1 overflow-y-auto p-4 sm:p-6">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeTool}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
              {activeTool === "json" && (
                <JsonToolPane
                  lang={lang}
                  input={jsonInput}
                  setInput={setJsonInput}
                  copiedKey={copiedKey}
                  copyText={copyText}
                />
              )}
              {activeTool === "jwt" && (
                <JwtToolPane
                  lang={lang}
                  input={jwtInput}
                  setInput={setJwtInput}
                  copiedKey={copiedKey}
                  copyText={copyText}
                />
              )}
              {activeTool === "encoders" && (
                <EncodersToolPane
                  lang={lang}
                  input={encoderInput}
                  setInput={setEncoderInput}
                  copiedKey={copiedKey}
                  copyText={copyText}
                />
              )}
              {activeTool === "regex" && <RegexToolPane lang={lang} />}
              {activeTool === "timestamp" && (
                <TimestampToolPane
                  lang={lang}
                  input={tsInput}
                  setInput={setTsInput}
                  copiedKey={copiedKey}
                  copyText={copyText}
                />
              )}
              {activeTool === "hash" && (
                <HashToolPane
                  lang={lang}
                  copiedKey={copiedKey}
                  copyText={copyText}
                />
              )}
              {activeTool === "generators" && (
                <GeneratorsToolPane
                  lang={lang}
                  copiedKey={copiedKey}
                  copyText={copyText}
                />
              )}
              {activeTool === "diff" && <DiffToolPane lang={lang} />}
              {activeTool === "cron" && (
                <CronToolPane
                  lang={lang}
                  input={cronInput}
                  setInput={setCronInput}
                />
              )}
              {activeTool === "color" && (
                <ColorToolPane
                  lang={lang}
                  hex={colorHex}
                  setHex={setColorHex}
                  copiedKey={copiedKey}
                  copyText={copyText}
                />
              )}
              {activeTool === "bases" && (
                <BasesToolPane
                  lang={lang}
                  copiedKey={copiedKey}
                  copyText={copyText}
                />
              )}
              {activeTool === "scratchpad" && (
                <ScratchpadAndHttpPane
                  lang={lang}
                  copiedKey={copiedKey}
                  copyText={copyText}
                />
              )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* =========================================================
   REUSABLE COPY BUTTON
   ========================================================= */
function CopyBtn({
  text,
  id,
  copiedKey,
  onCopy,
  label,
}: {
  text: string;
  id: string;
  copiedKey: string | null;
  onCopy: (t: string, k: string) => void;
  label?: string;
}) {
  const done = copiedKey === id;
  return (
    <button
      type="button"
      onClick={() => onCopy(text, id)}
      className="liquid-pill inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-glass-primary cursor-pointer"
    >
      {done ? (
        <Check className="h-3.5 w-3.5 text-emerald-400" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {label && <span>{done ? "✓" : label}</span>}
    </button>
  );
}

/* =========================================================
   1. JSON STUDIO (+ TS INTERFACE & YAML)
   ========================================================= */
function JsonToolPane({
  lang,
  input,
  setInput,
  copiedKey,
  copyText,
}: {
  lang: "fa" | "en";
  input: string;
  setInput: (v: string) => void;
  copiedKey: string | null;
  copyText: (t: string, k: string) => void;
}) {
  const [outMode, setOutMode] = useState<"pretty" | "minify" | "ts" | "yaml">(
    "pretty"
  );

  const parsed = useMemo(() => {
    if (!input.trim()) return { ok: true as const, value: null, output: "" };
    try {
      const value = JSON.parse(input);
      let output = "";
      if (outMode === "pretty") output = JSON.stringify(value, null, 2);
      else if (outMode === "minify") output = JSON.stringify(value);
      else if (outMode === "ts") output = jsonToTypeScript(value, "ResponseData");
      else output = jsonToYaml(value);
      return { ok: true as const, value, output };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Invalid JSON",
        output: "",
      };
    }
  }, [input, outMode]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "pretty", label: "Format (2sp)" },
              { id: "minify", label: "Minify" },
              { id: "ts", label: "→ TypeScript" },
              { id: "yaml", label: "→ YAML" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setOutMode(m.id)}
              className={cn(
                "liquid-pill min-h-9 rounded-full px-3 text-xs font-bold cursor-pointer",
                outMode === m.id && "bg-white/25 ring-1 ring-white"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        {parsed.ok && parsed.output && (
          <CopyBtn
            text={parsed.output}
            id="json_out"
            copiedKey={copiedKey}
            onCopy={copyText}
            label={lang === "fa" ? "کپی خروجی" : "Copy"}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-glass-secondary">
            {lang === "fa" ? "ورودی JSON" : "JSON Input"}
          </span>
          <textarea
            rows={14}
            dir="ltr"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="liquid-input glass-scroll w-full rounded-2xl p-3.5 font-mono text-xs leading-relaxed outline-none"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-glass-secondary">
            {lang === "fa" ? "خروجی" : "Output"}
          </span>
          {parsed.ok ? (
            <pre
              dir="ltr"
              className="liquid-input glass-scroll h-[306px] overflow-auto rounded-2xl p-3.5 font-mono text-xs leading-relaxed text-emerald-300"
            >
              {parsed.output}
            </pre>
          ) : (
            <div
              dir="ltr"
              className="flex h-[306px] items-start rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 font-mono text-xs text-rose-300"
            >
              Syntax Error: {parsed.error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   2. JWT DEBUGGER (OFFLINE + JALALI EXP)
   ========================================================= */
function JwtToolPane({
  lang,
  input,
  setInput,
  copiedKey,
  copyText,
}: {
  lang: "fa" | "en";
  input: string;
  setInput: (v: string) => void;
  copiedKey: string | null;
  copyText: (t: string, k: string) => void;
}) {
  const decoded = useMemo(
    () => (input.trim() ? decodeJwtOffline(input) : null),
    [input]
  );

  const formatJalaliTime = (ms: number) => {
    const dt = new Date(ms);
    const t = dateToTriple(dt);
    return `${formatDigits(t.jalali.jd, lang)} ${JALALI_MONTHS_FA[t.jalali.jm - 1]} ${formatDigits(t.jalali.jy, lang)} • ${dt.toLocaleTimeString()}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-bold text-glass-secondary">
          {lang === "fa"
            ? "توکن JWT را اینجا پیست کنید (کاملاً آفلاین)"
            : "Paste JWT Token (100% Offline)"}
        </label>
        <textarea
          rows={4}
          dir="ltr"
          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="liquid-input glass-scroll w-full rounded-2xl p-3.5 font-mono text-xs break-all outline-none"
        />
      </div>

      {decoded && "error" in decoded ? (
        <div
          dir="ltr"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 font-mono text-xs text-rose-300"
        >
          {decoded.error}
        </div>
      ) : decoded ? (
        <div className="flex flex-col gap-3">
          {decoded.expMs && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/8 px-4 py-2.5 text-xs">
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 font-extrabold",
                  decoded.isExpired
                    ? "bg-rose-500/25 text-rose-300"
                    : "bg-emerald-500/25 text-emerald-300"
                )}
              >
                {decoded.isExpired
                  ? lang === "fa"
                    ? "منقضی شده (Expired)"
                    : "Expired"
                  : lang === "fa"
                    ? "معتبر (Active)"
                    : "Active"}
              </span>
              <span className="text-glass-secondary">
                exp: {formatJalaliTime(decoded.expMs)}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-300">Header</span>
                <CopyBtn
                  text={JSON.stringify(decoded.header, null, 2)}
                  id="jwt_h"
                  copiedKey={copiedKey}
                  onCopy={copyText}
                />
              </div>
              <pre
                dir="ltr"
                className="liquid-input glass-scroll max-h-64 overflow-auto rounded-2xl p-3.5 font-mono text-xs text-rose-200"
              >
                {JSON.stringify(decoded.header, null, 2)}
              </pre>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-violet-300">
                  Payload
                </span>
                <CopyBtn
                  text={JSON.stringify(decoded.payload, null, 2)}
                  id="jwt_p"
                  copiedKey={copiedKey}
                  onCopy={copyText}
                />
              </div>
              <pre
                dir="ltr"
                className="liquid-input glass-scroll max-h-64 overflow-auto rounded-2xl p-3.5 font-mono text-xs text-violet-200"
              >
                {JSON.stringify(decoded.payload, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* =========================================================
   3. ENCODERS & DECODERS (BASE64 / URL / HTML / UNICODE)
   ========================================================= */
function EncodersToolPane({
  lang,
  input,
  setInput,
  copiedKey,
  copyText,
}: {
  lang: "fa" | "en";
  input: string;
  setInput: (v: string) => void;
  copiedKey: string | null;
  copyText: (t: string, k: string) => void;
}) {
  const [kind, setKind] = useState<"base64" | "url" | "unicode" | "html">(
    "base64"
  );
  const [dirMode, setDirMode] = useState<"encode" | "decode">("encode");

  const result = useMemo(() => {
    try {
      if (kind === "base64") {
        return dirMode === "encode"
          ? utf8ToBase64(input)
          : base64ToUtf8(input);
      }
      if (kind === "url") {
        return dirMode === "encode"
          ? encodeURIComponent(input)
          : decodeURIComponent(input);
      }
      if (kind === "unicode") {
        return dirMode === "encode"
          ? encodeUnicodeEscapes(input)
          : decodeUnicodeEscapes(input);
      }
      return dirMode === "encode" ? escapeHtml(input) : unescapeHtml(input);
    } catch (err) {
      return `Error: ${err instanceof Error ? err.message : "Invalid input"}`;
    }
  }, [input, kind, dirMode]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(["base64", "url", "unicode", "html"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cn(
                "liquid-pill min-h-9 rounded-full px-3 text-xs font-bold uppercase cursor-pointer",
                kind === k && "bg-white/25 ring-1 ring-white"
              )}
            >
              {k}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setDirMode("encode")}
            className={cn(
              "liquid-pill min-h-9 rounded-full px-3 text-xs font-bold cursor-pointer",
              dirMode === "encode" && "bg-white/25 ring-1 ring-white"
            )}
          >
            Encode
          </button>
          <button
            type="button"
            onClick={() => setDirMode("decode")}
            className={cn(
              "liquid-pill min-h-9 rounded-full px-3 text-xs font-bold cursor-pointer",
              dirMode === "decode" && "bg-white/25 ring-1 ring-white"
            )}
          >
            Decode
          </button>
        </div>
      </div>

      <textarea
        rows={5}
        dir="auto"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        className="liquid-input glass-scroll w-full rounded-2xl p-3.5 font-mono text-xs outline-none"
      />

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-glass-secondary">
            {lang === "fa" ? "نتیجه" : "Result"}
          </span>
          <CopyBtn
            text={result}
            id="enc_res"
            copiedKey={copiedKey}
            onCopy={copyText}
            label={lang === "fa" ? "کپی" : "Copy"}
          />
        </div>
        <pre
          dir="auto"
          className="liquid-input glass-scroll max-h-56 overflow-auto rounded-2xl p-3.5 font-mono text-xs whitespace-pre-wrap break-all text-sky-200"
        >
          {result}
        </pre>
      </div>
    </div>
  );
}

/* =========================================================
   4. REGEX LIVE TESTER
   ========================================================= */
function RegexToolPane({ lang }: { lang: "fa" | "en" }) {
  const [pattern, setPattern] = useState("09\\d{9}");
  const [flags, setFlags] = useState("g");
  const [sample, setSample] = useState(
    "Contact: 09123456789 or 09351112233\nEmail: dev@example.com\nIP: 192.168.1.10"
  );

  const presets = [
    { label: "موبایل ایران", p: "09\\d{9}" },
    { label: "Email", p: "[\\w.-]+@[\\w.-]+\\.\\w+" },
    { label: "URL", p: "https?:\\/\\/[^\\s]+" },
    { label: "IPv4", p: "\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b" },
    { label: "UUID", p: "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}" },
  ];

  const evalRes = useMemo(() => {
    if (!pattern) return { matches: [] as string[], error: null as string | null };
    try {
      const safeFlags = flags.includes("g") ? flags : `${flags}g`;
      const re = new RegExp(pattern, safeFlags);
      const matches = Array.from(sample.matchAll(re)).map((m) => m[0]);
      return { matches, error: null };
    } catch (err) {
      return {
        matches: [],
        error: err instanceof Error ? err.message : "Invalid Regex",
      };
    }
  }, [pattern, flags, sample]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {presets.map((pr) => (
          <button
            key={pr.label}
            type="button"
            onClick={() => setPattern(pr.p)}
            className="liquid-pill min-h-8 rounded-full px-3 text-[11px] font-bold text-glass-secondary cursor-pointer"
          >
            {pr.label}
          </button>
        ))}
      </div>

      <div dir="ltr" className="flex gap-2">
        <input
          type="text"
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          placeholder="Regular expression..."
          className="liquid-input h-11 flex-1 rounded-2xl px-3.5 font-mono text-xs outline-none"
        />
        <input
          type="text"
          value={flags}
          onChange={(e) => setFlags(e.target.value)}
          placeholder="gim"
          className="liquid-input h-11 w-20 rounded-2xl px-3 text-center font-mono text-xs outline-none"
        />
      </div>

      <textarea
        rows={6}
        dir="ltr"
        value={sample}
        onChange={(e) => setSample(e.target.value)}
        className="liquid-input glass-scroll w-full rounded-2xl p-3.5 font-mono text-xs outline-none"
      />

      {evalRes.error ? (
        <div
          dir="ltr"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 font-mono text-xs text-rose-300"
        >
          {evalRes.error}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/12 bg-white/5 p-3.5">
          <div className="mb-2 text-xs font-bold text-glass-secondary">
            {lang === "fa"
              ? `تعداد تطابق‌ها: ${formatDigits(evalRes.matches.length, "fa")}`
              : `Matches: ${evalRes.matches.length}`}
          </div>
          <div dir="ltr" className="flex flex-wrap gap-1.5">
            {evalRes.matches.map((m, idx) => (
              <span
                key={idx}
                className="rounded-lg bg-emerald-500/20 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300"
              >
                {m}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   5. UNIX TIMESTAMP & JALALI/HIJRI CONVERTER
   ========================================================= */
function TimestampToolPane({
  lang,
  input,
  setInput,
  copiedKey,
  copyText,
}: {
  lang: "fa" | "en";
  input: string;
  setInput: (v: string) => void;
  copiedKey: string | null;
  copyText: (t: string, k: string) => void;
}) {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const id = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  const parsedDate = useMemo(() => {
    const trimmed = input.trim();
    if (!trimmed) return null;
    if (/^-?\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      const ms = Math.abs(n) > 1e11 ? n : n * 1000;
      const d = new Date(ms);
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
  }, [input]);

  const triple = parsedDate ? dateToTriple(parsedDate) : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/12 bg-white/6 p-3.5">
        <div>
          <div className="text-[11px] text-glass-muted">
            {lang === "fa" ? "Epoch زنده الان (ثانیه)" : "Live Unix Epoch (sec)"}
          </div>
          <div dir="ltr" className="font-mono text-lg font-extrabold accent-text">
            {nowSec}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setInput(String(nowSec))}
            className="liquid-pill min-h-9 rounded-full px-3 text-xs font-bold cursor-pointer"
          >
            {lang === "fa" ? "قرار دادن الان" : "Use Now"}
          </button>
          <CopyBtn
            text={String(nowSec)}
            id="now_ep"
            copiedKey={copiedKey}
            onCopy={copyText}
            label="Copy"
          />
        </div>
      </div>

      <input
        type="text"
        dir="ltr"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="1764050000 or 2026-11-25T10:00:00Z"
        className="liquid-input h-11 w-full rounded-2xl px-3.5 font-mono text-sm outline-none"
      />

      {parsedDate && triple && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {[
            {
              k: "ISO 8601",
              v: parsedDate.toISOString(),
            },
            {
              k: "Unix (Seconds / ms)",
              v: `${Math.floor(parsedDate.getTime() / 1000)}  |  ${parsedDate.getTime()}`,
            },
            {
              k: lang === "fa" ? "تاریخ شمسی" : "Jalali",
              v: `${formatDigits(triple.jalali.jd, lang)} ${JALALI_MONTHS_FA[triple.jalali.jm - 1]} ${formatDigits(triple.jalali.jy, lang)} — ${parsedDate.toLocaleTimeString()}`,
            },
            {
              k: lang === "fa" ? "تاریخ قمری" : "Hijri",
              v: `${formatDigits(triple.hijri.hd, lang)} ${HIJRI_MONTHS_FA[triple.hijri.hm - 1]} ${formatDigits(triple.hijri.hy, lang)}`,
            },
          ].map((row) => (
            <div
              key={row.k}
              className="flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-white/5 p-3"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-glass-muted">
                  {row.k}
                </div>
                <div className="truncate font-mono text-xs font-bold text-glass-primary">
                  {row.v}
                </div>
              </div>
              <CopyBtn
                text={row.v}
                id={row.k}
                copiedKey={copiedKey}
                onCopy={copyText}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   6. HASH GENERATOR (MD5 + SHA-1 / 256 / 384 / 512)
   ========================================================= */
function HashToolPane({
  lang,
  copiedKey,
  copyText,
}: {
  lang: "fa" | "en";
  copiedKey: string | null;
  copyText: (t: string, k: string) => void;
}) {
  const [text, setText] = useState("hello-world");
  const [upper, setUpper] = useState(false);
  const [hashes, setHashes] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const run = async () => {
      const m = md5(text);
      const [s1, s256, s384, s512] = await Promise.all([
        shaHash("SHA-1", text),
        shaHash("SHA-256", text),
        shaHash("SHA-384", text),
        shaHash("SHA-512", text),
      ]);
      if (active) {
        setHashes({
          MD5: m,
          "SHA-1": s1,
          "SHA-256": s256,
          "SHA-384": s384,
          "SHA-512": s512,
        });
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [text]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-glass-secondary">
          {lang === "fa" ? "متن ورودی برای هش" : "Input text"}
        </span>
        <button
          type="button"
          onClick={() => setUpper((u) => !u)}
          className="liquid-pill min-h-8 rounded-full px-3 text-[11px] font-bold cursor-pointer"
        >
          {upper ? "UPPERCASE" : "lowercase"}
        </button>
      </div>

      <textarea
        rows={3}
        dir="auto"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="liquid-input w-full rounded-2xl p-3 font-mono text-xs outline-none"
      />

      <div className="flex flex-col gap-2">
        {Object.entries(hashes).map(([algo, val]) => {
          const disp = upper ? val.toUpperCase() : val;
          return (
            <div
              key={algo}
              className="flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/5 px-3.5 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-extrabold accent-text">
                  {algo}
                </div>
                <div
                  dir="ltr"
                  className="truncate font-mono text-xs text-glass-primary"
                >
                  {disp}
                </div>
              </div>
              <CopyBtn
                text={disp}
                id={`hash_${algo}`}
                copiedKey={copiedKey}
                onCopy={copyText}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* =========================================================
   7. UUID / SECURE PASSWORD / API SECRET GENERATOR
   ========================================================= */
function GeneratorsToolPane({
  lang,
  copiedKey,
  copyText,
}: {
  lang: "fa" | "en";
  copiedKey: string | null;
  copyText: (t: string, k: string) => void;
}) {
  const [uuids, setUuids] = useState<string[]>(() =>
    Array.from({ length: 5 }, () => crypto.randomUUID())
  );
  const [pwLen, setPwLen] = useState(20);
  const [secret, setSecret] = useState("");

  const genPassword = (len: number) => {
    const chars =
      "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_";
    const arr = new Uint32Array(len);
    crypto.getRandomValues(arr);
    return Array.from(arr, (x) => chars[x % chars.length]).join("");
  };

  const genHexSecret = (bytesCount = 32) => {
    const arr = new Uint8Array(bytesCount);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  };

  const [password, setPassword] = useState(() => genPassword(20));
  useEffect(() => {
    setSecret(genHexSecret(32));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      {/* UUIDs */}
      <div className="rounded-2xl border border-white/12 bg-white/5 p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-extrabold">UUID v4</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                setUuids(Array.from({ length: 5 }, () => crypto.randomUUID()))
              }
              className="liquid-pill min-h-8 rounded-full px-3 text-[11px] font-bold cursor-pointer"
            >
              {lang === "fa" ? "تولید جدید" : "Regenerate"}
            </button>
            <CopyBtn
              text={uuids.join("\n")}
              id="all_uuid"
              copiedKey={copiedKey}
              onCopy={copyText}
              label="Copy All"
            />
          </div>
        </div>
        <div dir="ltr" className="flex flex-col gap-1.5">
          {uuids.map((u) => (
            <div
              key={u}
              className="flex items-center justify-between rounded-xl bg-black/20 px-3 py-1.5 font-mono text-xs"
            >
              <span>{u}</span>
              <CopyBtn
                text={u}
                id={u}
                copiedKey={copiedKey}
                onCopy={copyText}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Secure Password */}
      <div className="rounded-2xl border border-white/12 bg-white/5 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-extrabold">
            {lang === "fa"
              ? `رمز عبور امن (${formatDigits(pwLen, "fa")} کاراکتر)`
              : `Secure Password (${pwLen} chars)`}
          </span>
          <input
            type="range"
            min={8}
            max={48}
            value={pwLen}
            onChange={(e) => {
              const l = Number(e.target.value);
              setPwLen(l);
              setPassword(genPassword(l));
            }}
            style={{ accentColor: "var(--lg-accent)" }}
          />
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xl bg-black/20 px-3 py-2">
          <span dir="ltr" className="truncate font-mono text-xs font-bold text-emerald-300">
            {password}
          </span>
          <div className="flex shrink-0 gap-1.5">
            <button
              type="button"
              onClick={() => setPassword(genPassword(pwLen))}
              className="liquid-pill min-h-8 rounded-full px-2.5 text-[11px] font-bold cursor-pointer"
            >
              ↻
            </button>
            <CopyBtn
              text={password}
              id="pw_copy"
              copiedKey={copiedKey}
              onCopy={copyText}
            />
          </div>
        </div>
      </div>

      {/* 256-bit JWT/API Hex Secret */}
      <div className="rounded-2xl border border-white/12 bg-white/5 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-extrabold">
            256-bit Secret Key (JWT / API)
          </span>
          <button
            type="button"
            onClick={() => setSecret(genHexSecret(32))}
            className="liquid-pill min-h-8 rounded-full px-3 text-[11px] font-bold cursor-pointer"
          >
            {lang === "fa" ? "تولید جدید" : "New Key"}
          </button>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xl bg-black/20 px-3 py-2">
          <span dir="ltr" className="truncate font-mono text-xs text-amber-200">
            {secret}
          </span>
          <CopyBtn
            text={secret}
            id="sec_copy"
            copiedKey={copiedKey}
            onCopy={copyText}
          />
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   8. TEXT / CODE DIFF CHECKER
   ========================================================= */
function DiffToolPane({ lang }: { lang: "fa" | "en" }) {
  const [oldText, setOldText] = useState(
    'const port = 3000;\nconst env = "dev";\nconsole.log(port);'
  );
  const [newText, setNewText] = useState(
    'const port = 8080;\nconst env = "production";\nconst tls = true;\nconsole.log(port);'
  );

  const lines = useMemo(
    () => computeLineDiff(oldText, newText),
    [oldText, newText]
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <textarea
          rows={6}
          dir="ltr"
          value={oldText}
          onChange={(e) => setOldText(e.target.value)}
          placeholder={lang === "fa" ? "متن قبلی..." : "Original text..."}
          className="liquid-input glass-scroll rounded-2xl p-3 font-mono text-xs outline-none"
        />
        <textarea
          rows={6}
          dir="ltr"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder={lang === "fa" ? "متن جدید..." : "Modified text..."}
          className="liquid-input glass-scroll rounded-2xl p-3 font-mono text-xs outline-none"
        />
      </div>

      <div
        dir="ltr"
        className="liquid-input glass-scroll max-h-64 overflow-auto rounded-2xl p-2 font-mono text-xs"
      >
        {lines.map((ln, idx) => (
          <div
            key={idx}
            className={cn(
              "flex gap-3 rounded px-2 py-0.5 whitespace-pre-wrap",
              ln.type === "added" && "bg-emerald-500/20 text-emerald-200",
              ln.type === "removed" && "bg-rose-500/20 text-rose-200",
              ln.type === "same" && "text-glass-muted"
            )}
          >
            <span className="w-4 shrink-0 select-none font-bold">
              {ln.type === "added" ? "+" : ln.type === "removed" ? "-" : " "}
            </span>
            <span>{ln.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =========================================================
   9. CRON EXPRESSION PARSER & NEXT 5 RUNS
   ========================================================= */
function CronToolPane({
  lang,
  input,
  setInput,
}: {
  lang: "fa" | "en";
  input: string;
  setInput: (v: string) => void;
}) {
  const presets = [
    { label: lang === "fa" ? "هر ۵ دقیقه" : "Every 5m", expr: "*/5 * * * *" },
    { label: lang === "fa" ? "ساعت کاری" : "Work Hours", expr: "*/15 9-17 * * 1-5" },
    { label: lang === "fa" ? "نیمه‌شب روزانه" : "Daily Midnight", expr: "0 0 * * *" },
    { label: lang === "fa" ? "شنبه‌ها ۹ صبح" : "Sat 9 AM", expr: "0 9 * * 6" },
  ];

  const runs = useMemo(() => getNextCronRuns(input, 5), [input]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button
            key={p.expr}
            type="button"
            onClick={() => setInput(p.expr)}
            className="liquid-pill min-h-8 rounded-full px-3 text-[11px] font-bold cursor-pointer"
          >
            {p.label}
          </button>
        ))}
      </div>

      <input
        type="text"
        dir="ltr"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        className="liquid-input h-12 w-full rounded-2xl px-4 text-center font-mono text-base font-bold tracking-widest outline-none"
      />

      <div dir="ltr" className="grid grid-cols-5 gap-1 text-center text-[10px] text-glass-muted">
        <span>MIN (0-59)</span>
        <span>HOUR (0-23)</span>
        <span>DOM (1-31)</span>
        <span>MON (1-12)</span>
        <span>DOW (0-6)</span>
      </div>

      {runs ? (
        <div className="flex flex-col gap-1.5 rounded-2xl border border-white/12 bg-white/5 p-4">
          <div className="mb-1 text-xs font-extrabold text-glass-secondary">
            {lang === "fa" ? "۵ زمان اجرای بعدی:" : "Next 5 Scheduled Runs:"}
          </div>
          {runs.map((dt, idx) => {
            const tr = dateToTriple(dt);
            return (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/15 px-3 py-2 text-xs"
              >
                <span className="font-bold text-glass-primary">
                  {formatDigits(tr.jalali.jd, lang)}{" "}
                  {JALALI_MONTHS_FA[tr.jalali.jm - 1]}{" "}
                  {formatDigits(tr.jalali.jy, lang)} —{" "}
                  {dt.toLocaleTimeString()}
                </span>
                <span dir="ltr" className="font-mono text-[11px] text-glass-muted">
                  {dt.toISOString().slice(0, 16).replace("T", " ")} UTC
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {lang === "fa"
            ? "عبارت Cron نامعتبر است (۵ بخش با فاصله وارد کنید)"
            : "Invalid 5-field Cron expression"}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   10. COLOR CONVERTER & WCAG CONTRAST
   ========================================================= */
function ColorToolPane({
  lang,
  hex,
  setHex,
  copiedKey,
  copyText,
}: {
  lang: "fa" | "en";
  hex: string;
  setHex: (v: string) => void;
  copiedKey: string | null;
  copyText: (t: string, k: string) => void;
}) {
  const rgb = hexToRgb(hex) || { r: 96, g: 165, b: 250 };
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const ratioWhite = getContrastRatio(rgb, { r: 255, g: 255, b: 255 });
  const ratioDark = getContrastRatio(rgb, { r: 15, g: 23, b: 42 });

  const rgbStr = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  const hslStr = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <input
          type="color"
          value={hex.startsWith("#") && hex.length === 7 ? hex : "#60a5fa"}
          onChange={(e) => setHex(e.target.value)}
          className="h-14 w-16 cursor-pointer rounded-2xl border border-white/25 bg-transparent p-1"
        />
        <input
          type="text"
          dir="ltr"
          value={hex}
          onChange={(e) => setHex(e.target.value)}
          className="liquid-input h-12 flex-1 rounded-2xl px-4 font-mono text-sm font-bold outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {[
          { k: "HEX", v: hex.toUpperCase() },
          { k: "RGB", v: rgbStr },
          { k: "HSL", v: hslStr },
        ].map((item) => (
          <div
            key={item.k}
            className="flex items-center justify-between rounded-2xl border border-white/12 bg-white/5 p-3"
          >
            <div>
              <div className="text-[10px] font-bold text-glass-muted">
                {item.k}
              </div>
              <div dir="ltr" className="font-mono text-xs font-bold">
                {item.v}
              </div>
            </div>
            <CopyBtn
              text={item.v}
              id={`col_${item.k}`}
              copiedKey={copiedKey}
              onCopy={copyText}
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div
          style={{ backgroundColor: rgbStr }}
          className="flex items-center justify-between rounded-2xl p-4 text-white shadow-lg"
        >
          <span className="text-sm font-extrabold">
            {lang === "fa" ? "متن سفید روی رنگ" : "White text sample"}
          </span>
          <span className="rounded-full bg-black/40 px-2.5 py-0.5 font-mono text-xs font-bold">
            {ratioWhite}:1 {ratioWhite >= 4.5 ? "AA ✓" : "Fail"}
          </span>
        </div>

        <div
          style={{ backgroundColor: rgbStr }}
          className="flex items-center justify-between rounded-2xl p-4 text-slate-950 shadow-lg"
        >
          <span className="text-sm font-extrabold">
            {lang === "fa" ? "متن تیره روی رنگ" : "Dark text sample"}
          </span>
          <span className="rounded-full bg-white/60 px-2.5 py-0.5 font-mono text-xs font-bold">
            {ratioDark}:1 {ratioDark >= 4.5 ? "AA ✓" : "Fail"}
          </span>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   11. NUMBER BASES & BYTE SIZE CONVERTER
   ========================================================= */
function BasesToolPane({
  lang,
  copiedKey,
  copyText,
}: {
  lang: "fa" | "en";
  copiedKey: string | null;
  copyText: (t: string, k: string) => void;
}) {
  const [dec, setDec] = useState("255");
  const [bytesMb, setBytesMb] = useState("100");

  const num = /^\d+$/.test(dec.trim()) ? BigInt(dec.trim()) : null;
  const mb = parseFloat(bytesMb) || 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-white/5 p-4">
        <label className="text-xs font-extrabold">
          {lang === "fa" ? "عدد ده‌دهی (Decimal)" : "Decimal Number"}
        </label>
        <input
          type="text"
          dir="ltr"
          value={dec}
          onChange={(e) => setDec(e.target.value)}
          className="liquid-input h-11 rounded-2xl px-3.5 font-mono text-sm outline-none"
        />

        {num !== null && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              { k: "HEX (16)", v: `0x${num.toString(16).toUpperCase()}` },
              { k: "BIN (2)", v: num.toString(2) },
              { k: "OCT (8)", v: num.toString(8) },
            ].map((b) => (
              <div
                key={b.k}
                className="flex items-center justify-between gap-2 rounded-xl bg-black/20 p-2.5"
              >
                <div className="min-w-0">
                  <div className="text-[10px] text-glass-muted">{b.k}</div>
                  <div dir="ltr" className="truncate font-mono text-xs font-bold">
                    {b.v}
                  </div>
                </div>
                <CopyBtn
                  text={b.v}
                  id={`base_${b.k}`}
                  copiedKey={copiedKey}
                  onCopy={copyText}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-white/5 p-4">
        <label className="text-xs font-extrabold">
          {lang === "fa" ? "تبدیل حجم داده (بر حسب MB)" : "Data Size Converter (MB)"}
        </label>
        <input
          type="number"
          dir="ltr"
          value={bytesMb}
          onChange={(e) => setBytesMb(e.target.value)}
          className="liquid-input h-11 rounded-2xl px-3.5 font-mono text-sm outline-none"
        />
        <div dir="ltr" className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
          <div className="rounded-xl bg-black/20 p-2.5">
            <div className="text-[10px] text-glass-muted">Bytes</div>
            <div className="font-bold">{Math.round(mb * 1024 * 1024).toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-black/20 p-2.5">
            <div className="text-[10px] text-glass-muted">KB</div>
            <div className="font-bold">{(mb * 1024).toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-black/20 p-2.5">
            <div className="text-[10px] text-glass-muted">GB</div>
            <div className="font-bold">{(mb / 1024).toFixed(4)}</div>
          </div>
          <div className="rounded-xl bg-black/20 p-2.5">
            <div className="text-[10px] text-glass-muted">Megabits</div>
            <div className="font-bold">{(mb * 8).toLocaleString()}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   12. PERSISTENT DEV SCRATCHPAD & HTTP STATUS CODES
   ========================================================= */
function ScratchpadAndHttpPane({
  lang,
  copiedKey,
  copyText,
}: {
  lang: "fa" | "en";
  copiedKey: string | null;
  copyText: (t: string, k: string) => void;
}) {
  const [pad, setPad] = useState(
    () => localStorage.getItem("lg_dev_scratchpad") || ""
  );
  const [httpQ, setHttpQ] = useState("");

  useEffect(() => {
    localStorage.setItem("lg_dev_scratchpad", pad);
  }, [pad]);

  const filteredHttp = HTTP_CODES.filter(
    (h) =>
      String(h.code).includes(httpQ.trim()) ||
      h.name.toLowerCase().includes(httpQ.trim().toLowerCase()) ||
      h.descFa.includes(httpQ.trim())
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-glass-secondary">
            {lang === "fa"
              ? "چرک‌نویس کد (ذخیره خودکار دائمی)"
              : "Developer Scratchpad (Auto-saved)"}
          </span>
          <CopyBtn
            text={pad}
            id="pad_copy"
            copiedKey={copiedKey}
            onCopy={copyText}
            label={lang === "fa" ? "کپی" : "Copy"}
          />
        </div>
        <textarea
          rows={6}
          dir="auto"
          value={pad}
          onChange={(e) => setPad(e.target.value)}
          placeholder={
            lang === "fa"
              ? "کوئری SQL، دستور curl یا یادداشت سریع فنی..."
              : "Quick SQL, curl command, env snippet..."
          }
          className="liquid-input glass-scroll w-full rounded-2xl p-3.5 font-mono text-xs outline-none"
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-glass-secondary">
            {lang === "fa" ? "مرجع سریع کدهای HTTP" : "HTTP Status Codes"}
          </span>
          <input
            type="text"
            value={httpQ}
            onChange={(e) => setHttpQ(e.target.value)}
            placeholder="404, 429, 502..."
            className="liquid-input h-9 w-40 rounded-full px-3 text-xs outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {filteredHttp.map((h) => (
            <div
              key={h.code}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "rounded-lg px-2 py-0.5 font-mono text-[11px] font-extrabold",
                    h.code < 300
                      ? "bg-emerald-500/20 text-emerald-300"
                      : h.code < 400
                        ? "bg-sky-500/20 text-sky-300"
                        : h.code < 500
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-rose-500/20 text-rose-300"
                  )}
                >
                  {h.code}
                </span>
                <span className="font-bold text-glass-primary">{h.name}</span>
              </div>
              <span className="truncate text-[11px] text-glass-muted">
                {lang === "fa" ? h.descFa : h.descEn}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
