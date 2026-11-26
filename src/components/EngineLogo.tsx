import { useState } from "react";
import { cn } from "../lib/utils";
import type { SearchEngineItem } from "../types";

interface EngineLogoProps {
  engine: SearchEngineItem;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Local bundled official brand icons (SVG & 128px PNG) for all 21 built-in
 * AI Assistants, Global Search Engines, and Iranian Search Engines.
 * 100% offline, retina-sharp, zero external network dependency.
 */
const LOCAL_ENGINE_ICONS: Record<string, string> = {
  // AI Assistants
  ai_chatgpt: "./icons/engines/ai_chatgpt.svg",
  ai_claude: "./icons/engines/ai_claude.svg",
  ai_perplexity: "./icons/engines/ai_perplexity.svg",
  ai_gemini: "./icons/engines/ai_gemini.svg",
  ai_grok: "./icons/engines/ai_grok.svg",
  ai_deepseek: "./icons/engines/ai_deepseek.svg",
  ai_copilot: "./icons/engines/ai_copilot.svg",
  ai_phind: "./icons/engines/ai_phind.svg",
  ai_you: "./icons/engines/ai_you.png",
  // Global Search Engines
  eng_google: "./icons/engines/eng_google.svg",
  eng_ddg: "./icons/engines/eng_ddg.svg",
  eng_brave: "./icons/engines/eng_brave.svg",
  eng_bing: "./icons/engines/eng_bing.svg",
  eng_yandex: "./icons/engines/eng_yandex.png",
  eng_startpage: "./icons/engines/eng_startpage.svg",
  // Iranian Search Engines
  ir_zarebin: "./icons/engines/ir_zarebin.svg",
  ir_gerdoo: "./icons/engines/ir_gerdoo.png",
  ir_aparat: "./icons/engines/ir_aparat.svg",
  ir_torob: "./icons/engines/ir_torob.png",
  ir_digikala: "./icons/engines/ir_digikala.png",
  ir_virgool: "./icons/engines/ir_virgool.svg",
};

export function EngineLogo({
  engine,
  size = "sm",
  className,
}: EngineLogoProps) {
  const [failed, setFailed] = useState(false);
  const dim = size === "sm" ? "h-5 w-5" : "h-6 w-6";
  const src = LOCAL_ENGINE_ICONS[engine.id];

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={engine.name}
        loading="eager"
        decoding="async"
        onError={() => setFailed(true)}
        style={{ borderRadius: "var(--icon-radius, 0%)" }}
        className={cn(
          dim,
          "shrink-0 object-contain select-none",
          className
        )}
      />
    );
  }

  // Clean monogram fallback for user-added custom search engines / AIs
  return (
    <span
      style={{ backgroundColor: engine.color || "#38bdf8" }}
      className={cn(
        dim,
        "inline-flex shrink-0 items-center justify-center rounded-[6px] text-[10px] font-black text-slate-950 shadow-xs",
        className
      )}
    >
      {engine.badge.slice(0, 2).toUpperCase()}
    </span>
  );
}
