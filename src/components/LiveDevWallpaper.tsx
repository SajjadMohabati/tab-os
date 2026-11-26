import { useEffect, useRef } from "react";

interface LiveDevWallpaperProps {
  theme: "dark" | "light";
  accentColor: string;
}

/**
 * Cinematic Apple Tahoe / macOS Liquid Silk Live Wallpaper (60fps Canvas).
 * Renders rich, velvety flowing aurora silk waves + soft optical caustic glow
 * with subtle mouse parallax. Automatically pauses when tab is hidden.
 */
export function LiveDevWallpaper({ theme }: LiveDevWallpaperProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let mouseX = 0.5;
    let mouseY = 0.5;
    let targetX = 0.5;
    let targetY = 0.5;

    // Subtle ambient bokeh light motes
    const motes = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.9 + Math.random() * 1.8,
      speed: 0.00015 + Math.random() * 0.00035,
      phase: Math.random() * Math.PI * 2,
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const onPointerMove = (e: PointerEvent) => {
      targetX = e.clientX / Math.max(1, width);
      targetY = e.clientY / Math.max(1, height);
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let rafId = 0;
    let t = 0;

    const drawRibbon = (
      yBase: number,
      amp: number,
      freq: number,
      speed: number,
      colorTop: string,
      colorBottom: string,
      parallaxFactor: number
    ) => {
      const px = (mouseX - 0.5) * 45 * parallaxFactor;
      const py = (mouseY - 0.5) * 32 * parallaxFactor;
      ctx.beginPath();
      ctx.moveTo(-40, height + 40);
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * (width + 80) - 40 + px;
        const wave =
          Math.sin(u * Math.PI * freq + t * speed) * amp +
          Math.cos(u * Math.PI * (freq * 0.6) - t * speed * 0.7) * (amp * 0.55);
        const y = height * yBase + wave + py;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width + 40, height + 40);
      ctx.closePath();

      const grad = ctx.createLinearGradient(
        0,
        height * yBase - amp * 1.6,
        0,
        height
      );
      grad.addColorStop(0, colorTop);
      grad.addColorStop(1, colorBottom);
      ctx.fillStyle = grad;
      ctx.fill();
    };

    const draw = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      t += prefersReduced ? 0.0006 : 0.0055;
      mouseX += (targetX - mouseX) * 0.035;
      mouseY += (targetY - mouseY) * 0.035;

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
                x: width * (0.18 + Math.sin(t * 0.45) * 0.08 + (mouseX - 0.5) * 0.05),
                y: height * (0.22 + Math.cos(t * 0.35) * 0.06),
                r: Math.max(width, height) * 0.58,
                c1: "rgba(56, 189, 248, 0.30)",
                c2: "rgba(56, 189, 248, 0)",
              },
              {
                x: width * (0.82 + Math.cos(t * 0.4) * 0.08 - (mouseX - 0.5) * 0.05),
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
        const mx = m.x * width + (mouseX - 0.5) * 16;
        const my = m.y * height + (mouseY - 0.5) * 16;
        ctx.fillStyle =
          theme === "dark"
            ? `rgba(255, 255, 255, ${twinkle * 0.28})`
            : `rgba(15, 23, 42, ${twinkle * 0.12})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="block h-full w-full"
    />
  );
}
