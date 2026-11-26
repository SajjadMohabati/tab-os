/**
 * Smart Offscreen Canvas Icon Backdrop Analyzer (macOS Dock Uniformity Engine)
 *
 * Inspects any icon image in < 1ms and determines:
 *  1. Does the icon already have its own full-bleed opaque background?
 *     -> If YES: render edge-to-edge (padding: 0) inside the uniform macOS squircle.
 *  2. Does the icon have transparent corners (e.g. Gemini star, ChatGPT swirl, Telegram circle)?
 *     -> If YES: measure average perceived luminance of its visible pixels:
 *        - Light/white glyph (e.g. ChatGPT white logo) -> Sleek Obsidian dark tile
 *        - Dark or colorful glyph (e.g. Gemini, GitHub, Telegram) -> Crisp Apple Ceramic White tile
 *     This guarantees zero color clash and 100% uniform macOS Dock visual harmony!
 */

export interface IconBackdropResult {
  hasBackground: boolean;
  backdrop: string;
}

const LIGHT_CERAMIC =
  "linear-gradient(180deg, #ffffff 0%, #edf1f7 100%)";
const DARK_OBSIDIAN =
  "linear-gradient(180deg, #23293a 0%, #10141f 100%)";

const cache = new Map<string, IconBackdropResult>();

export function getCachedIconBackdrop(src?: string): IconBackdropResult | null {
  if (!src) return null;
  return cache.get(src) || null;
}

export function analyzeIconBackdrop(src: string): Promise<IconBackdropResult> {
  const existing = cache.get(src);
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          const fallback: IconBackdropResult = {
            hasBackground: false,
            backdrop: LIGHT_CERAMIC,
          };
          cache.set(src, fallback);
          resolve(fallback);
          return;
        }

        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Check 4 corner regions (2px inset) to see if icon is already full-bleed opaque
        const cornerCoords = [
          [2, 2],
          [size - 3, 2],
          [2, size - 3],
          [size - 3, size - 3],
        ];
        let opaqueCorners = 0;
        for (const [cx, cy] of cornerCoords) {
          const a = data[(cy * size + cx) * 4 + 3];
          if (a >= 210) opaqueCorners += 1;
        }

        if (opaqueCorners === 4) {
          const res: IconBackdropResult = {
            hasBackground: true,
            backdrop: "transparent",
          };
          cache.set(src, res);
          resolve(res);
          return;
        }

        // Transparent/floating icon: compute average perceived luminance of visible pixels
        let lumSum = 0;
        let visibleCount = 0;
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a > 80) {
            const lum =
              0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            lumSum += lum;
            visibleCount += 1;
          }
        }

        const avgLum = visibleCount > 0 ? lumSum / visibleCount : 128;
        // White/very-light glyphs get dark obsidian tile; dark/colorful glyphs get Apple ceramic white!
        const res: IconBackdropResult = {
          hasBackground: false,
          backdrop: avgLum > 180 ? DARK_OBSIDIAN : LIGHT_CERAMIC,
        };
        cache.set(src, res);
        resolve(res);
      } catch {
        const fallback: IconBackdropResult = {
          hasBackground: false,
          backdrop: LIGHT_CERAMIC,
        };
        cache.set(src, fallback);
        resolve(fallback);
      }
    };
    img.onerror = () => {
      const fallback: IconBackdropResult = {
        hasBackground: false,
        backdrop: LIGHT_CERAMIC,
      };
      resolve(fallback);
    };
    img.src = src;
  });
}
