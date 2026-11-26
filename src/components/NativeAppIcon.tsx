import {
  Calculator,
  Calendar,
  Code2,
  FolderTree,
  Gauge,
  History,
  NotebookPen,
  StickyNote,
  Timer,
} from "lucide-react";
import type { NativeAppId } from "../types";
import { getNativeAppDef } from "../lib/systemFolders";
import { cn } from "../lib/utils";

const NATIVE_ICON_MAP: Record<NativeAppId, typeof Calculator> = {
  calculator: Calculator,
  notes: NotebookPen,
  "sticky-notes": StickyNote,
  speedtest: Gauge,
  devtools: Code2,
  calendar: Calendar,
  history: History,
  "folder-tree": FolderTree,
  focus: Timer,
};

interface NativeAppIconProps {
  appId: NativeAppId;
  className?: string;
  glyphClassName?: string;
}

export function NativeAppIcon({
  appId,
  className,
  glyphClassName,
}: NativeAppIconProps) {
  const def = getNativeAppDef(appId);
  const Icon = NATIVE_ICON_MAP[appId] || Calculator;

  return (
    <div
      style={{ background: def.gradient }}
      className={cn(
        "flex h-full w-full items-center justify-center rounded-[22%] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.35)]",
        className
      )}
    >
      <Icon
        style={{ color: def.iconColor }}
        className={cn("h-[52%] w-[52%] drop-shadow-xs", glyphClassName)}
      />
    </div>
  );
}
