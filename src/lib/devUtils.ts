// 100% Local-First Offline Developer Utilities Engine
// Zero network calls, zero telemetry — safe for production JWTs, JSON, secrets & code

export type DevToolId =
  | "json"
  | "jwt"
  | "encoders"
  | "regex"
  | "timestamp"
  | "hash"
  | "generators"
  | "diff"
  | "cron"
  | "color"
  | "bases"
  | "scratchpad";

/* =========================================================
   SMART AUTO-DETECT (DevToys-style)
   ========================================================= */
export function smartDetectDevTool(raw: string): DevToolId | null {
  const s = raw.trim();
  if (!s) return null;
  // JWT: three base64url segments starting with eyJ
  if (/^eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(s)) {
    return "jwt";
  }
  // JSON object or array
  if ((s.startsWith("{") && s.endsWith("}")) || (s.startsWith("[") && s.endsWith("]"))) {
    try {
      JSON.parse(s);
      return "json";
    } catch {
      return "json";
    }
  }
  // Hex color
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s)) {
    return "color";
  }
  // Unix timestamp (10 or 13 digits)
  if (/^\d{10}$/.test(s) || /^\d{13}$/.test(s)) {
    return "timestamp";
  }
  // 5-part Cron expression
  if (/^([*\d/,-]+\s+){4}[*\d/,-]+$/.test(s)) {
    return "cron";
  }
  // URL-encoded or unicode escaped
  if (/%[0-9A-Fa-f]{2}/.test(s) || /\\u[0-9a-fA-F]{4}/.test(s)) {
    return "encoders";
  }
  return null;
}

/* =========================================================
   JSON -> TYPESCRIPT & YAML CONVERTERS
   ========================================================= */
export function jsonToTypeScript(value: unknown, rootName = "Root"): string {
  const interfaces: string[] = [];
  const seen = new Set<string>();

  const toPascal = (str: string) =>
    str
      .replace(/[^a-zA-Z0-9]+(.)/g, (_, c: string) => c.toUpperCase())
      .replace(/^[a-z]/, (c) => c.toUpperCase()) || "Item";

  const inferType = (val: unknown, nameHint: string): string => {
    if (val === null) return "null";
    if (Array.isArray(val)) {
      if (val.length === 0) return "unknown[]";
      const types = Array.from(
        new Set(val.slice(0, 10).map((item) => inferType(item, `${nameHint}Item`)))
      );
      return types.length === 1 ? `${types[0]}[]` : `(${types.join(" | ")})[]`;
    }
    if (typeof val === "object") {
      let ifaceName = toPascal(nameHint);
      if (seen.has(ifaceName)) {
        let n = 2;
        while (seen.has(`${ifaceName}${n}`)) n++;
        ifaceName = `${ifaceName}${n}`;
      }
      seen.add(ifaceName);

      const entries = Object.entries(val as Record<string, unknown>);
      const lines = entries.map(([k, v]) => {
        const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k)
          ? k
          : JSON.stringify(k);
        return `  ${safeKey}: ${inferType(v, k)};`;
      });
      interfaces.push(`export interface ${ifaceName} {\n${lines.join("\n")}\n}`);
      return ifaceName;
    }
    return typeof val;
  };

  const topType = inferType(value, rootName);
  if (interfaces.length === 0) {
    return `export type ${rootName} = ${topType};`;
  }
  return interfaces.reverse().join("\n\n");
}

export function jsonToYaml(value: unknown, indent = 0): string {
  const pad = "  ".repeat(indent);
  if (value === null) return "null";
  if (typeof value === "boolean" || typeof value === "number") {
    return String(value);
  }
  if (typeof value === "string") {
    if (
      value === "" ||
      /[:#\n{}[\],&*?|<>=!%@`]/.test(value) ||
      /^\s|\s$/.test(value)
    ) {
      return JSON.stringify(value);
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return value
      .map((item) => {
        if (item !== null && typeof item === "object") {
          const nested = jsonToYaml(item, indent + 1);
          return `${pad}-\n${nested}`;
        }
        return `${pad}- ${jsonToYaml(item, indent + 1)}`;
      })
      .join("\n");
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return "{}";
  return entries
    .map(([k, v]) => {
      if (v !== null && typeof v === "object") {
        const empty = Array.isArray(v)
          ? v.length === 0
          : Object.keys(v).length === 0;
        if (empty) return `${pad}${k}: ${Array.isArray(v) ? "[]" : "{}"}`;
        return `${pad}${k}:\n${jsonToYaml(v, indent + 1)}`;
      }
      return `${pad}${k}: ${jsonToYaml(v, indent + 1)}`;
    })
    .join("\n");
}

/* =========================================================
   OFFLINE JWT DECODER
   ========================================================= */
function base64UrlToUtf8(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  expMs?: number;
  iatMs?: number;
  isExpired?: boolean;
}

export function decodeJwtOffline(token: string): DecodedJwt | { error: string } {
  const cleaned = token.trim().replace(/^Bearer\s+/i, "");
  const parts = cleaned.split(".");
  if (parts.length < 2) {
    return { error: "Invalid JWT format (expected header.payload.signature)" };
  }
  try {
    const header = JSON.parse(base64UrlToUtf8(parts[0]));
    const payload = JSON.parse(base64UrlToUtf8(parts[1]));
    const expMs =
      typeof payload.exp === "number" ? payload.exp * 1000 : undefined;
    const iatMs =
      typeof payload.iat === "number" ? payload.iat * 1000 : undefined;
    return {
      header,
      payload,
      signature: parts[2] || "",
      expMs,
      iatMs,
      isExpired: expMs ? Date.now() > expMs : undefined,
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to decode JWT" };
  }
}

/* =========================================================
   ENCODERS / DECODERS (UTF-8 / PERSIAN SAFE)
   ========================================================= */
export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

export function base64ToUtf8(b64: string): string {
  const cleaned = b64.trim().replace(/-/g, "+").replace(/_/g, "/");
  const padded = cleaned + "=".repeat((4 - (cleaned.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function unescapeHtml(str: string): string {
  const named: Record<string, string> = {
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'",
    "&apos;": "'",
    "&nbsp;": " ",
  };
  return str
    .replace(
      /&(?:amp|lt|gt|quot|apos|nbsp|#39);/gi,
      (m) => named[m.toLowerCase()] ?? m
    )
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(parseInt(dec, 10))
    );
}

export function encodeUnicodeEscapes(str: string): string {
  return Array.from(str)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code > 127
        ? `\\u${code.toString(16).padStart(4, "0")}`
        : ch;
    })
    .join("");
}

export function decodeUnicodeEscapes(str: string): string {
  return str.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16))
  );
}

/* =========================================================
   HASHING (Web Crypto SHA-* + Pure JS MD5)
   ========================================================= */
export async function shaHash(
  algo: "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512",
  text: string
): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest(algo, data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function md5(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const msg = new Uint8Array(paddedLen);
  msg.set(bytes);
  msg[bytes.length] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(paddedLen - 8, bitLen >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000), true);

  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4,
    11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6,
    10, 15, 21,
  ];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) {
    K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
  }

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < paddedLen; offset += 64) {
    const M = new Uint32Array(16);
    for (let j = 0; j < 16; j++) {
      M[j] = view.getUint32(offset + j * 4, true);
    }
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((F << s[i]) | (F >>> (32 - s[i])))) >>> 0;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new DataView(new ArrayBuffer(16));
  out.setUint32(0, a0, true);
  out.setUint32(4, b0, true);
  out.setUint32(8, c0, true);
  out.setUint32(12, d0, true);
  return Array.from(new Uint8Array(out.buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/* =========================================================
   LINE DIFF ENGINE (LCS)
   ========================================================= */
export interface DiffLine {
  type: "same" | "added" | "removed";
  text: string;
  oldNum?: number;
  newNum?: number;
}

export function computeLineDiff(oldText: string, newText: string): DiffLine[] {
  const a = oldText.split(/\r?\n/);
  const b = newText.split(/\r?\n/);
  const m = a.length;
  const n = b.length;

  // Guard huge inputs gracefully
  if (m * n > 250_000) {
    const out: DiffLine[] = [];
    const maxLen = Math.max(m, n);
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) {
        out.push({ type: "same", text: a[i], oldNum: i + 1, newNum: i + 1 });
      } else {
        if (i < m) out.push({ type: "removed", text: a[i], oldNum: i + 1 });
        if (i < n) out.push({ type: "added", text: b[i], newNum: i + 1 });
      }
    }
    return out;
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        a[i] === b[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: "same", text: a[i], oldNum: i + 1, newNum: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: "removed", text: a[i], oldNum: i + 1 });
      i++;
    } else {
      result.push({ type: "added", text: b[j], newNum: j + 1 });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: "removed", text: a[i], oldNum: i + 1 });
    i++;
  }
  while (j < n) {
    result.push({ type: "added", text: b[j], newNum: j + 1 });
    j++;
  }
  return result;
}

/* =========================================================
   CRON EXPRESSION PARSER & NEXT 5 RUNS
   ========================================================= */
function expandCronField(
  field: string,
  min: number,
  max: number
): Set<number> | null {
  const out = new Set<number>();
  for (const part of field.split(",")) {
    const [rangePart, stepPart] = part.split("/");
    const step = stepPart ? parseInt(stepPart, 10) : 1;
    if (!step || step < 1) return null;

    if (rangePart === "*") {
      for (let v = min; v <= max; v += step) out.add(v);
    } else if (rangePart.includes("-")) {
      const [s, e] = rangePart.split("-").map((x) => parseInt(x, 10));
      if (isNaN(s) || isNaN(e) || s < min || e > max || s > e) return null;
      for (let v = s; v <= e; v += step) out.add(v);
    } else {
      const n = parseInt(rangePart, 10);
      if (isNaN(n) || n < min || n > max) return null;
      if (stepPart) {
        for (let v = n; v <= max; v += step) out.add(v);
      } else {
        out.add(n);
      }
    }
  }
  return out.size > 0 ? out : null;
}

export function getNextCronRuns(expr: string, count = 5): Date[] | null {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const mins = expandCronField(parts[0], 0, 59);
  const hours = expandCronField(parts[1], 0, 23);
  const doms = expandCronField(parts[2], 1, 31);
  const months = expandCronField(parts[3], 1, 12);
  const dows = expandCronField(parts[4], 0, 6);
  if (!mins || !hours || !doms || !months || !dows) return null;

  const runs: Date[] = [];
  const cursor = new Date();
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  const maxIterations = 60 * 24 * 60; // up to ~60 days scan
  for (let step = 0; step < maxIterations && runs.length < count; step++) {
    if (
      months.has(cursor.getMonth() + 1) &&
      doms.has(cursor.getDate()) &&
      dows.has(cursor.getDay()) &&
      hours.has(cursor.getHours()) &&
      mins.has(cursor.getMinutes())
    ) {
      runs.push(new Date(cursor.getTime()));
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  return runs;
}

/* =========================================================
   COLOR & WCAG CONTRAST UTILITIES
   ========================================================= */
export function hexToRgb(
  hex: string
): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b };
  }
  return null;
}

export function rgbToHsl(
  r: number,
  g: number,
  b: number
): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function relativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function getContrastRatio(
  rgb1: { r: number; g: number; b: number },
  rgb2: { r: number; g: number; b: number }
): number {
  const l1 = relativeLuminance(rgb1.r, rgb1.g, rgb1.b);
  const l2 = relativeLuminance(rgb2.r, rgb2.g, rgb2.b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}
