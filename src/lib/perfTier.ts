export type PerfTier = "eco" | "balanced" | "ultra";
export type PerfMode = "auto" | PerfTier;

let cachedAutoTier: PerfTier | null = null;

function isSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) return true;
    const ext = (gl as WebGLRenderingContext).getExtension(
      "WEBGL_debug_renderer_info"
    );
    if (!ext) return false;
    const renderer = String(
      (gl as WebGLRenderingContext).getParameter(ext.UNMASKED_RENDERER_WEBGL) ||
        ""
    ).toLowerCase();
    return (
      renderer.includes("swiftshader") ||
      renderer.includes("llvmpipe") ||
      renderer.includes("softpipe") ||
      renderer.includes("software") ||
      renderer.includes("basic render") ||
      renderer.includes("virgl")
    );
  } catch {
    return false;
  }
}

/**
 * Automatically detects the host machine's graphics & CPU/RAM capability.
 * - "eco": Low-end CPUs (<=4 cores), <=4GB RAM, reduced-motion, or software WebGL (VMs / old laptops).
 * - "balanced": Standard Windows/Linux laptops (integrated GPUs, 4-8 cores, 8GB RAM).
 * - "ultra": High-performance desktops / Apple Silicon (>8 cores & >=8GB RAM, hardware GPU).
 */
export function detectHardwarePerfTier(): PerfTier {
  if (cachedAutoTier) return cachedAutoTier;

  try {
    const prefersReduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) {
      cachedAutoTier = "eco";
      return cachedAutoTier;
    }

    const cores = navigator.hardwareConcurrency || 4;
    const memGb =
      (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8;
    const ua = navigator.userAgent || "";
    const isWinOrLinux = /Windows|Linux/i.test(ua) && !/Android/i.test(ua);

    if (cores <= 4 || memGb <= 4 || isSoftwareWebGL()) {
      cachedAutoTier = "eco";
      return cachedAutoTier;
    }

    // Windows & Linux integrated GPUs struggle with excessive blur passes; default to Balanced unless >8 cores
    if (isWinOrLinux && cores <= 8) {
      cachedAutoTier = "balanced";
      return cachedAutoTier;
    }

    if (cores >= 8 && memGb >= 8) {
      cachedAutoTier = "ultra";
      return cachedAutoTier;
    }

    cachedAutoTier = "balanced";
    return cachedAutoTier;
  } catch {
    cachedAutoTier = "balanced";
    return cachedAutoTier;
  }
}

export function resolvePerfTier(mode?: PerfMode): PerfTier {
  if (!mode || mode === "auto") return detectHardwarePerfTier();
  return mode;
}
