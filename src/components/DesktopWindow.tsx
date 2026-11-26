import { useRef, useState } from "react";
import {
  ExternalLink,
  Maximize2,
  Minimize2,
  Minus,
  RotateCw,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import type { DesktopWindowInstance } from "../types";
import { openBookmarkUrl } from "../lib/chromeBridge";
import { cn } from "../lib/utils";
import { NativeAppIcon } from "./NativeAppIcon";

interface DesktopWindowProps {
  win: DesktopWindowInstance;
  isFocused: boolean;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onMove: (x: number, y: number) => void;
  onResize: (width: number, height: number) => void;
  onReloadWeb?: () => void;
  children: React.ReactNode;
}

export function DesktopWindow({
  win,
  isFocused,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onMove,
  onResize,
  onReloadWeb,
  children,
}: DesktopWindowProps) {
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const resizeRef = useRef<{
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);

  if (win.minimized) return null;

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.maximized) return;
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    onFocus();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };
  };

  const moveDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = Math.max(
      -win.width + 140,
      Math.min(window.innerWidth - 140, dragRef.current.origX + dx)
    );
    const nextY = Math.max(
      46,
      Math.min(window.innerHeight - 110, dragRef.current.origY + dy)
    );
    onMove(nextX, nextY);
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
    dragRef.current = null;
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.maximized) return;
    e.preventDefault();
    e.stopPropagation();
    onFocus();
    e.currentTarget.setPointerCapture(e.pointerId);
    setResizing(true);
    resizeRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origW: win.width,
      origH: win.height,
    };
  };

  const moveResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizing || !resizeRef.current) return;
    const nextW = Math.max(
      310,
      Math.min(window.innerWidth - 24, resizeRef.current.origW + (e.clientX - resizeRef.current.startX))
    );
    const nextH = Math.max(
      280,
      Math.min(window.innerHeight - 120, resizeRef.current.origH + (e.clientY - resizeRef.current.startY))
    );
    onResize(nextW, nextH);
  };

  const endResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizing) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setResizing(false);
    resizeRef.current = null;
  };

  const style: React.CSSProperties = win.maximized
    ? {
        left: 12,
        top: 52,
        width: "calc(100vw - 24px)",
        height: "calc(100vh - 134px)",
        zIndex: win.zIndex,
      }
    : {
        left: win.x,
        top: win.y,
        width: win.width,
        height: win.height,
        zIndex: win.zIndex,
      };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, y: 10 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      style={style}
      onPointerDown={onFocus}
      className={cn(
        "fixed flex flex-col overflow-hidden rounded-[22px] border bg-white/94 text-glass-primary backdrop-blur-3xl dark:bg-[#0c101b]/94",
        isFocused
          ? "border-black/14 shadow-[0_28px_80px_-14px_rgba(0,0,0,0.68)] dark:border-white/22"
          : "border-black/8 shadow-[0_18px_50px_-14px_rgba(0,0,0,0.42)] dark:border-white/10"
      )}
    >
      {/* macOS / Windows Floating Titlebar */}
      <div
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={onToggleMaximize}
        className={cn(
          "flex h-10 shrink-0 select-none items-center justify-between gap-2 border-b border-black/8 bg-black/[0.03] px-3 dark:border-white/10 dark:bg-white/[0.03]",
          !win.maximized && (dragging ? "cursor-grabbing" : "cursor-grab")
        )}
      >
        {/* Window Traffic-Light Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close window"
            className="group flex h-3.5 w-3.5 items-center justify-center rounded-full bg-rose-500/90 text-rose-950 transition-transform hover:scale-110 cursor-pointer"
          >
            <X className="h-2.5 w-2.5 opacity-0 group-hover:opacity-100" />
          </button>
          <button
            type="button"
            onClick={onMinimize}
            aria-label="Minimize window"
            className="group flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-400/90 text-amber-950 transition-transform hover:scale-110 cursor-pointer"
          >
            <Minus className="h-2.5 w-2.5 opacity-0 group-hover:opacity-100" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label="Maximize window"
            className="group flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500/90 text-emerald-950 transition-transform hover:scale-110 cursor-pointer"
          >
            {win.maximized ? (
              <Minimize2 className="h-2 w-2 opacity-0 group-hover:opacity-100" />
            ) : (
              <Maximize2 className="h-2 w-2 opacity-0 group-hover:opacity-100" />
            )}
          </button>
        </div>

        {/* Window Icon + Title */}
        <div className="flex min-w-0 items-center gap-2">
          {win.kind === "native" && win.nativeAppId ? (
            <div className="h-4 w-4 shrink-0">
              <NativeAppIcon appId={win.nativeAppId} />
            </div>
          ) : win.iconDataUrl ? (
            <img
              src={win.iconDataUrl}
              alt=""
              className="h-4 w-4 shrink-0 object-contain"
            />
          ) : null}
          <span className="truncate text-xs font-bold text-glass-primary">
            {win.title}
          </span>
        </div>

        {/* Right Utility Actions (Web Window Reload & Pop-out) */}
        <div className="flex items-center gap-1">
          {win.kind === "web" && win.url && (
            <>
              {onReloadWeb && (
                <button
                  type="button"
                  onClick={onReloadWeb}
                  title="Reload"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-glass-muted hover:bg-white/10 hover:text-glass-primary cursor-pointer"
                >
                  <RotateCw className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => openBookmarkUrl(win.url!, true)}
                title="Open in New Tab"
                className="flex h-6 w-6 items-center justify-center rounded-full text-glass-muted hover:bg-white/10 hover:text-glass-primary cursor-pointer"
              >
                <ExternalLink className="h-3 w-3" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Window Body (disable iframe pointer capture during drag/resize for 60fps smoothness!) */}
      <div
        className={cn(
          "relative min-h-0 flex-1 overflow-hidden",
          (dragging || resizing) && "pointer-events-none select-none"
        )}
      >
        {children}
      </div>

      {/* Bottom-Right Resize Grip */}
      {!win.maximized && (
        <div
          onPointerDown={startResize}
          onPointerMove={moveResize}
          onPointerUp={endResize}
          onPointerCancel={endResize}
          className="absolute bottom-0 right-0 z-20 h-4 w-4 cursor-nwse-resize"
          title="Resize"
        >
          <span className="absolute bottom-1.5 right-1.5 h-2 w-2 rounded-br-sm border-b-2 border-r-2 border-white/30" />
        </div>
      )}
    </motion.div>
  );
}
