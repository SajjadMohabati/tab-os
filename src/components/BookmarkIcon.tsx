import { memo, useEffect, useMemo, useState } from "react";
import {
  Cloud,
  Code2,
  Compass,
  Cpu,
  FileText,
  Gamepad2,
  Globe,
  Mail,
  Music,
  Palette,
  Play,
  Server,
  ShoppingBag,
  Sparkles,
  Terminal,
  Wallet,
} from "lucide-react";
import { resolveSmartPreset, type GlassPreset } from "../lib/hdIconEngine";
import { cn } from "../lib/utils";

const ICON_MAP: Record<GlassPreset["iconName"], typeof Globe> = {
  Sparkles,
  Code2,
  Globe,
  Cpu,
  Play,
  FileText,
  Music,
  Cloud,
  Terminal,
  ShoppingBag,
  Palette,
  Mail,
  Server,
  Wallet,
  Gamepad2,
  Compass,
};

interface BookmarkIconProps {
  title: string;
  url?: string;
  iconDataUrl?: string;
  fallbackPreset?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

export function getChromeNativeFaviconUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const ext = (
      globalThis as unknown as {
        chrome?: { runtime?: { id?: string; getURL?: (p: string) => string } };
      }
    ).chrome;
    if (!ext?.runtime?.id || !ext.runtime.getURL) return null;
    const u = new URL(ext.runtime.getURL("/_favicon/"));
    u.searchParams.set("pageUrl", url);
    u.searchParams.set("size", "64");
    return u.toString();
  } catch {
    return null;
  }
}

export const BookmarkIcon = memo(function BookmarkIcon({
  title,
  url,
  iconDataUrl,
  fallbackPreset,
  size = "md",
  className,
}: BookmarkIconProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const resolvedSrc = useMemo(
    () => iconDataUrl || getChromeNativeFaviconUrl(url) || undefined,
    [iconDataUrl, url]
  );

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc]);

  const sizeClasses = {
    xs: "h-5 w-5",
    sm: "h-9 w-9",
    md: "h-12 w-12",
    lg: "h-14 w-14",
  }[size];

  const glyphSize = {
    xs: "h-3 w-3",
    sm: "h-4 w-4",
    md: "h-6 w-6",
    lg: "h-7 w-7",
  }[size];

  const preset = resolveSmartPreset(url, fallbackPreset);
  const IconComp = ICON_MAP[preset.iconName] || Globe;

  // Use downloaded HD icon if available — show in its natural unclipped shape by default
  // (user can dial in corner radius 0%..50% anytime in Settings → Layout)
  const showImage = Boolean(resolvedSrc) && !imgFailed;

  if (showImage) {
    return (
      <div
        style={{ borderRadius: "var(--icon-radius, 0%)" }}
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden",
          sizeClasses,
          className
        )}
      >
        <img
          src={resolvedSrc}
          alt={title}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          style={{ borderRadius: "var(--icon-radius, 0%)" }}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  // Jewel-like Liquid Glass fallback icon (when site has no favicon)
  return (
    <div
      style={{
        background: preset.gradient,
        borderRadius: "max(var(--icon-radius, 0%), 10px)",
        boxShadow: `0 8px 20px -4px ${preset.glow}, inset 0 1.5px 1px rgba(255,255,255,0.65), inset 0 -1.5px 2px rgba(0,0,0,0.25)`,
      }}
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden border border-white/35 text-white select-none",
        sizeClasses,
        className
      )}
    >
      {/* Top liquid glass specular sheen */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/40 to-transparent" />
      <IconComp className={cn("relative z-10 drop-shadow-md", glyphSize)} />
    </div>
  );
});
