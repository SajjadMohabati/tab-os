import { useRef, useState } from "react";
import { GripHorizontal, SlidersHorizontal, X } from "lucide-react";
import type { DesktopWidgetItem } from "../types";
import { getLocale } from "../lib/i18n";
import { cn } from "../lib/utils";

interface DraggableWidgetProps {
  widget: DesktopWidgetItem;
  lang: "fa" | "en";
  editMode: boolean;
  onMove: (id: string, x: number, y: number) => void;
  onRemove: (id: string) => void;
  onSettings?: () => void;
  className?: string;
  children: React.ReactNode;
}

/**
 * Freeform Desktop Widget Container:
 *  - On md+ screens: positioned freely anywhere on the Desktop canvas (% coordinates)
 *    with buttery-smooth Pointer Capture dragging via the hover grip bar (or anywhere in editMode).
 *  - On mobile (< 768px): stacks cleanly in normal document flow with zero overlap.
 */
export function DraggableWidget({
  widget,
  lang,
  editMode,
  onMove,
  onRemove,
  onSettings,
  className,
  children,
}: DraggableWidgetProps) {
  const tb = getLocale(lang).topbar;
  const [dragging, setDragging] = useState(false);
  const [livePos, setLivePos] = useState<{ x: number; y: number } | null>(null);
  const dragStartRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    containerW: number;
    containerH: number;
  } | null>(null);

  const curX = livePos ? livePos.x : widget.x;
  const curY = livePos ? livePos.y : widget.y;

  const startDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (window.innerWidth < 768) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: widget.x,
      origY: widget.y,
      containerW: Math.max(1, window.innerWidth),
      containerH: Math.max(1, window.innerHeight),
    };
  };

  const onDragMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const { startX, startY, origX, origY, containerW, containerH } =
      dragStartRef.current;
    const dxPct = ((e.clientX - startX) / containerW) * 100;
    const dyPct = ((e.clientY - startY) / containerH) * 100;
    const nextX = Math.min(92, Math.max(8, origX + dxPct));
    const nextY = Math.min(82, Math.max(12, origY + dyPct));
    setLivePos({ x: nextX, y: nextY });
  };

  const endDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragging) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    setDragging(false);
    if (livePos) {
      onMove(widget.id, Math.round(livePos.x * 10) / 10, Math.round(livePos.y * 10) / 10);
    }
    setLivePos(null);
    dragStartRef.current = null;
  };

  return (
    <div
      style={{
        left: `${curX}%`,
        top: `${curY}%`,
      }}
      className={cn(
        "group/widget relative w-full max-w-full md:absolute md:w-auto md:-translate-x-1/2 md:-translate-y-1/2",
        dragging ? "z-30 cursor-grabbing" : "z-10",
        editMode &&
          "rounded-[32px] p-2 ring-1 ring-dashed ring-white/35 bg-white/[0.03]",
        className
      )}
    >
      {/* Floating Micro-Toolbar (Drag Handle + Widget Settings + Hide) */}
      <div
        className={cn(
          "absolute -top-9 left-1/2 z-30 hidden -translate-x-1/2 items-center gap-1 rounded-full border border-white/20 bg-slate-950/85 px-2 py-1 text-[10px] font-bold text-white shadow-xl backdrop-blur-xl transition-opacity duration-150 md:flex",
          editMode || dragging
            ? "opacity-100"
            : "opacity-0 group-hover/widget:opacity-100"
        )}
      >
        <button
          type="button"
          onPointerDown={startDrag}
          onPointerMove={onDragMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          title={tb.dragWidgetHint}
          className="flex h-6 items-center gap-1 rounded-full px-2 text-white/80 hover:bg-white/15 cursor-grab active:cursor-grabbing"
        >
          <GripHorizontal className="h-3.5 w-3.5 accent-text" />
          <span>{tb.dragWidgetHint}</span>
        </button>

        {onSettings && (
          <button
            type="button"
            onClick={onSettings}
            className="flex h-6 w-6 items-center justify-center rounded-full text-white/80 hover:bg-white/15 cursor-pointer"
          >
            <SlidersHorizontal className="h-3 w-3" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onRemove(widget.id)}
          title={tb.removeWidget}
          className="flex h-6 w-6 items-center justify-center rounded-full text-rose-300 hover:bg-rose-500/25 cursor-pointer"
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      {children}
    </div>
  );
}
