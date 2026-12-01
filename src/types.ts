export type NodeType = "folder" | "bookmark";

export type NativeAppId =
  | "calculator"
  | "notes"
  | "sticky-notes"
  | "speedtest"
  | "devtools"
  | "calendar"
  | "history"
  | "folder-tree"
  | "focus";

export interface NodeMetaOverlay {
  pinned?: boolean;
  dockOrder?: number;
  onDesktop?: boolean;
  iconDataUrl?: string;
  fallbackPreset?: string;
  accentColor?: string;
}

export interface BookmarkNode {
  id: string;
  /** Underlying real Chrome Bookmark ID when synced live with chrome.bookmarks */
  chromeId?: string;
  parentId: string | null;
  type: NodeType;
  title: string;
  url?: string;
  order: number;
  /** Independent display order inside the Bottom OS Dock */
  dockOrder?: number;
  /** Pinned directly to the bottom OS Dock */
  pinned?: boolean;
  /** Shown as a shortcut icon on the Desktop canvas */
  onDesktop?: boolean;
  /** High-resolution cached icon (DataURL or crisp URL) */
  iconDataUrl?: string;
  /** Curated default preset ID used when no HD icon is available or overridden */
  fallbackPreset?: string;
  /** Optional custom tint color for folders */
  accentColor?: string;
  /** Special visual styling for system folders or Other Bookmarks */
  specialVariant?: "suggested" | "tools" | "other-bookmarks";
  /** True for immutable TabOS system folders & native tools (never written to Chrome Bookmarks) */
  isSystem?: boolean;
  /** Present on native TabOS Tools (opens as a Desktop Window instead of a web tab) */
  nativeAppId?: NativeAppId;
  createdAt: number;
}

export interface BackgroundItem {
  id: string;
  nameFa: string;
  nameEn: string;
  kind: "live" | "mesh" | "image";
  value: string;
  isCustom?: boolean;
  createdAt: number;
}

export type GlassPresetId =
  | "crystal"
  | "frosted"
  | "obsidian"
  | "prism"
  | "custom";

export interface LiquidGlassConfig {
  preset: GlassPresetId;
  /** Backdrop blur in px (4..48) */
  blur: number;
  /** Surface tint opacity in % (4..55) */
  opacity: number;
  /** Backdrop saturation in % (110..260) */
  saturation: number;
  /** Specular Fresnel rim glow in % (10..100) */
  borderGlow: number;
  /** Chromatic / refraction intensity in % (0..100) */
  refraction: number;
  /** Harmonious accent color hex */
  accentColor: string;
}

export type LayoutMode = "zen" | "balanced" | "bookmarks-max";
export type PerfMode = "auto" | "eco" | "balanced" | "ultra";

export interface DockConfig {
  iconSize: number;
  magnification: boolean;
  magnificationScale: number;
  showLabels: boolean;
  pinnedSystemApps: NativeAppId[];
}

export interface LayoutConfig {
  mode: LayoutMode;
  showClock: boolean;
  showCalendar: boolean;
  showSearch: boolean;
  showActivityWidget: boolean;
  bookmarkStyle: "squircle" | "card";
  iconSize: "sm" | "md" | "lg";
  /** Icon corner radius in % (0 = original unclipped shape, 50 = circle) */
  iconRadius?: number;
}

export type SearchEngineCategory = "ai" | "global" | "iranian";

export interface SearchEngineItem {
  id: string;
  name: string;
  nameFa?: string;
  category: SearchEngineCategory;
  /** URL template where %s is replaced with encoded query */
  urlTemplate: string;
  /** Short crisp glyph or abbreviation shown in the glass badge */
  badge: string;
  color: string;
  isCustom?: boolean;
}

export type ClockFontId =
  | "vazirmatn"
  | "sf-rounded"
  | "sf-thin"
  | "serif-editorial"
  | "mono-code";

export type ClockStyleId =
  | "flip-glass"
  | "liquid-glass"
  | "neon-terminal"
  | "ring-orbital"
  | "analog"
  | "stacked";

export type ClockColorTheme =
  | "crystal"
  | "aurora"
  | "prism"
  | "chrome"
  | "accent"
  | "custom";

export type DateBarStyle = "pill" | "minimal" | "split";

export interface ClockConfig {
  font: ClockFontId;
  style: ClockStyleId;
  colorTheme: ClockColorTheme;
  customColor: string;
  /** Font scale in px (56..148) */
  fontSize: number;
  /** Letter spacing in px (-6..12) */
  letterSpacing: number;
  /** Glow intensity (0..100) */
  glow: number;
  weight: "light" | "semibold" | "extrabold";
  persianDigits: boolean;
  dateStyle: DateBarStyle;
  showJalali: boolean;
  showHijri: boolean;
  showGregorian: boolean;
  showDayProgress: boolean;
  showGreeting: boolean;
  customGreeting: string;
}

export type DesktopWidgetType =
  | "clock"
  | "search"
  | "ai-search"
  | "web-search"
  | "calendar"
  | "activity"
  | "speedtest";

export type WorkspaceColor =
  | "blue"
  | "cyan"
  | "green"
  | "purple"
  | "pink"
  | "red"
  | "orange"
  | "yellow"
  | "grey";

export interface SavedWorkspaceTab {
  title: string;
  url: string;
  favIconUrl?: string;
}

export interface WorkspaceProfile {
  id: string;
  name: string;
  color: WorkspaceColor;
  createdAt: number;
  updatedAt?: number;
  savedTabs?: SavedWorkspaceTab[];
}

export interface DesktopWindowInstance {
  id: string;
  kind: "native" | "web";
  title: string;
  nativeAppId?: NativeAppId;
  url?: string;
  iconDataUrl?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  minimized: boolean;
  maximized: boolean;
  zIndex: number;
}

export interface WorkspaceTabInfo {
  id: number;
  title: string;
  url: string;
  favIconUrl?: string;
  active: boolean;
}

export interface DesktopWidgetItem {
  id: string;
  type: DesktopWidgetType;
  enabled: boolean;
  /** Position in % of desktop viewport (0..100) */
  x: number;
  y: number;
}

export interface AppSettings {
  lang: "fa" | "en";
  theme: "dark" | "light";
  calendarType: "jalali" | "gregorian" | "hijri";
  clock24h: boolean;
  showSeconds: boolean;
  clock: ClockConfig;
  widgets: DesktopWidgetItem[];
  activeBgId: string;
  bgBlur: number;
  bgDim: number;
  searchMode: "search" | "ai";
  defaultSearchId: string;
  activeEngineId: string;
  defaultAiId: string;
  customEngines: SearchEngineItem[];
  glass: LiquidGlassConfig;
  layout: LayoutConfig;
  dock?: DockConfig;
  osMode?: "single" | "workspace";
  workspaces?: WorkspaceProfile[];
  activeWorkspaceId?: string | null;
  desktopLocked?: boolean;
  perfMode?: PerfMode;
}

export interface BrowserHistoryItem {
  id: string;
  title: string;
  url: string;
  lastVisitTime: number;
  visitCount?: number;
}

export interface RecentTabItem {
  id: string;
  sessionId?: string;
  tabId?: number;
  title: string;
  url: string;
  status: "open" | "closed";
  timestamp: number;
  favIconUrl?: string;
}

export interface ChromeRootFolderPreview {
  id: string;
  title: string;
  itemCount: number;
  rawNode: unknown;
}
