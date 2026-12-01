import { memo, useEffect, useRef } from "react";
import type { PerfTier } from "../lib/perfTier";

interface LiveDevWallpaperProps {
  theme: "dark" | "light";
  accentColor: string;
  perfTier?: PerfTier;
  paused?: boolean;
}

/**
 * Hardware-Adaptive Apple Tahoe / macOS Liquid Silk Live Wallpaper.
 * - "eco": Pure zero-CPU CSS aurora mesh (0% GPU/CPU, no canvas framebuffer).
 * - "balanced": 0.35x scale @ ~15fps (ultra-light for normal Windows/Linux laptops).
 * - "ultra": 0.5x scale @ ~24fps (silky smooth on strong GPUs / Apple Silicon).
 * - Immediately halts requestAnimationFrame when tab is hidden OR paused (App Drawer open).
 */
export const LiveDevWallpaper = memo(function LiveDevWallpaper({
  theme,
  perfTier = "balanced",
  paused = false,
}: LiveDevWallpaperProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (perfTier === "eco") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const SCALE = perfTier === "ultra" ? 0.5 : 0.35;
    const FRAME_MS = perfTier === "ultra" ? 42 : 66; // 24fps on ultra, 15fps on balanced
    let width = (canvas.width = Math.max(320, Math.round(window.innerWidth * SCALE)));
    let height = (canvas.height = Math.max(200, Math.round(window.innerHeight * SCALE)));
    let mouseX = 0.5;
    let mouseY = 0.5;
    let targetX = 0.5;
    let targetY = 0.5;

    // Subtle ambient bokeh light motes (reduced count for low draw overhead)
    const motes = Array.from({ length: 18 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: (0.9 + Math.random() * 1.4) * SCALE,
      speed: 0.00035 + Math.random() * 0.0006,
      phase: Math.random() * Math.PI * 2,
    }));

    const onResize = () => {
      width = canvas.width = Math.max(320, Math.round(window.innerWidth * SCALE));
      height = canvas.height = Math.max(200, Math.round(window.innerHeight * SCALE));
    };

    const onPointerMove = (e: PointerEvent) => {
      targetX = e.clientX / Math.max(1, window.innerWidth);
      targetY = e.clientY / Math.max(1, window.innerHeight);
    };

    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let rafId = 0;
    let lastFrameTime = 0;
    let t = 0;
    let running = !document.hidden && !paused;

    const drawRibbon = (
      yBase: number,
      amp: number,
      freq: number,
      speed: number,
      colorTop: string,
      colorBottom: string,
      parallaxFactor: number
    ) => {
      const px = (mouseX - 0.5) * 45 * SCALE * parallaxFactor;
      const py = (mouseY - 0.5) * 32 * SCALE * parallaxFactor;
      const scaledAmp = amp * SCALE;
      ctx.beginPath();
      ctx.moveTo(-24, height + 24);
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * (width + 48) - 24 + px;
        const wave =
          Math.sin(u * Math.PI * freq + t * speed) * scaledAmp +
          Math.cos(u * Math.PI * (freq * 0.6) - t * speed * 0.7) *
            (scaledAmp * 0.55);
        const y = height * yBase + wave + py;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width + 24, height + 24);
      ctx.closePath();

      const grad = ctx.createLinearGradient(
        0,
        height * yBase - scaledAmp * 1.6,
        0,
        height
      );
      grad.addColorStop(0, colorTop);
      grad.addColorStop(1, colorBottom);
      ctx.fillStyle = grad;
      ctx.fill();
    };

    const renderFrame = () => {
      t += prefersReduced ? 0.001 : 0.012;
      mouseX += (targetX - mouseX) * 0.06;
      mouseY += (targetY - mouseY) * 0.06;

      // 1. Rich Velvety Base Sky
      const base = ctx.createLinearGradient(0, 0, width * 0.8, height);
      if (theme === "dark") {
        base.addColorStop(0, "#05091a");
        base.addColorStop(0.45, "#0b1128");
        base.addColorStop(1, "#120c29");
      } else {
        base.addColorStop(0, "#dbeafe");
        base.addColorStop(0.45, "#ede9fe");
        base.addColorStop(1, "#fce7f3");
      }
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, width, height);

      // 2. Luminous Deep Horizon Mesh Blooms
      const blooms =
        theme === "dark"
          ? [
              {
                x:
                  width *
                  (0.18 + Math.sin(t * 0.45) * 0.08 + (mouseX - 0.5) * 0.05),
                y: height * (0.22 + Math.cos(t * 0.35) * 0.06),
                r: Math.max(width, height) * 0.58,
                c1: "rgba(56, 189, 248, 0.30)",
                c2: "rgba(56, 189, 248, 0)",
              },
              {
                x:
                  width *
                  (0.82 + Math.cos(t * 0.4) * 0.08 - (mouseX - 0.5) * 0.05),
                y: height * (0.28 + Math.sin(t * 0.42) * 0.07),
                r: Math.max(width, height) * 0.56,
                c1: "rgba(168, 85, 247, 0.30)",
                c2: "rgba(168, 85, 247, 0)",
              },
              {
                x: width * (0.5 + Math.sin(t * 0.32) * 0.1),
                y: height * (0.78 + Math.cos(t * 0.38) * 0.06),
                r: Math.max(width, height) * 0.52,
                c1: "rgba(16, 185, 129, 0.24)",
                c2: "rgba(16, 185, 129, 0)",
              },
            ]
          : [
              {
                x: width * (0.2 + Math.sin(t * 0.45) * 0.08),
                y: height * (0.24 + Math.cos(t * 0.35) * 0.06),
                r: Math.max(width, height) * 0.58,
                c1: "rgba(96, 165, 250, 0.42)",
                c2: "rgba(96, 165, 250, 0)",
              },
              {
                x: width * (0.8 + Math.cos(t * 0.4) * 0.08),
                y: height * (0.28 + Math.sin(t * 0.42) * 0.07),
                r: Math.max(width, height) * 0.56,
                c1: "rgba(192, 132, 252, 0.40)",
                c2: "rgba(192, 132, 252, 0)",
              },
              {
                x: width * (0.5 + Math.sin(t * 0.32) * 0.1),
                y: height * (0.82 + Math.cos(t * 0.38) * 0.06),
                r: Math.max(width, height) * 0.52,
                c1: "rgba(52, 211, 153, 0.34)",
                c2: "rgba(52, 211, 153, 0)",
              },
            ];

      for (const b of blooms) {
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        g.addColorStop(0, b.c1);
        g.addColorStop(1, b.c2);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      // 3. Layered Translucent Liquid Silk Horizon Waves
      if (theme === "dark") {
        drawRibbon(
          0.56,
          44,
          1.4,
          0.65,
          "rgba(56, 189, 248, 0.14)",
          "rgba(15, 23, 42, 0.02)",
          0.5
        );
        drawRibbon(
          0.66,
          38,
          1.8,
          -0.5,
          "rgba(139, 92, 246, 0.16)",
          "rgba(10, 14, 30, 0.08)",
          0.9
        );
        drawRibbon(
          0.77,
          30,
          2.1,
          0.42,
          "rgba(20, 184, 166, 0.14)",
          "rgba(4, 7, 16, 0.42)",
          1.3
        );
      } else {
        drawRibbon(
          0.58,
          42,
          1.4,
          0.65,
          "rgba(255, 255, 255, 0.35)",
          "rgba(255, 255, 255, 0.02)",
          0.5
        );
        drawRibbon(
          0.7,
          34,
          1.8,
          -0.5,
          "rgba(167, 139, 250, 0.22)",
          "rgba(255, 255, 255, 0.12)",
          1.0
        );
      }

      // 4. Delicate Drifting Starlight / Dust Motes
      for (const m of motes) {
        if (!prefersReduced) {
          m.y -= m.speed;
          if (m.y < -0.02) {
            m.y = 1.02;
            m.x = Math.random();
          }
        }
        const twinkle = 0.45 + 0.55 * Math.sin(t * 2.2 + m.phase);
        const mx = m.x * width + (mouseX - 0.5) * 16 * SCALE;
        const my = m.y * height + (mouseY - 0.5) * 16 * SCALE;
        ctx.fillStyle =
          theme === "dark"
            ? `rgba(255, 255, 255, ${twinkle * 0.28})`
            : `rgba(15, 23, 42, ${twinkle * 0.12})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const loop = (now: number) => {
      if (!running) return;
      if (now - lastFrameTime >= FRAME_MS) {
        lastFrameTime = now;
        renderFrame();
      }
      rafId = requestAnimationFrame(loop);
    };

    const onVisibilityChange = () => {
      if (document.hidden || paused) {
        running = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!running) {
        running = true;
        lastFrameTime = 0;
        rafId = requestAnimationFrame(loop);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    // Draw initial frame immediately so first paint is instant
    renderFrame();
    if (running && !prefersReduced) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [theme, perfTier, paused]);

  // Zero-CPU Static Aurora Mesh for Eco / Low-End / Software GPU systems
  if (perfTier === "eco") {
    return (
      <div
        aria-hidden="true"
        style={{
          background:
            theme === "dark"
              ? "radial-gradient(65% 55% at 18% 20%, rgba(56, 189, 248, 0.24) 0%, transparent 60%), radial-gradient(60% 55% at 84% 25%, rgba(168, 85, 247, 0.24) 0%, transparent 60%), radial-gradient(60% 50% at 50% 85%, rgba(16, 185, 129, 0.18) 0%, transparent 62%), linear-gradient(155deg, #05091a 0%, #0b1128 50%, #120c29 100%)"
              : "radial-gradient(65% 55% at 20% 22%, rgba(96, 165, 250, 0.35) 0%, transparent 60%), radial-gradient(60% 55% at 82% 28%, rgba(192, 132, 252, 0.32) 0%, transparent 60%), linear-gradient(155deg, #dbeafe 0%, #ede9fe 50%, #fce7f3 100%)",
        }}
        className="h-full w-full"
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="h-full w-full object-cover"
    />
  );
});
