import { cn } from "../lib/utils";
import type { SearchEngineItem } from "../types";

interface EngineLogoProps {
  engine: SearchEngineItem;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Crisp inline vector brand logos for AI Assistants & Global/Iranian Search Engines.
 * 100% offline, retina-sharp at any DPI, zero broken external image dependencies.
 */
export function EngineLogo({
  engine,
  size = "sm",
  className,
}: EngineLogoProps) {
  const dim = size === "sm" ? "h-5 w-5" : "h-6 w-6";

  switch (engine.id) {
    case "ai_chatgpt":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#10a37f" />
          <path
            d="M12 5.2a3.3 3.3 0 0 1 3.1 2.2 3.3 3.3 0 0 1 2.2 5.1 3.3 3.3 0 0 1-1.9 5.2 3.3 3.3 0 0 1-5.4.9 3.3 3.3 0 0 1-4.9-2.8 3.3 3.3 0 0 1 .9-5.3A3.3 3.3 0 0 1 12 5.2Zm0 3.3L9.4 10v4l2.6 1.5 2.6-1.5v-4L12 8.5Z"
            fill="none"
            stroke="#fff"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "ai_claude":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#d97757" />
          <path
            d="M12 4.5v15M4.5 12h15M6.7 6.7l10.6 10.6M17.3 6.7L6.7 17.3M9.1 5.1l5.8 13.8M14.9 5.1L9.1 18.9"
            stroke="#fff"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case "ai_perplexity":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#122b33" />
          <path
            d="M12 4.5v15M7 8.5l5 3.5 5-3.5M7 15.5l5-3.5 5 3.5M7 8.5v7M17 8.5v7"
            fill="none"
            stroke="#22d3ee"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "ai_gemini":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <defs>
            <linearGradient id="gem_g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="55%" stopColor="#818cf8" />
              <stop offset="100%" stopColor="#e879f9" />
            </linearGradient>
          </defs>
          <rect width="24" height="24" rx="7" fill="#0f172a" />
          <path
            d="M12 3.8C12.7 8.6 15.4 11.3 20.2 12c-4.8.7-7.5 3.4-8.2 8.2-.7-4.8-3.4-7.5-8.2-8.2 4.8-.7 7.5-3.4 8.2-8.2Z"
            fill="url(#gem_g)"
          />
        </svg>
      );

    case "ai_grok":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#09090b" stroke="rgba(255,255,255,0.22)" />
          <path
            d="M15.8 6.2a6.4 6.4 0 1 0 1.8 7.5M17.5 5.5 7.2 18.2"
            fill="none"
            stroke="#fff"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );

    case "ai_deepseek":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#4d6bfe" />
          <path
            d="M6 13.5c1.5-4 5.2-6 9.5-5.5 1.4.2 2.4 1.3 2.3 2.7-.2 3.4-3.3 6.3-7.3 6.3-2.5 0-4.3-1.2-4.5-3.5Zm9.3-2.3a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
            fill="#fff"
          />
        </svg>
      );

    case "ai_copilot":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <defs>
            <linearGradient id="cop_g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#f472b6" />
            </linearGradient>
          </defs>
          <rect width="24" height="24" rx="7" fill="url(#cop_g)" />
          <path
            d="M6.5 11.5c0-2.5 2-4.5 5.5-4.5s5.5 2 5.5 4.5v2.5c0 1.4-1.1 2.5-2.5 2.5h-6c-1.4 0-2.5-1.1-2.5-2.5v-2.5Zm3 1.5h1.5m2 0h1.5"
            fill="none"
            stroke="#fff"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );

    case "eng_google":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#ffffff" />
          <path fill="#4285F4" d="M18.6 12.2c0-.5 0-.9-.1-1.3H12v2.6h3.7c-.2.9-.7 1.6-1.4 2.1v1.7h2.3c1.3-1.2 2-3 2-5.1Z" />
          <path fill="#34A853" d="M12 19c1.9 0 3.4-.6 4.6-1.7l-2.3-1.7c-.6.4-1.4.7-2.3.7-1.8 0-3.3-1.2-3.8-2.8H5.9v1.8C7.1 17.6 9.4 19 12 19Z" />
          <path fill="#FBBC05" d="M8.2 13.5c-.1-.4-.2-.9-.2-1.5s.1-1.1.2-1.5V8.7H5.9C5.3 9.7 5 10.8 5 12s.3 2.3.9 3.3l2.3-1.8Z" />
          <path fill="#EA4335" d="M12 7.7c1 0 1.9.4 2.6 1l2-2C15.4 5.6 13.9 5 12 5 9.4 5 7.1 6.4 5.9 8.7l2.3 1.8c.5-1.6 2-2.8 3.8-2.8Z" />
        </svg>
      );

    case "eng_ddg":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#de5833" />
          <circle cx="12" cy="12" r="5.5" fill="#fff" />
          <path d="M13 12.2c1.6 0 2.8.6 2.8 1.4s-1.2 1.2-2.8 1.2h-1.6v-2.6H13Z" fill="#f59e0b" />
          <circle cx="10.8" cy="10.6" r="1" fill="#1e293b" />
        </svg>
      );

    case "eng_brave":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#fb542b" />
          <path
            d="M12 5.5 17 8l-1 7.2L12 18.5 8 15.2 7 8l5-2.5Z"
            fill="none"
            stroke="#fff"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "eng_bing":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#0ea5e9" />
          <path d="M8.5 5.5v10.2l3.4 2.3 5.1-3v-3.2l-4.5-1.5 1.3 2.8-2.5 1.4V7.2l-2.8-1.7Z" fill="#fff" />
        </svg>
      );

    case "eng_yandex":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#fc3f1d" />
          <path d="M13.6 18h-1.9v-4.8L8.4 6h2.1l2.2 5.2L14.9 6H17l-3.4 7.2V18Z" fill="#fff" />
        </svg>
      );

    case "ir_aparat":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#ed145b" />
          <circle cx="9.2" cy="9.2" r="2" fill="#fff" />
          <circle cx="14.8" cy="9.2" r="2" fill="#fff" />
          <circle cx="9.2" cy="14.8" r="2" fill="#fff" />
          <circle cx="14.8" cy="14.8" r="2" fill="#fff" />
        </svg>
      );

    case "ir_zarebin":
      return (
        <svg viewBox="0 0 24 24" className={cn(dim, "shrink-0", className)} aria-hidden="true">
          <rect width="24" height="24" rx="7" fill="#0284c7" />
          <circle cx="11" cy="11" r="4.2" fill="none" stroke="#fff" strokeWidth="1.9" />
          <path d="m14.2 14.2 3.3 3.3" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    default:
      return (
        <span
          style={{ backgroundColor: engine.color }}
          className={cn(
            dim,
            "flex shrink-0 items-center justify-center rounded-[7px] font-mono text-[9px] font-black text-slate-950 shadow-sm",
            className
          )}
        >
          {engine.badge.slice(0, 2)}
        </span>
      );
  }
}
