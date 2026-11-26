import { useRef, useState } from "react";
import { GripHorizontal, SlidersHorizontal, X } from "lucide-react";
import type { DesktopWidgetItem } from "../types";
import { getLocale } from "../lib/i18n";
import { cn } from "../lib/utils";

interface DraggableWidgetProps {
  widget: DesktopWidgetItem;
  lang: "fa" | "en";
  editMode: boolean;
  locked?: boolean;
  onMove: (id: string, x: number, y: number) => void;
  onRemove: (id: string) => void;
  onSettings?: () => void;
  className?: string;
  children: React.ReactNode;
}

/**
 * Freeform Desktop Widget Container:
 *  - On md+ screens: positioned freely anywhere on the Desktop canvas (% coordinates via CSS vars)
 *    with buttery-smooth Pointer Capture dragging, magnetic center-snap at x=50%,
 *    and drag-anywhere support in editMode.
 *  - On mobile (< 768px): stacks cleanly in normal document flow with zero offset or overlap.
 */
export function DraggableWidget({
  widget,
  lang,
  editMode,
  locked = false,
  onMove,
  onRemove,
  onSettings,
  className,
  children,
}: DraggableWidgetProps) {
  const tb = getLocale(lang).topbar;
  const [dragging, setDragging] = useState(false);
  const [snappedCenter, setSnappedCenter] = useState(false);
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
    // Allow clicking buttons inside the toolbar without starting a drag
    if ((e.target as HTMLElement).closest("[data-widget-action]")) return;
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
    let nextX = Math.min(92, Math.max(8, origX + dxPct));
    const nextY = Math.min(82, Math.max(12, origY + dyPct));

    // Gentle magnetic snap to horizontal center (50%) for effortless visual symmetry
    if (Math.abs(nextX - 50) <= 1.4) {
      nextX = 50;
      setSnappedCenter(true);
    } else {
      setSnappedCenter(false);
    }
    setLivePos({ x: nextX, y: nextY });
  };

  const endDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
    setSnappedCenter(false);
    if (livePos) {
      onMove(
        widget.id,
        Math.round(livePos.x * 10) / 10,
        Math.round(livePos.y * 10) / 10
      );
    }
    setLivePos(null);
    dragStartRef.current = null;
  };

  return (
    <>
      {/* Magnetic center-alignment guide line when dragging near 50% */}
      {dragging && snappedCenter && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-y-12 left-1/2 z-20 hidden w-px -translate-x-1/2 md:block"
          style={{
            background:
              "linear-gradient(180deg, transparent 0%, var(--lg-accent) 25%, var(--lg-accent) 75%, transparent 100%)",
            opacity: 0.55,
          }}
        />
      )}

      <div
        style={
          {
            "--wx": `${curX}%`,
            "--wy": `${curY}%`,
          } as React.CSSProperties
        }
        onPointerDown={editMode ? startDrag : undefined}
        onPointerMove={editMode ? onDragMove : undefined}
        onPointerUp={editMode ? endDrag : undefined}
        onPointerCancel={editMode ? endDrag : undefined}
        className={cn(
          "group/widget relative w-full max-w-full transition-[transform,box-shadow] duration-150 md:absolute md:left-[var(--wx)] md:top-[var(--wy)] md:w-auto md:-translate-x-1/2 md:-translate-y-1/2",
          dragging
            ? "z-30 scale-[1.015] cursor-grabbing"
            : editMode
              ? "z-20 cursor-grab rounded-[32px] p-2 ring-1 ring-dashed ring-white/35 bg-white/[0.03]"
              : "z-10",
          className
        )}
      >
        {/* Floating Micro-Toolbar — completely suppressed when Desktop Layout is Locked! */}
        {(!locked || editMode) && (
          <div
            className={cn(
              "pointer-events-none absolute -top-9 left-1/2 z-30 hidden -translate-x-1/2 items-center gap-1 rounded-full border border-white/20 bg-slate-950/88 px-2 py-1 text-[10px] font-bold text-white shadow-xl backdrop-blur-xl transition-all duration-150 md:flex",
              editMode || dragging
                ? "pointer-events-auto translate-y-0 opacity-100"
                : "translate-y-1 opacity-0 group-hover/widget:pointer-events-auto group-hover/widget:translate-y-0 group-hover/widget:opacity-100"
            )}
          >
            <button
              type="button"
              onPointerDown={startDrag}
              onPointerMove={onDragMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              title={tb.dragWidgetHint}
              className="flex h-6 items-center gap-1 rounded-full px-2 text-white/85 transition-colors hover:bg-white/15 cursor-grab active:cursor-grabbing"
            >
              <GripHorizontal className="h-3.5 w-3.5 accent-text" />
              <span className="select-none">{tb.dragWidgetHint}</span>
            </button>

            {onSettings && (
              <button
                type="button"
                data-widget-action="settings"
                onClick={onSettings}
                aria-label="Widget settings"
                className="flex h-6 w-6 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/15 cursor-pointer"
              >
                <SlidersHorizontal className="h-3 w-3" />
              </button>
            )}

            <button
              type="button"
              data-widget-action="remove"
              onClick={() => onRemove(widget.id)}
              title={tb.removeWidget}
              aria-label={tb.removeWidget}
              className="flex h-6 w-6 items-center justify-center rounded-full text-rose-300 transition-colors hover:bg-rose-500/25 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {children}
      </div>
    </>
  );
}
