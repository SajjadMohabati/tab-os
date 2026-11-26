import { extractDomain, normalizeUrl } from "./utils";

export interface GlassPreset {
  id: string;
  labelFa: string;
  labelEn: string;
  gradient: string;
  glow: string;
  iconName:
    | "Sparkles"
    | "Code2"
    | "Globe"
    | "Cpu"
    | "Play"
    | "FileText"
    | "Music"
    | "Cloud"
    | "Terminal"
    | "ShoppingBag"
    | "Palette"
    | "Mail"
    | "Server"
    | "Wallet"
    | "Gamepad2"
    | "Compass";
}

export const GLASS_ICON_PRESETS: GlassPreset[] = [
  {
    id: "sapphire-globe",
    labelFa: "گوی یاقوتی",
    labelEn: "Sapphire Globe",
    gradient: "linear-gradient(135deg, #38bdf8 0%, #2563eb 55%, #1e1b4b 100%)",
    glow: "rgba(56, 189, 248, 0.45)",
    iconName: "Globe",
  },
  {
    id: "aurora-code",
    labelFa: "کدنویسی نئون",
    labelEn: "Aurora Code",
    gradient: "linear-gradient(135deg, #2dd4bf 0%, #0ea5e9 50%, #4338ca 100%)",
    glow: "rgba(45, 212, 191, 0.45)",
    iconName: "Code2",
  },
  {
    id: "violet-ai",
    labelFa: "هوش مصنوعی",
    labelEn: "Violet AI",
    gradient: "linear-gradient(135deg, #e879f9 0%, #8b5cf6 52%, #312e81 100%)",
    glow: "rgba(192, 132, 252, 0.5)",
    iconName: "Sparkles",
  },
  {
    id: "fuchsia-design",
    labelFa: "طراحی و هنر",
    labelEn: "Studio Design",
    gradient: "linear-gradient(135deg, #fb7185 0%, #d946ef 55%, #581c87 100%)",
    glow: "rgba(244, 114, 182, 0.45)",
    iconName: "Palette",
  },
  {
    id: "coral-video",
    labelFa: "ویدیو و استریم",
    labelEn: "Coral Stream",
    gradient: "linear-gradient(135deg, #fb923c 0%, #ef4444 55%, #7f1d1d 100%)",
    glow: "rgba(248, 113, 113, 0.45)",
    iconName: "Play",
  },
  {
    id: "emerald-finance",
    labelFa: "مالی و صرافی",
    labelEn: "Emerald Vault",
    gradient: "linear-gradient(135deg, #4ade80 0%, #10b981 52%, #064e3b 100%)",
    glow: "rgba(52, 211, 153, 0.45)",
    iconName: "Wallet",
  },
  {
    id: "amber-docs",
    labelFa: "اسناد و یادداشت",
    labelEn: "Amber Docs",
    gradient: "linear-gradient(135deg, #fde047 0%, #f59e0b 55%, #78350f 100%)",
    glow: "rgba(251, 191, 36, 0.45)",
    iconName: "FileText",
  },
  {
    id: "indigo-terminal",
    labelFa: "ترمینال و دوآپس",
    labelEn: "DevOps Terminal",
    gradient: "linear-gradient(135deg, #818cf8 0%, #4f46e5 52%, #0f172a 100%)",
    glow: "rgba(129, 140, 248, 0.45)",
    iconName: "Terminal",
  },
  {
    id: "slate-server",
    labelFa: "سرور و لوکال‌هاست",
    labelEn: "Local Server",
    gradient: "linear-gradient(135deg, #67e8f9 0%, #0891b2 52%, #164e63 100%)",
    glow: "rgba(34, 211, 238, 0.45)",
    iconName: "Server",
  },
  {
    id: "sky-mail",
    labelFa: "ایمیل و پیام",
    labelEn: "Crystal Mail",
    gradient: "linear-gradient(135deg, #7dd3fc 0%, #0284c7 55%, #0c4a6e 100%)",
    glow: "rgba(56, 189, 248, 0.45)",
    iconName: "Mail",
  },
  {
    id: "rose-music",
    labelFa: "موسیقی و پادکست",
    labelEn: "Rose Audio",
    gradient: "linear-gradient(135deg, #fda4af 0%, #e11d48 55%, #881337 100%)",
    glow: "rgba(251, 113, 133, 0.45)",
    iconName: "Music",
  },
  {
    id: "teal-shop",
    labelFa: "فروشگاه",
    labelEn: "Teal Market",
    gradient: "linear-gradient(135deg, #5eead4 0%, #0d9488 55%, #134e4a 100%)",
    glow: "rgba(45, 212, 191, 0.45)",
    iconName: "ShoppingBag",
  },
  {
    id: "cyan-cloud",
    labelFa: "فضای ابری",
    labelEn: "Cloud Drive",
    gradient: "linear-gradient(135deg, #a5f3fc 0%, #06b6d4 52%, #1e3a8a 100%)",
    glow: "rgba(34, 211, 238, 0.45)",
    iconName: "Cloud",
  },
  {
    id: "lime-game",
    labelFa: "سرگرمی و بازی",
    labelEn: "Neon Arcade",
    gradient: "linear-gradient(135deg, #bef264 0%, #65a30d 55%, #1a2e05 100%)",
    glow: "rgba(163, 230, 53, 0.45)",
    iconName: "Gamepad2",
  },
];

export function resolveSmartPreset(url?: string, explicitPreset?: string): GlassPreset {
  if (explicitPreset && explicitPreset !== "auto") {
    const found = GLASS_ICON_PRESETS.find((p) => p.id === explicitPreset);
    if (found) return found;
  }

  const lower = (url || "").toLowerCase();
  if (
    lower.includes("localhost") ||
    lower.includes("127.0.0.1") ||
    lower.includes("192.168.") ||
    lower.includes(":3000") ||
    lower.includes(":8080")
  ) {
    return GLASS_ICON_PRESETS.find((p) => p.id === "slate-server")!;
  }
  if (
    lower.includes("github") ||
    lower.includes("gitlab") ||
    lower.includes("stackoverflow") ||
    lower.includes("npm") ||
    lower.includes("vercel")
  ) {
    return GLASS_ICON_PRESETS.find((p) => p.id === "aurora-code")!;
  }
  if (
    lower.includes("chatgpt") ||
    lower.includes("openai") ||
    lower.includes("claude") ||
    lower.includes("gemini") ||
    lower.includes("huggingface") ||
    lower.includes("perplexity")
  ) {
    return GLASS_ICON_PRESETS.find((p) => p.id === "violet-ai")!;
  }
  if (
    lower.includes("figma") ||
    lower.includes("dribbble") ||
    lower.includes("behance") ||
    lower.includes("canva")
  ) {
    return GLASS_ICON_PRESETS.find((p) => p.id === "fuchsia-design")!;
  }
  if (
    lower.includes("youtube") ||
    lower.includes("aparat") ||
    lower.includes("twitch") ||
    lower.includes("netflix")
  ) {
    return GLASS_ICON_PRESETS.find((p) => p.id === "coral-video")!;
  }
  if (
    lower.includes("docs") ||
    lower.includes("notion") ||
    lower.includes("wikipedia") ||
    lower.includes("medium")
  ) {
    return GLASS_ICON_PRESETS.find((p) => p.id === "amber-docs")!;
  }
  if (
    lower.includes("mail") ||
    lower.includes("gmail") ||
    lower.includes("telegram") ||
    lower.includes("slack")
  ) {
    return GLASS_ICON_PRESETS.find((p) => p.id === "sky-mail")!;
  }
  if (lower.includes("spotify") || lower.includes("soundcloud")) {
    return GLASS_ICON_PRESETS.find((p) => p.id === "rose-music")!;
  }
  if (
    lower.includes("digikala") ||
    lower.includes("amazon") ||
    lower.includes("shop")
  ) {
    return GLASS_ICON_PRESETS.find((p) => p.id === "teal-shop")!;
  }

  // Deterministic vibrant preset hash from domain
  let hash = 0;
  const domain = extractDomain(url);
  for (let i = 0; i < domain.length; i++) {
    hash = (hash * 31 + domain.charCodeAt(i)) >>> 0;
  }
  return GLASS_ICON_PRESETS[hash % GLASS_ICON_PRESETS.length];
}

function isLocalOrPrivateHost(hostname: string): boolean {
  if (!hostname) return true;
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    /^192\.168\./.test(hostname) ||
    /^10\./.test(hostname) ||
    !hostname.includes(".")
  ) {
    return true;
  }
  return false;
}

function probeImageResolution(
  src: string,
  timeoutMs = 3800
): Promise<{ src: string; width: number; dataUrl?: string } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    let settled = false;
    const finish = (val: { src: string; width: number; dataUrl?: string } | null) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };
    const timer = setTimeout(() => finish(null), timeoutMs);

    img.onload = () => {
      clearTimeout(timer);
      const w = img.naturalWidth || 0;
      const h = img.naturalHeight || 0;
      // Reject tiny 16x16 generic placeholder globes when probing HD endpoints
      if (w < 24 || h < 24) {
        finish(null);
        return;
      }
      try {
        const size = Math.min(256, Math.max(w, h));
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, size, size);
          const dataUrl = canvas.toDataURL("image/png");
          finish({ src, width: w, dataUrl });
          return;
        }
      } catch {
        // Canvas tainted if no CORS header; still usable as verified high-res URL
      }
      finish({ src, width: w });
    };

    img.onerror = () => {
      clearTimeout(timer);
      // Retry without crossOrigin if CORS blocked image load
      const fallbackImg = new Image();
      const t2 = setTimeout(() => finish(null), 2500);
      fallbackImg.onload = () => {
        clearTimeout(t2);
        const w = fallbackImg.naturalWidth || 0;
        if (w >= 32) {
          finish({ src, width: w });
        } else {
          finish(null);
        }
      };
      fallbackImg.onerror = () => {
        clearTimeout(t2);
        finish(null);
      };
      fallbackImg.src = src;
    };

    img.src = src;
  });
}

/**
 * Downloads the highest-resolution icon available for a bookmark URL.
 * Returns cached DataURL (or verified high-res URL) and optional discovered page title.
 */
export async function fetchHighestQualityIcon(
  rawUrl: string
): Promise<{ iconDataUrl?: string; pageTitle?: string }> {
  const fullUrl = normalizeUrl(rawUrl);
  if (!fullUrl) return {};

  let parsed: URL;
  try {
    parsed = new URL(fullUrl);
  } catch {
    return {};
  }

  if (isLocalOrPrivateHost(parsed.hostname)) {
    return {};
  }

  // 1. Ask Manifest V3 background service worker (CORS-free HTML + SVG + Apple Touch Icon scraper)
  const g = globalThis as unknown as {
    chrome?: {
      runtime?: {
        id?: string;
        lastError?: { message?: string };
        getURL?: (path: string) => string;
        sendMessage?: (
          msg: unknown,
          cb: (resp?: { ok?: boolean; dataUrl?: string; pageTitle?: string }) => void
        ) => void;
      };
    };
  };

  if (g.chrome?.runtime?.id && g.chrome.runtime.sendMessage) {
    try {
      const bgRes = await new Promise<{
        ok?: boolean;
        dataUrl?: string;
        pageTitle?: string;
      } | null>((resolve) => {
        const timer = setTimeout(() => resolve(null), 5000);
        g.chrome!.runtime!.sendMessage!(
          { type: "FETCH_HD_ICON", url: fullUrl },
          (resp) => {
            clearTimeout(timer);
            // Access lastError so Chrome never logs Unchecked runtime.lastError
            if (g.chrome?.runtime?.lastError) {
              resolve(null);
              return;
            }
            resolve(resp || null);
          }
        );
      });
      if (bgRes?.ok && bgRes.dataUrl) {
        return {
          iconDataUrl: bgRes.dataUrl,
          pageTitle: bgRes.pageTitle,
        };
      }
    } catch {
      // Fallback to direct probes below
    }
  }

  // 2. Client-side parallel high-res probes: pick highest pixel dimension
  const domain = parsed.hostname;
  const candidates: string[] = [
    `${parsed.origin}/apple-touch-icon.png`,
    `https://icon.horse/icon/${domain}`,
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=256`,
  ];

  if (g.chrome?.runtime?.id && g.chrome.runtime.getURL) {
    const faviconApi = new URL(g.chrome.runtime.getURL("/_favicon/"));
    faviconApi.searchParams.set("pageUrl", fullUrl);
    faviconApi.searchParams.set("size", "128");
    candidates.push(faviconApi.toString());
  }

  const results = await Promise.all(
    candidates.map((c) => probeImageResolution(c))
  );
  const valid = results.filter(
    (r): r is { src: string; width: number; dataUrl?: string } => r !== null
  );

  if (valid.length === 0) {
    return {};
  }

  valid.sort((a, b) => b.width - a.width);
  const best = valid[0];
  return {
    iconDataUrl: best.dataUrl || best.src,
  };
}
