import type { SearchEngineItem } from "../types";
import { isSafeNavigationUrl } from "./utils";

export const BUILTIN_SEARCH_ENGINES: SearchEngineItem[] = [
  // =========================================================
  // 1. AI ASSISTANTS (Real English Brand Names & Direct Prompt)
  // =========================================================
  {
    id: "ai_chatgpt",
    name: "ChatGPT",
    category: "ai",
    urlTemplate: "https://chatgpt.com/?q=%s",
    badge: "GPT",
    color: "#10a37f",
  },
  {
    id: "ai_claude",
    name: "Claude",
    category: "ai",
    urlTemplate: "https://claude.ai/new?q=%s",
    badge: "CL",
    color: "#d97757",
  },
  {
    id: "ai_perplexity",
    name: "Perplexity",
    category: "ai",
    urlTemplate: "https://www.perplexity.ai/search?q=%s",
    badge: "PX",
    color: "#22d3ee",
  },
  {
    id: "ai_gemini",
    name: "Gemini",
    category: "ai",
    urlTemplate: "https://www.google.com/search?udm=50&q=%s",
    badge: "GM",
    color: "#60a5fa",
  },
  {
    id: "ai_grok",
    name: "Grok",
    category: "ai",
    urlTemplate: "https://grok.com/?q=%s",
    badge: "GK",
    color: "#e2e8f0",
  },
  {
    id: "ai_deepseek",
    name: "DeepSeek",
    category: "ai",
    urlTemplate: "https://chat.deepseek.com/?q=%s",
    badge: "DS",
    color: "#4f86f7",
  },
  {
    id: "ai_copilot",
    name: "Copilot",
    category: "ai",
    urlTemplate: "https://copilot.microsoft.com/?q=%s",
    badge: "CP",
    color: "#38bdf8",
  },
  {
    id: "ai_phind",
    name: "Phind",
    category: "ai",
    urlTemplate: "https://www.phind.com/search?q=%s",
    badge: "PH",
    color: "#34d399",
  },
  {
    id: "ai_you",
    name: "You.com",
    category: "ai",
    urlTemplate: "https://you.com/search?q=%s&tbm=youchat",
    badge: "Y",
    color: "#a78bfa",
  },

  // =========================================================
  // 2. GLOBAL SEARCH ENGINES (Pure Search Only)
  // =========================================================
  {
    id: "eng_google",
    name: "Google",
    category: "global",
    urlTemplate: "https://www.google.com/search?q=%s",
    badge: "G",
    color: "#4285f4",
  },
  {
    id: "eng_ddg",
    name: "DuckDuckGo",
    category: "global",
    urlTemplate: "https://duckduckgo.com/?q=%s",
    badge: "DDG",
    color: "#de5833",
  },
  {
    id: "eng_brave",
    name: "Brave Search",
    category: "global",
    urlTemplate: "https://search.brave.com/search?q=%s",
    badge: "BR",
    color: "#fb542b",
  },
  {
    id: "eng_bing",
    name: "Bing",
    category: "global",
    urlTemplate: "https://www.bing.com/search?q=%s",
    badge: "B",
    color: "#0ea5e9",
  },
  {
    id: "eng_yandex",
    name: "Yandex",
    category: "global",
    urlTemplate: "https://yandex.com/search/?text=%s",
    badge: "Y",
    color: "#ef4444",
  },
  {
    id: "eng_startpage",
    name: "Startpage",
    category: "global",
    urlTemplate: "https://www.startpage.com/sp/search?query=%s",
    badge: "SP",
    color: "#6366f1",
  },

  // =========================================================
  // 3. IRANIAN SEARCH ENGINES
  // =========================================================
  {
    id: "ir_zarebin",
    name: "Zarebin",
    category: "iranian",
    urlTemplate: "https://zarebin.ir/search?q=%s",
    badge: "Z",
    color: "#38bdf8",
  },
  {
    id: "ir_gerdoo",
    name: "Gerdoo",
    category: "iranian",
    urlTemplate: "https://gerdoo.me/search/?query=%s",
    badge: "G",
    color: "#a78bfa",
  },
  {
    id: "ir_aparat",
    name: "Aparat",
    category: "iranian",
    urlTemplate: "https://www.aparat.com/search/%s",
    badge: "A",
    color: "#ed145b",
  },
  {
    id: "ir_torob",
    name: "Torob",
    category: "iranian",
    urlTemplate: "https://torob.com/search/?query=%s",
    badge: "T",
    color: "#f43f5e",
  },
  {
    id: "ir_digikala",
    name: "Digikala",
    category: "iranian",
    urlTemplate: "https://www.digikala.com/search/?q=%s",
    badge: "D",
    color: "#ef394e",
  },
  {
    id: "ir_virgool",
    name: "Virgool",
    category: "iranian",
    urlTemplate: "https://virgool.io/search?q=%s",
    badge: "V",
    color: "#0ea5e9",
  },
];

export function buildSearchUrl(template: string, query: string): string | null {
  const encoded = encodeURIComponent(query.trim());
  const built = template.includes("%s")
    ? template.replace(/%s/g, encoded)
    : `${template}${encoded}`;
  return isSafeNavigationUrl(built) ? built : null;
}
