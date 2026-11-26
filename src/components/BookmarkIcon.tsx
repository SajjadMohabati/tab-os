import { useEffect, useState } from "react";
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

export function BookmarkIcon({
  title,
  url,
  iconDataUrl,
  fallbackPreset,
  size = "md",
  className,
}: BookmarkIconProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [iconDataUrl]);

  const sizeClasses = {
    xs: "h-5 w-5 rounded-md",
    sm: "h-9 w-9 rounded-xl",
    md: "h-12 w-12 rounded-2xl",
    lg: "h-14 w-14 rounded-[18px]",
  }[size];

  const glyphSize = {
    xs: "h-3 w-3",
    sm: "h-4 w-4",
    md: "h-6 w-6",
    lg: "h-7 w-7",
  }[size];

  const preset = resolveSmartPreset(url, fallbackPreset);
  const IconComp = ICON_MAP[preset.iconName] || Globe;

  // Use downloaded HD icon if available and not explicitly overridden by user custom preset
  const showImage = Boolean(iconDataUrl) && !imgFailed;

  if (showImage) {
    return (
      <div
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden border border-white/30 bg-white/15 p-1.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_6px_16px_rgba(0,0,0,0.22)] backdrop-blur-md",
          sizeClasses,
          className
        )}
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/30 via-transparent to-transparent" />
        <img
          src={iconDataUrl}
          alt={title}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="relative z-10 h-full w-full rounded-[inherit] object-contain drop-shadow-sm"
        />
      </div>
    );
  }

  // Gorgeous jewel-like Liquid Glass Default Icon
  return (
    <div
      style={{
        background: preset.gradient,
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
}
