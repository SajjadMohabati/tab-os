import { memo, useRef, useState } from "react";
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

type ResizeDir = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

interface DesktopWindowProps {
  win: DesktopWindowInstance;
  isFocused: boolean;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onMove: (x: number, y: number) => void;
  onResize: (width: number, height: number, x?: number, y?: number) => void;
  onReloadWeb?: () => void;
  children: React.ReactNode;
}

const MIN_W = 300;
const MIN_H = 260;

export const DesktopWindow = memo(function DesktopWindow({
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
  const [resizingDir, setResizingDir] = useState<ResizeDir | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const resizeRef = useRef<{
    dir: ResizeDir;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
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

  const startResize =
    (dir: ResizeDir) => (e: React.PointerEvent<HTMLDivElement>) => {
      if (win.maximized) return;
      e.preventDefault();
      e.stopPropagation();
      onFocus();
      e.currentTarget.setPointerCapture(e.pointerId);
      setResizingDir(dir);
      resizeRef.current = {
        dir,
        startX: e.clientX,
        startY: e.clientY,
        origX: win.x,
        origY: win.y,
        origW: win.width,
        origH: win.height,
      };
    };

  const moveResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizingDir || !resizeRef.current) return;
    const { dir, startX, startY, origX, origY, origW, origH } =
      resizeRef.current;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    let nextX = origX;
    let nextY = origY;
    let nextW = origW;
    let nextH = origH;

    const maxW = window.innerWidth - 24;
    const maxH = window.innerHeight - 116;

    if (dir.includes("e")) {
      nextW = Math.max(MIN_W, Math.min(maxW, origW + dx));
    }
    if (dir.includes("w")) {
      const clampedW = Math.max(MIN_W, Math.min(maxW, origW - dx));
      nextX = origX + (origW - clampedW);
      nextW = clampedW;
    }
    if (dir.includes("s")) {
      nextH = Math.max(MIN_H, Math.min(maxH, origH + dy));
    }
    if (dir.includes("n")) {
      const clampedH = Math.max(MIN_H, Math.min(maxH, origH - dy));
      const proposedY = origY + (origH - clampedH);
      if (proposedY >= 46) {
        nextY = proposedY;
        nextH = clampedH;
      } else {
        nextY = 46;
        nextH = Math.max(MIN_H, origH + (origY - 46));
      }
    }

    onResize(Math.round(nextW), Math.round(nextH), Math.round(nextX), Math.round(nextY));
  };

  const endResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizingDir) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setResizingDir(null);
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

  const isInteracting = dragging || resizingDir !== null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 8 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      style={style}
      onPointerDown={onFocus}
      className={cn(
        "fixed flex flex-col overflow-hidden rounded-[22px] border bg-white/95 text-glass-primary backdrop-blur-2xl dark:bg-[#0c101b]/95",
        isFocused
          ? "border-black/14 shadow-[0_24px_70px_-14px_rgba(0,0,0,0.65)] dark:border-white/22"
          : "border-black/8 shadow-[0_14px_40px_-12px_rgba(0,0,0,0.4)] dark:border-white/10"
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

      {/* Window Content Body — pointer-events shielded during drag/resize so iframes NEVER steal pointermove! */}
      <div
        className={cn(
          "relative flex-1 overflow-hidden",
          isInteracting && "pointer-events-none select-none"
        )}
      >
        {children}
      </div>

      {/* Full 8-Direction OS Resize Handles (Edges + Corners) */}
      {!win.maximized && (
        <>
          {/* Edges */}
          <div
            onPointerDown={startResize("n")}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            className="absolute inset-x-3 top-0 z-30 h-1.5 cursor-ns-resize"
          />
          <div
            onPointerDown={startResize("s")}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            className="absolute inset-x-3 bottom-0 z-30 h-2 cursor-ns-resize"
          />
          <div
            onPointerDown={startResize("w")}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            className="absolute inset-y-3 left-0 z-30 w-2 cursor-ew-resize"
          />
          <div
            onPointerDown={startResize("e")}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            className="absolute inset-y-3 right-0 z-30 w-2 cursor-ew-resize"
          />

          {/* Corners */}
          <div
            onPointerDown={startResize("nw")}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            className="absolute left-0 top-0 z-40 h-3.5 w-3.5 cursor-nwse-resize"
          />
          <div
            onPointerDown={startResize("ne")}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            className="absolute right-0 top-0 z-40 h-3.5 w-3.5 cursor-nesw-resize"
          />
          <div
            onPointerDown={startResize("sw")}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            className="absolute bottom-0 left-0 z-40 h-3.5 w-3.5 cursor-nesw-resize"
          />
          <div
            onPointerDown={startResize("se")}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            className="group/grip absolute bottom-0 right-0 z-40 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-1"
            title="Resize"
          >
            <svg
              viewBox="0 0 10 10"
              className="h-2.5 w-2.5 text-glass-muted opacity-55 transition-opacity group-hover/grip:opacity-100"
            >
              <path
                d="M9 1L1 9M9 5L5 9"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </>
      )}
    </motion.div>
  );
});
