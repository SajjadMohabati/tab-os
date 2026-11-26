// TabOS - Manifest V3 Background Service Worker
// Discovers & downloads the highest-resolution icon available for any URL (CORS-free)

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "FETCH_HD_ICON" && message?.url) {
    discoverBestIconDataUrl(message.url)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true; // keep channel open for async response
  }
  return false;
});

function parseSizeValue(sizesAttr) {
  if (!sizesAttr) return 0;
  if (sizesAttr.toLowerCase() === "any") return 512;
  const parts = sizesAttr.split(/\s+/);
  let maxDim = 0;
  for (const part of parts) {
    const m = part.match(/(\d+)[x×](\d+)/i);
    if (m) {
      maxDim = Math.max(maxDim, parseInt(m[1], 10), parseInt(m[2], 10));
    }
  }
  return maxDim;
}

const ALLOWED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/x-icon",
  "image/vnd.microsoft.icon",
  "image/svg+xml",
  "image/avif",
]);

async function fetchAsDataUrl(targetUrl, timeoutMs = 4500) {
  const parsed = new URL(targetUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      credentials: "omit",
      cache: "force-cache",
    });
    if (!res.ok) return null;
    const rawType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (
      !ALLOWED_IMAGE_MIMES.has(rawType) &&
      !targetUrl.toLowerCase().endsWith(".ico") &&
      !targetUrl.toLowerCase().endsWith(".png")
    ) {
      return null;
    }
    const blob = await res.blob();
    if (!blob || blob.size < 64 || blob.size > 1_500_000) return null;
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const mime = ALLOWED_IMAGE_MIMES.has(rawType) ? rawType : "image/png";
    return {
      dataUrl: `data:${mime};base64,${btoa(binary)}`,
      byteSize: blob.size,
      isSvg: mime === "image/svg+xml",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function discoverBestIconDataUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { dataUrl: null, pageTitle: "" };
  }
  const origin = parsed.origin;
  const hostname = parsed.hostname;
  const candidates = [];
  let pageTitle = "";

  // 1. Try parsing the page HTML head for SVG, apple-touch-icon, or high-res PNG icons
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
    const res = await fetch(origin, {
      signal: controller.signal,
      credentials: "omit",
    });
    clearTimeout(timer);
    if (res.ok) {
      const html = (await res.text()).slice(0, 120000);
      const titleMatch = html.match(/<title[^>]*>([^<]{1,180})<\/title>/i);
      if (titleMatch) {
        pageTitle = titleMatch[1].trim();
      }
      const linkRegex = /<link\b[^>]*>/gi;
      let match;
      while ((match = linkRegex.exec(html)) !== null) {
        const tag = match[0];
        const relMatch = tag.match(/\brel\s*=\s*["']([^"']+)["']/i);
        const hrefMatch = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i);
        if (!relMatch || !hrefMatch) continue;
        const rel = relMatch[1].toLowerCase();
        if (!rel.includes("icon")) continue;

        const sizesMatch = tag.match(/\bsizes\s*=\s*["']([^"']+)["']/i);
        const typeMatch = tag.match(/\btype\s*=\s*["']([^"']+)["']/i);
        const href = hrefMatch[1];
        try {
          const resolved = new URL(href, origin).href;
          let priority = parseSizeValue(sizesMatch ? sizesMatch[1] : "");
          if (
            (typeMatch && typeMatch[1].includes("svg")) ||
            resolved.toLowerCase().endsWith(".svg")
          ) {
            priority = 1000;
          } else if (rel.includes("apple-touch-icon") && priority === 0) {
            priority = 180;
          } else if (priority === 0) {
            priority = 64;
          }
          candidates.push({ url: resolved, priority });
        } catch {
          // ignore malformed href
        }
      }
    }
  } catch {
    // fallback to standard high-res paths & icon providers
  }

  // 2. Standard high-resolution conventions & HD aggregators
  candidates.push(
    { url: `${origin}/apple-touch-icon.png`, priority: 175 },
    { url: `https://icon.horse/icon/${hostname}`, priority: 160 },
    {
      url: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=256`,
      priority: 150,
    },
    { url: `https://icons.duckduckgo.com/ip3/${hostname}.ico`, priority: 90 },
    { url: `${origin}/favicon.ico`, priority: 50 }
  );

  candidates.sort((a, b) => b.priority - a.priority);

  // Deduplicate URLs
  const seen = new Set();
  const unique = candidates.filter((c) => {
    if (seen.has(c.url)) return false;
    seen.add(c.url);
    return true;
  });

  // Try top candidates in small batches and pick best crisp result
  for (const candidate of unique.slice(0, 6)) {
    const fetched = await fetchAsDataUrl(candidate.url);
    if (fetched && (fetched.isSvg || fetched.byteSize > 450)) {
      return {
        dataUrl: fetched.dataUrl,
        sourceUrl: candidate.url,
        pageTitle,
      };
    }
  }

  return { dataUrl: null, pageTitle };
}
