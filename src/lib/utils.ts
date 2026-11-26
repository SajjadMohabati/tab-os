import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatDigits(input: string | number, lang: "fa" | "en"): string {
  return lang === "fa" ? toPersianDigits(input) : String(input);
}

const SAFE_URL_PROTOCOLS = new Set([
  "http:",
  "https:",
  "chrome:",
  "chrome-extension:",
  "edge:",
  "brave:",
  "mailto:",
]);

export function isSafeNavigationUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  return isSafeNavigationUrl(candidate) ? candidate : "";
}

export function extractDomain(url?: string): string {
  if (!url) return "";
  try {
    const parsed = new URL(normalizeUrl(url));
    return parsed.hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

export function deriveTitleFromUrl(url: string): string {
  const domain = extractDomain(url);
  if (!domain) return url;
  const parts = domain.split(".");
  const main = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  return main.charAt(0).toUpperCase() + main.slice(1);
}

export function formatRelativeTime(timestamp: number, lang: "fa" | "en"): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) {
    return lang === "fa" ? "همین الان" : "Just now";
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return lang === "fa"
      ? `${toPersianDigits(diffMin)} دقیقه پیش`
      : `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return lang === "fa"
      ? `${toPersianDigits(diffHr)} ساعت پیش`
      : `${diffHr}h ago`;
  }
  const diffDay = Math.floor(diffHr / 24);
  return lang === "fa"
    ? `${toPersianDigits(diffDay)} روز پیش`
    : `${diffDay}d ago`;
}

export function uid(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}
