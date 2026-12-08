import { useEffect, useRef, useState } from "react";
import {
  Check,
  Clock,
  Database,
  Download,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  LayoutGrid,
  Link2,
  Moon,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import type {
  AppSettings,
  BackgroundItem,
  ClockColorTheme,
  ClockFontId,
  ClockStyleId,
  DateBarStyle,
  DockConfig,
  GlassPresetId,
  LayoutMode,
  NativeAppId,
} from "../types";
import { ACCENT_PALETTE, BUILTIN_BACKGROUNDS, GLASS_PRESETS } from "../lib/db";
import { NATIVE_APPS } from "../lib/systemFolders";
import { fmt, getLocale } from "../lib/i18n";
import {
  checkForTabOsUpdate,
  downloadReleaseDirect,
  getCachedUpdateInfo,
  getInstalledVersion,
  type TabOsReleaseInfo,
} from "../lib/updateChecker";
import { cn, formatDigits, normalizeUrl, uid } from "../lib/utils";
import { ClockWidget } from "./ClockWidget";
import { NativeAppIcon } from "./NativeAppIcon";

export type StudioTab = "glass" | "clock" | "wallpapers" | "dock" | "layout" | "data";

interface StudioModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: StudioTab;
  settings: AppSettings;
  customBackgrounds: BackgroundItem[];
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onAddCustomBackground: (bg: BackgroundItem) => void;
  onDeleteCustomBackground: (id: string) => void;
  onExportJsonBackup: () => void;
  onUpdateInfoChange?: (info: TabOsReleaseInfo | null) => void;
}

export function StudioModal({
  open,
  onOpenChange,
  initialTab,
  settings,
  customBackgrounds,
  onUpdateSettings,
  onAddCustomBackground,
  onDeleteCustomBackground,
  onExportJsonBackup,
  onUpdateInfoChange,
}: StudioModalProps) {
  const loc = getLocale(settings.lang);
  const t = loc.studio;
  const [tab, setTab] = useState<StudioTab>(initialTab || "glass");
  const [bgUrlInput, setBgUrlInput] = useState("");
  const [updateInfo, setUpdateInfo] = useState<TabOsReleaseInfo | null>(() =>
    getCachedUpdateInfo()
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && initialTab) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  const allBackgrounds = [...customBackgrounds, ...BUILTIN_BACKGROUNDS];

  const updateGlass = (partial: Partial<AppSettings["glass"]>) => {
    onUpdateSettings({
      glass: {
        ...settings.glass,
        preset: "custom",
        ...partial,
      },
    });
  };

  const applyGlassPreset = (presetId: Exclude<GlassPresetId, "custom">) => {
    const p = GLASS_PRESETS[presetId];
    onUpdateSettings({
      glass: {
        ...p.config,
        accentColor: settings.glass.accentColor,
      },
    });
  };

  const updateLayout = (partial: Partial<AppSettings["layout"]>) => {
    onUpdateSettings({
      layout: {
        ...settings.layout,
        ...partial,
      },
    });
  };

  const applyLayoutMode = (mode: LayoutMode) => {
    if (mode === "zen") {
      updateLayout({
        mode: "zen",
        showClock: true,
        showCalendar: false,
        showSearch: true,
        showActivityWidget: false,
        bookmarkStyle: "squircle",
      });
    } else if (mode === "balanced") {
      updateLayout({
        mode: "balanced",
        showClock: true,
        showCalendar: true,
        showSearch: true,
        showActivityWidget: false,
      });
    } else {
      updateLayout({
        mode: "bookmarks-max",
        showClock: false,
        showCalendar: false,
        showSearch: true,
        showActivityWidget: false,
      });
    }
  };

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.readAsDataURL(file);
      });
      if (!dataUrl) continue;
      const newBg: BackgroundItem = {
        id: uid("bg"),
        nameFa: file.name.replace(/\.[^.]+$/, ""),
        nameEn: file.name.replace(/\.[^.]+$/, ""),
        kind: "image",
        value: dataUrl,
        isCustom: true,
        createdAt: Date.now() + i,
      };
      onAddCustomBackground(newBg);
      if (i === 0) {
        onUpdateSettings({ activeBgId: newBg.id });
      }
    }
    e.target.value = "";
  };

  const handleAddUrlBg = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeUrl(bgUrlInput);
    if (!cleaned) return;
    const newBg: BackgroundItem = {
      id: uid("bg"),
      nameFa: t.customWebBg,
      nameEn: t.customWebBg,
      kind: "image",
      value: cleaned,
      isCustom: true,
      createdAt: Date.now(),
    };
    onAddCustomBackground(newBg);
    onUpdateSettings({ activeBgId: newBg.id });
    setBgUrlInput("");
  };

  const dockCfg: DockConfig = settings.dock || {
    iconSize: 36,
    magnification: true,
    magnificationScale: 1.8,
    showLabels: true,
    pinnedSystemApps: ["devtools", "calendar", "history", "folder-tree", "focus"],
  };

  const updateDock = (partial: Partial<DockConfig>) => {
    onUpdateSettings({
      dock: { ...dockCfg, ...partial },
    });
  };

  const toggleDockSystemApp = (appId: NativeAppId) => {
    const exists = dockCfg.pinnedSystemApps.includes(appId);
    const next = exists
      ? dockCfg.pinnedSystemApps.filter((id) => id !== appId)
      : [...dockCfg.pinnedSystemApps, appId];
    updateDock({ pinnedSystemApps: next });
  };

  const navItems: Array<{ id: StudioTab; label: string; icon: typeof Sparkles }> =
    [
      { id: "glass", label: t.tabGlass, icon: Sparkles },
      { id: "clock", label: t.tabClock, icon: Clock },
      { id: "wallpapers", label: t.tabWallpapers, icon: ImageIcon },
      { id: "dock", label: t.tabDock, icon: Layers },
      { id: "layout", label: t.tabLayout, icon: LayoutGrid },
      { id: "data", label: t.tabData, icon: Database },
    ];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md" />
        <Dialog.Content
          dir={settings.lang === "fa" ? "rtl" : "ltr"}
          className="liquid-glass-modal fixed left-1/2 top-1/2 z-50 flex max-h-[88vh] w-[calc(100vw-24px)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[30px] text-glass-primary outline-none"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between border-b border-white/12 px-5 py-4">
            <Dialog.Title className="text-sm font-extrabold sm:text-base">
              {t.title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={loc.common.close}
                className="liquid-pill flex h-10 w-10 items-center justify-center rounded-full text-glass-secondary cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* 2-Pane Body (stacks cleanly on mobile 375px) */}
          <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
            {/* Sidebar Navigation */}
            <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/12 p-3 sm:w-52 sm:flex-col sm:border-e sm:border-b-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      "flex min-h-10 shrink-0 items-center gap-2.5 rounded-2xl px-3.5 text-xs font-bold transition-all cursor-pointer",
                      active
                        ? "bg-white/18 text-glass-primary shadow-sm"
                        : "text-glass-muted hover:bg-white/8 hover:text-glass-primary"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "accent-text" : "text-glass-muted"
                      )}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Content Area */}
            <div className="glass-scroll flex-1 overflow-y-auto p-5">
              {/* TAB 1: LIQUID GLASS CUSTOMIZER */}
              {tab === "glass" && (
                <div className="flex flex-col gap-5">
                  <div>
                    <div className="mb-2.5 text-xs font-bold text-glass-secondary">
                      {t.glassPresetLabel}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(
                        Object.keys(GLASS_PRESETS) as Array<
                          Exclude<GlassPresetId, "custom">
                        >
                      ).map((key) => {
                        const preset = GLASS_PRESETS[key];
                        const isActive = settings.glass.preset === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => applyGlassPreset(key)}
                            className={cn(
                              "liquid-glass flex min-h-12 items-center justify-between rounded-2xl px-3.5 py-2.5 text-start text-xs font-bold transition-all cursor-pointer",
                              isActive && "ring-2 ring-white"
                            )}
                          >
                            <span>
                              {settings.lang === "fa"
                                ? preset.nameFa
                                : preset.nameEn}
                            </span>
                            {isActive && (
                              <Check className="h-4 w-4 shrink-0 accent-text" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sliders */}
                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/12 bg-white/5 p-4 sm:grid-cols-2">
                    <SliderRow
                      label={t.glassBlurLabel}
                      value={`${formatDigits(settings.glass.blur, settings.lang)}px`}
                      min={4}
                      max={48}
                      num={settings.glass.blur}
                      onChange={(v) => updateGlass({ blur: v })}
                    />
                    <SliderRow
                      label={t.glassOpacityLabel}
                      value={`${formatDigits(settings.glass.opacity, settings.lang)}%`}
                      min={4}
                      max={55}
                      num={settings.glass.opacity}
                      onChange={(v) => updateGlass({ opacity: v })}
                    />
                    <SliderRow
                      label={t.glassSatLabel}
                      value={`${formatDigits(settings.glass.saturation, settings.lang)}%`}
                      min={110}
                      max={260}
                      num={settings.glass.saturation}
                      onChange={(v) => updateGlass({ saturation: v })}
                    />
                    <SliderRow
                      label={t.glassGlowLabel}
                      value={`${formatDigits(settings.glass.borderGlow, settings.lang)}%`}
                      min={10}
                      max={100}
                      num={settings.glass.borderGlow}
                      onChange={(v) => updateGlass({ borderGlow: v })}
                    />
                    <div className="sm:col-span-2">
                      <SliderRow
                        label={t.glassRefractionLabel}
                        value={`${formatDigits(settings.glass.refraction, settings.lang)}%`}
                        min={0}
                        max={100}
                        num={settings.glass.refraction}
                        onChange={(v) => updateGlass({ refraction: v })}
                      />
                    </div>
                  </div>

                  {/* Accent Swatches */}
                  <div>
                    <div className="mb-2.5 text-xs font-bold text-glass-secondary">
                      {t.accentColorLabel}
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {ACCENT_PALETTE.map((c) => {
                        const active = settings.glass.accentColor === c.hex;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                glass: { ...settings.glass, accentColor: c.hex },
                              })
                            }
                            title={settings.lang === "fa" ? c.nameFa : c.nameEn}
                            style={{ backgroundColor: c.hex }}
                            className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-full border border-white/40 transition-transform cursor-pointer",
                              active && "scale-110 ring-2 ring-white"
                            )}
                          >
                            {active && (
                              <Check className="h-4 w-4 text-slate-950" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 1B: CLOCK & TYPOGRAPHY STUDIO */}
              {tab === "clock" && (
                <div className="flex flex-col gap-5">
                  {/* Sticky Live Interactive Clock Preview Stage */}
                  <div className="sticky top-0 z-20 -mx-1 overflow-hidden rounded-[24px] border border-white/15 bg-gradient-to-br from-[#04070f] via-[#09101f] to-[#050912] px-4 py-5 shadow-xl backdrop-blur-2xl">
                    <div className="dev-dot-grid pointer-events-none absolute inset-0 opacity-60" />
                    <span className="absolute start-3 top-2.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-glass-secondary backdrop-blur-md">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                      {t.clockLivePreview}
                    </span>
                    <div className="relative z-10 flex min-h-[155px] items-center justify-center pt-3">
                      <div className="origin-center scale-[0.68] sm:scale-[0.76]">
                        <ClockWidget
                          lang={settings.lang}
                          clock24h={settings.clock24h}
                          showSeconds={settings.showSeconds}
                          clock={settings.clock}
                          onToggle24h={() =>
                            onUpdateSettings({ clock24h: !settings.clock24h })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* 6 Architectural Clock Styles */}
                  <div>
                    <div className="mb-2 text-xs font-bold text-glass-secondary">
                      {t.clockStyleLabel}
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {(
                        [
                          { id: "flip-glass", label: t.clockFlipGlass },
                          { id: "liquid-glass", label: t.clockLiquidGlass },
                          { id: "neon-terminal", label: t.clockNeonTerminal },
                          { id: "ring-orbital", label: t.clockOrbital },
                          { id: "analog", label: t.clockAnalog },
                          { id: "stacked", label: t.clockStacked },
                        ] as Array<{ id: ClockStyleId; label: string }>
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              clock: { ...settings.clock, style: st.id },
                            })
                          }
                          className={cn(
                            "liquid-pill min-h-11 rounded-2xl px-3 text-xs font-bold cursor-pointer",
                            settings.clock.style === st.id &&
                              "bg-white/22 ring-2 ring-white text-glass-primary"
                          )}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 6 Clock Color & Gradient Themes */}
                  <div>
                    <div className="mb-2 text-xs font-bold text-glass-secondary">
                      {t.clockColorLabel}
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {(
                        [
                          { id: "crystal", label: t.colorCrystal, swatch: "linear-gradient(135deg,#fff,#cbd5e1)" },
                          { id: "aurora", label: t.colorAurora, swatch: "linear-gradient(135deg,#34d399,#38bdf8,#818cf8)" },
                          { id: "prism", label: t.colorPrism, swatch: "linear-gradient(135deg,#fdba74,#f472b6,#a78bfa)" },
                          { id: "chrome", label: t.colorChrome, swatch: "linear-gradient(180deg,#fff,#94a3b8,#f8fafc)" },
                          { id: "accent", label: t.colorAccent, swatch: "var(--lg-accent)" },
                          { id: "custom", label: t.colorCustom, swatch: settings.clock.customColor },
                        ] as Array<{ id: ClockColorTheme; label: string; swatch: string }>
                      ).map((ct) => (
                        <button
                          key={ct.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              clock: { ...settings.clock, colorTheme: ct.id },
                            })
                          }
                          className={cn(
                            "liquid-pill flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-bold cursor-pointer",
                            settings.clock.colorTheme === ct.id &&
                              "bg-white/22 ring-1 ring-white text-glass-primary"
                          )}
                        >
                          <span
                            style={{ background: ct.swatch }}
                            className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                          />
                          <span className="truncate">{ct.label}</span>
                        </button>
                      ))}
                    </div>

                    {settings.clock.colorTheme === "custom" && (
                      <div className="mt-2.5 flex items-center gap-3">
                        <input
                          type="color"
                          value={settings.clock.customColor}
                          onChange={(e) =>
                            onUpdateSettings({
                              clock: {
                                ...settings.clock,
                                customColor: e.target.value,
                              },
                            })
                          }
                          className="h-10 w-14 cursor-pointer rounded-xl border border-white/25 bg-transparent p-1"
                        />
                        <span
                          dir="ltr"
                          className="font-mono text-xs font-bold text-glass-secondary"
                        >
                          {settings.clock.customColor.toUpperCase()}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Font Family & Weight */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-2 text-xs font-bold text-glass-secondary">
                        {t.clockFontLabel}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: "vazirmatn", label: t.fontVazirmatn },
                            { id: "sf-rounded", label: t.fontSfRounded },
                            { id: "sf-thin", label: t.fontSfThin },
                            { id: "serif-editorial", label: t.fontSerif },
                            { id: "mono-code", label: t.fontMono },
                          ] as Array<{ id: ClockFontId; label: string }>
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                clock: { ...settings.clock, font: f.id },
                              })
                            }
                            className={cn(
                              "liquid-pill min-h-9 rounded-xl px-2.5 text-[11px] font-bold cursor-pointer",
                              settings.clock.font === f.id &&
                                "bg-white/22 ring-1 ring-white text-glass-primary"
                            )}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 text-xs font-bold text-glass-secondary">
                        {t.clockWeightLabel}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: "light", label: t.weightLight },
                            { id: "semibold", label: t.weightSemibold },
                            { id: "extrabold", label: t.weightExtrabold },
                          ] as const
                        ).map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                clock: { ...settings.clock, weight: w.id },
                              })
                            }
                            className={cn(
                              "liquid-pill min-h-10 rounded-xl text-xs font-bold cursor-pointer",
                              settings.clock.weight === w.id &&
                                "bg-white/22 ring-1 ring-white"
                            )}
                          >
                            {w.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Fine-Grained Sliders: Size, Spacing, Glow */}
                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/12 bg-white/5 p-4 sm:grid-cols-3">
                    <SliderRow
                      label={t.clockSizeLabel}
                      value={`${formatDigits(settings.clock.fontSize, settings.lang)}px`}
                      min={56}
                      max={144}
                      num={settings.clock.fontSize}
                      onChange={(v) =>
                        onUpdateSettings({
                          clock: { ...settings.clock, fontSize: v },
                        })
                      }
                    />
                    <SliderRow
                      label={t.clockSpacingLabel}
                      value={`${formatDigits(settings.clock.letterSpacing, settings.lang)}px`}
                      min={-6}
                      max={12}
                      num={settings.clock.letterSpacing}
                      onChange={(v) =>
                        onUpdateSettings({
                          clock: { ...settings.clock, letterSpacing: v },
                        })
                      }
                    />
                    <SliderRow
                      label={t.clockGlowLabel}
                      value={`${formatDigits(settings.clock.glow, settings.lang)}%`}
                      min={0}
                      max={100}
                      num={settings.clock.glow}
                      onChange={(v) =>
                        onUpdateSettings({
                          clock: { ...settings.clock, glow: v },
                        })
                      }
                    />
                  </div>

                  {/* Date Bar & Greeting Customization */}
                  <div className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-white/5 p-4">
                    <div className="text-xs font-extrabold text-glass-secondary">
                      {t.dateSectionLabel}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "pill", label: t.dateStylePill },
                          { id: "minimal", label: t.dateStyleMinimal },
                          { id: "split", label: t.dateStyleSplit },
                        ] as Array<{ id: DateBarStyle; label: string }>
                      ).map((ds) => (
                        <button
                          key={ds.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              clock: { ...settings.clock, dateStyle: ds.id },
                            })
                          }
                          className={cn(
                            "liquid-pill min-h-9 rounded-xl px-2 text-[11px] font-bold cursor-pointer",
                            settings.clock.dateStyle === ds.id &&
                              "bg-white/22 ring-1 ring-white text-glass-primary"
                          )}
                        >
                          {ds.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {(
                        [
                          { key: "showJalali", label: t.showJalali },
                          { key: "showHijri", label: t.showHijri },
                          { key: "showGregorian", label: t.showGregorian },
                          { key: "showDayProgress", label: t.showDayProgress },
                          { key: "showGreeting", label: t.showGreeting },
                          { key: "persianDigits", label: t.clockPersianDigits },
                        ] as const
                      ).map((row) => (
                        <label
                          key={row.key}
                          className="flex min-h-9 items-center justify-between rounded-xl px-2 hover:bg-white/8 cursor-pointer"
                        >
                          <span className="text-xs font-semibold text-glass-primary">
                            {row.label}
                          </span>
                          <input
                            type="checkbox"
                            checked={settings.clock[row.key]}
                            onChange={(e) =>
                              onUpdateSettings({
                                clock: {
                                  ...settings.clock,
                                  [row.key]: e.target.checked,
                                },
                              })
                            }
                            className="h-4 w-4 accent-white"
                          />
                        </label>
                      ))}

                      <label className="flex min-h-9 items-center justify-between rounded-xl px-2 hover:bg-white/8 cursor-pointer">
                        <span className="text-xs font-semibold text-glass-primary">
                          {t.clockShowSeconds}
                        </span>
                        <input
                          type="checkbox"
                          checked={settings.showSeconds}
                          onChange={(e) =>
                            onUpdateSettings({ showSeconds: e.target.checked })
                          }
                          className="h-4 w-4 accent-white"
                        />
                      </label>

                      <label className="flex min-h-9 items-center justify-between rounded-xl px-2 hover:bg-white/8 cursor-pointer">
                        <span className="text-xs font-semibold text-glass-primary">
                          {t.clock24h}
                        </span>
                        <input
                          type="checkbox"
                          checked={settings.clock24h}
                          onChange={(e) =>
                            onUpdateSettings({ clock24h: e.target.checked })
                          }
                          className="h-4 w-4 accent-white"
                        />
                      </label>
                    </div>

                    {settings.clock.showGreeting && (
                      <input
                        type="text"
                        value={settings.clock.customGreeting}
                        onChange={(e) =>
                          onUpdateSettings({
                            clock: {
                              ...settings.clock,
                              customGreeting: e.target.value,
                            },
                          })
                        }
                        placeholder={t.greetingPlaceholder}
                        className="liquid-input h-10 w-full rounded-xl px-3 text-xs outline-none"
                      />
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: WALLPAPERS */}
              {tab === "wallpapers" && (
                <div className="flex flex-col gap-4">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFilesSelected}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/30 bg-white/6 p-4 text-xs font-bold text-glass-primary transition-colors hover:bg-white/12 cursor-pointer"
                  >
                    <ImagePlus className="h-5 w-5 accent-text" />
                    <span>{t.uploadBgBtn}</span>
                  </button>

                  <form
                    onSubmit={handleAddUrlBg}
                    className="flex flex-col gap-2 sm:flex-row"
                  >
                    <div className="relative flex-1">
                      <Link2 className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-glass-muted" />
                      <input
                        type="text"
                        dir="ltr"
                        value={bgUrlInput}
                        onChange={(e) => setBgUrlInput(e.target.value)}
                        placeholder={t.bgUrlPlaceholder}
                        className="liquid-input h-11 w-full rounded-2xl ps-9 pe-3 text-xs outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="liquid-pill min-h-11 rounded-2xl px-4 text-xs font-bold text-glass-primary cursor-pointer"
                    >
                      {t.addBgUrl}
                    </button>
                  </form>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {allBackgrounds.map((bg) => {
                      const active = settings.activeBgId === bg.id;
                      return (
                        <div
                          key={bg.id}
                          onClick={() =>
                            onUpdateSettings({ activeBgId: bg.id })
                          }
                          className={cn(
                            "relative h-24 overflow-hidden rounded-2xl border border-white/20 cursor-pointer",
                            active && "ring-2 ring-white"
                          )}
                        >
                          {bg.kind === "live" ? (
                            <div
                              style={{
                                background:
                                  "radial-gradient(60% 60% at 25% 25%, rgba(16,185,129,0.38), transparent), radial-gradient(60% 60% at 80% 70%, rgba(56,189,248,0.38), transparent), #03050a",
                              }}
                              className="flex h-full w-full items-center justify-center font-mono text-[10px] font-bold text-emerald-300"
                            >
                              ● LIVE
                            </div>
                          ) : bg.kind === "mesh" ? (
                            <div
                              style={{ background: bg.value }}
                              className="h-full w-full"
                            />
                          ) : (
                            <img
                              src={bg.value}
                              alt={bg.nameEn}
                              className="h-full w-full object-cover"
                            />
                          )}
                          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-2 py-1.5 text-[10px] font-bold text-white">
                            <span className="truncate">
                              {settings.lang === "fa" ? bg.nameFa : bg.nameEn}
                            </span>
                            {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </div>
                          {bg.isCustom && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteCustomBackground(bg.id);
                              }}
                              className="absolute end-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-rose-300 hover:bg-rose-600 hover:text-white cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/12 bg-white/5 p-4 sm:grid-cols-2">
                    <SliderRow
                      label={t.bgBlurLabel}
                      value={`${formatDigits(settings.bgBlur, settings.lang)}px`}
                      min={0}
                      max={28}
                      num={settings.bgBlur}
                      onChange={(v) => onUpdateSettings({ bgBlur: v })}
                    />
                    <SliderRow
                      label={t.bgDimLabel}
                      value={`${formatDigits(settings.bgDim, settings.lang)}%`}
                      min={0}
                      max={65}
                      num={settings.bgDim}
                      onChange={(v) => onUpdateSettings({ bgDim: v })}
                    />
                  </div>
                </div>
              )}

              {/* TAB: DOCK CUSTOMIZATION STUDIO */}
              {tab === "dock" && (
                <div className="flex flex-col gap-5">
                  <div className="flex flex-col gap-4 rounded-2xl border border-white/12 bg-white/5 p-4">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-glass-secondary">
                        <span>{t.dockSizeLabel}</span>
                        <span className="font-mono text-[11px] text-glass-muted">
                          {dockCfg.iconSize}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={36}
                        max={60}
                        step={2}
                        value={dockCfg.iconSize}
                        onChange={(e) =>
                          updateDock({ iconSize: Number(e.target.value) })
                        }
                        className="h-1.5 w-full cursor-pointer accent-sky-400"
                      />
                    </div>

                    <label className="flex min-h-10 items-center justify-between rounded-xl px-2 hover:bg-white/8 cursor-pointer">
                      <span className="text-xs font-semibold text-glass-primary">
                        {t.dockMagToggle}
                      </span>
                      <input
                        type="checkbox"
                        checked={dockCfg.magnification}
                        onChange={(e) =>
                          updateDock({ magnification: e.target.checked })
                        }
                        className="h-4 w-4 accent-sky-400"
                      />
                    </label>

                    {dockCfg.magnification && (
                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-glass-secondary">
                          <span>{t.dockMagScale}</span>
                          <span className="font-mono text-[11px] text-glass-muted">
                            {dockCfg.magnificationScale.toFixed(1)}×
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1.1}
                          max={1.8}
                          step={0.1}
                          value={dockCfg.magnificationScale}
                          onChange={(e) =>
                            updateDock({
                              magnificationScale: Number(e.target.value),
                            })
                          }
                          className="h-1.5 w-full cursor-pointer accent-sky-400"
                        />
                      </div>
                    )}

                    <label className="flex min-h-10 items-center justify-between rounded-xl px-2 hover:bg-white/8 cursor-pointer">
                      <span className="text-xs font-semibold text-glass-primary">
                        {t.dockShowLabels}
                      </span>
                      <input
                        type="checkbox"
                        checked={dockCfg.showLabels}
                        onChange={(e) =>
                          updateDock({ showLabels: e.target.checked })
                        }
                        className="h-4 w-4 accent-sky-400"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col gap-2 rounded-2xl border border-white/12 bg-white/5 p-4">
                    <div className="mb-1 text-xs font-bold text-glass-secondary">
                      {t.dockSystemAppsTitle}
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {NATIVE_APPS.map((app) => {
                        const checked = dockCfg.pinnedSystemApps.includes(app.id);
                        return (
                          <label
                            key={app.id}
                            className="flex min-h-11 items-center justify-between gap-2.5 rounded-xl bg-white/[0.04] px-3 py-2 transition-colors hover:bg-white/10 cursor-pointer"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="h-7 w-7 shrink-0">
                                <NativeAppIcon appId={app.id} />
                              </div>
                              <span className="truncate text-xs font-semibold text-glass-primary">
                                {settings.lang === "fa"
                                  ? app.titleFa
                                  : app.titleEn}
                              </span>
                            </div>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDockSystemApp(app.id)}
                              className="h-4 w-4 shrink-0 accent-sky-400"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: LAYOUT & STRUCTURE */}
              {tab === "layout" && (
                <div className="flex flex-col gap-5">
                  <div>
                    <div className="mb-2 text-xs font-bold text-glass-secondary">
                      {t.perfModeLabel}
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {(
                        [
                          { id: "auto", label: t.perfAuto },
                          { id: "eco", label: t.perfEco },
                          { id: "balanced", label: t.perfBalanced },
                          { id: "ultra", label: t.perfUltra },
                        ] as const
                      ).map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => onUpdateSettings({ perfMode: pm.id })}
                          className={cn(
                            "liquid-pill min-h-10 rounded-xl px-2.5 text-[11px] font-bold cursor-pointer",
                            (settings.perfMode || "auto") === pm.id &&
                              "bg-white/22 ring-2 ring-white text-glass-primary"
                          )}
                        >
                          {pm.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-bold text-glass-secondary">
                      {t.layoutModeLabel}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(
                        [
                          { id: "zen", label: t.layoutZen },
                          { id: "balanced", label: t.layoutBalanced },
                          { id: "bookmarks-max", label: t.layoutMax },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => applyLayoutMode(m.id)}
                          className={cn(
                            "liquid-pill min-h-11 rounded-2xl px-3 text-xs font-bold cursor-pointer",
                            settings.layout.mode === m.id &&
                              "bg-white/22 ring-2 ring-white text-glass-primary"
                          )}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-2 text-xs font-bold text-glass-secondary">
                        {t.bookmarkStyleLabel}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateLayout({ bookmarkStyle: "squircle" })
                          }
                          className={cn(
                            "liquid-pill min-h-10 rounded-xl px-2 text-xs font-bold cursor-pointer",
                            settings.layout.bookmarkStyle === "squircle" &&
                              "bg-white/22 ring-1 ring-white"
                          )}
                        >
                          {t.styleSquircle}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateLayout({ bookmarkStyle: "card" })
                          }
                          className={cn(
                            "liquid-pill min-h-10 rounded-xl px-2 text-xs font-bold cursor-pointer",
                            settings.layout.bookmarkStyle === "card" &&
                              "bg-white/22 ring-1 ring-white"
                          )}
                        >
                          {t.styleCard}
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 text-xs font-bold text-glass-secondary">
                        {t.iconSizeLabel}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: "sm", label: t.sizeSm },
                            { id: "md", label: t.sizeMd },
                            { id: "lg", label: t.sizeLg },
                          ] as const
                        ).map((sz) => (
                          <button
                            key={sz.id}
                            type="button"
                            onClick={() => updateLayout({ iconSize: sz.id })}
                            className={cn(
                              "liquid-pill min-h-10 rounded-xl text-xs font-bold cursor-pointer",
                              settings.layout.iconSize === sz.id &&
                                "bg-white/22 ring-1 ring-white"
                            )}
                          >
                            {sz.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Icon Corner Radius Control (0% = Original Unclipped Shape → 50% = Circle) */}
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs font-bold text-glass-secondary">
                        <span>{t.iconRadiusLabel}</span>
                        <span className="font-mono text-[11px] text-glass-muted">
                          {settings.layout.iconRadius ?? 0}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={50}
                        step={2}
                        value={settings.layout.iconRadius ?? 0}
                        onChange={(e) =>
                          updateLayout({ iconRadius: Number(e.target.value) })
                        }
                        className="mb-2.5 h-1.5 w-full cursor-pointer accent-sky-400"
                      />
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {(
                          [
                            { val: 0, label: t.radiusNone },
                            { val: 18, label: t.radiusSoft },
                            { val: 30, label: t.radiusSquircle },
                            { val: 50, label: t.radiusCircle },
                          ] as const
                        ).map((preset) => (
                          <button
                            key={preset.val}
                            type="button"
                            onClick={() =>
                              updateLayout({ iconRadius: preset.val })
                            }
                            className={cn(
                              "liquid-pill min-h-9 rounded-xl px-2 text-[11px] font-bold cursor-pointer",
                              (settings.layout.iconRadius ?? 0) === preset.val &&
                                "bg-white/22 ring-1 ring-white"
                            )}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Individual Widget Toggles */}
                  <div className="flex flex-col gap-2 rounded-2xl border border-white/12 bg-white/5 p-4">
                    <div className="mb-1 text-xs font-bold text-glass-secondary">
                      {t.widgetsToggleLabel}
                    </div>
                    {(
                      [
                        { key: "showClock", label: t.toggleClock },
                        { key: "showCalendar", label: t.toggleCalendar },
                        { key: "showSearch", label: t.toggleSearch },
                        { key: "showActivityWidget", label: t.toggleActivity },
                      ] as const
                    ).map((row) => (
                      <label
                        key={row.key}
                        className="flex min-h-10 items-center justify-between rounded-xl px-2 hover:bg-white/8 cursor-pointer"
                      >
                        <span className="text-xs font-semibold text-glass-primary">
                          {row.label}
                        </span>
                        <input
                          type="checkbox"
                          checked={settings.layout[row.key]}
                          onChange={(e) =>
                            updateLayout({ [row.key]: e.target.checked })
                          }
                          className="h-4 w-4 accent-white"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: DATA, THEME & LANGUAGE */}
              {tab === "data" && (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          theme: settings.theme === "dark" ? "light" : "dark",
                        })
                      }
                      className="liquid-pill flex min-h-12 items-center justify-center gap-2 rounded-2xl text-xs font-bold cursor-pointer"
                    >
                      {settings.theme === "dark" ? (
                        <>
                          <Sun className="h-4 w-4 text-amber-300" />
                          {loc.dock.themeLight}
                        </>
                      ) : (
                        <>
                          <Moon className="h-4 w-4 text-indigo-500" />
                          {loc.dock.themeDark}
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          lang: settings.lang === "fa" ? "en" : "fa",
                        })
                      }
                      className="liquid-pill flex min-h-12 items-center justify-center gap-2 rounded-2xl text-xs font-bold cursor-pointer"
                    >
                      <Globe className="h-4 w-4 accent-text" />
                      {settings.lang === "fa"
                        ? t.switchToEnglish
                        : t.switchToPersian}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onExportJsonBackup}
                    className="liquid-pill flex min-h-12 items-center justify-center gap-2 rounded-2xl text-xs font-bold cursor-pointer"
                  >
                    <Download className="h-4 w-4 accent-text" />
                    {t.exportJsonBookmarks}
                  </button>

                  {/* About TabOS & GitHub Releases Auto-Update Card */}
                  <div className="mt-2 flex flex-col gap-3 rounded-2xl border border-white/12 bg-white/5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-glass-primary">
                          {t.aboutTitle}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-sky-400">
                          {t.createdBy}
                        </div>
                      </div>
                      <span
                        dir="ltr"
                        className="rounded-full border border-white/14 bg-white/8 px-2.5 py-1 font-mono text-[11px] font-bold text-glass-secondary"
                      >
                        v{getInstalledVersion()}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <span className="text-[11px] font-semibold text-glass-muted">
                        {checkingUpdate
                          ? t.checkingUpdate
                          : updateInfo?.hasUpdate
                            ? fmt(t.updateAvailable, {
                                version: updateInfo.latestVersion,
                              })
                            : t.upToDate}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={checkingUpdate}
                          onClick={async () => {
                            setCheckingUpdate(true);
                            const res = await checkForTabOsUpdate(true);
                            setUpdateInfo(res);
                            onUpdateInfoChange?.(res);
                            setCheckingUpdate(false);
                          }}
                          className="liquid-pill inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-glass-primary disabled:opacity-50 cursor-pointer"
                        >
                          {t.checkUpdateBtn}
                        </button>

                        {updateInfo?.hasUpdate && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadReleaseDirect(updateInfo.downloadUrl)
                            }
                            className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 text-[11px] font-bold text-white shadow transition-all hover:bg-emerald-400 active:scale-95 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {fmt(t.downloadUpdateBtn, {
                              version: updateInfo.latestVersion,
                            })}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  num,
  onChange,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  num: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-xs font-semibold text-glass-secondary">
        <span>{label}</span>
        <span className="font-bold text-glass-primary">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={num}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ accentColor: "var(--lg-accent)" }}
      />
    </div>
  );
}
