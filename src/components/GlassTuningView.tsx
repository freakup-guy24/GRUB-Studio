import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImagePlus, RefreshCw, RotateCcw, Upload } from 'lucide-react';
import { PRESET_CATEGORIES } from '../data/presets.ts';
import type {
  BuildSessionSummary,
  GlassLayoutConfig,
  PresetArchetype,
  UiPresetId,
} from '../types/theme.ts';
import { AuthImage } from './AuthImage.tsx';

interface GlassTuningViewProps {
  token: string | null;
  session: BuildSessionSummary;
  onRebuild: (layout: Partial<GlassLayoutConfig>) => Promise<void>;
  onDownload: (kind: 'release' | 'full') => void;
  onAttachFonts: () => void;
  onUploadWallpaper: (file: File) => void;
  onUploadFont: (file: File) => void;
  isGoogleConnected: boolean;
  isRebuilding: boolean;
  isAttachingFonts: boolean;
  downloadingKind: 'release' | 'full' | null;
  onAuthError: () => void;
}

const ACCENT_SWATCHES = [
  { label: 'Orchid', hex: '#B06BFF' },
  { label: 'Lavender', hex: '#A78BFA' },
  { label: 'Rose', hex: '#E292B6' },
  { label: 'Amber', hex: '#E5C07B' },
  { label: 'Silver', hex: '#D4D4DC' },
];

const ARCHETYPE_OPTIONS: Array<{ value: PresetArchetype; label: string }> = [
  { value: 'obsidian-rail', label: 'Obsidian Rail' },
  { value: 'floating-dock', label: 'Floating Icon Dock' },
  { value: 'top-notch-glow', label: 'Top Notch Glow' },
  { value: 'macos-frosted', label: 'macOS Frosted Sheet' },
  { value: 'liquid-pill', label: 'Liquid Pill Bar' },
  { value: 'mist-frost', label: 'Mist Frost Dial' },
  { value: 'split-glass', label: 'Split Glass' },
  { value: 'minimal-bottom', label: 'Minimal Bottom' },
  { value: 'center-card', label: 'Center Card' },
  { value: 'top-island', label: 'Top Island' },
];

const TINT_MODES: Array<{ value: GlassLayoutConfig['tintMode']; label: string }> = [
  { value: 'obsidian', label: 'Obsidian' },
  { value: 'smoke', label: 'Smoke' },
  { value: 'mist', label: 'Mist' },
  { value: 'plum', label: 'Plum' },
  { value: 'mono', label: 'Mono' },
];

const RESOLUTIONS: Array<GlassLayoutConfig['targetResolution']> = [
  '1920x1080',
  '2560x1440',
  '1280x720',
  '3840x2160',
];

export function GlassTuningView({
  token,
  session,
  onRebuild,
  onDownload,
  onAttachFonts,
  onUploadWallpaper,
  onUploadFont,
  isGoogleConnected,
  isRebuilding,
  isAttachingFonts,
  downloadingKind,
  onAuthError,
}: GlassTuningViewProps) {
  const [draft, setDraft] = useState<GlassLayoutConfig>(session.layout);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(session.layout);
  }, [session.layout]);

  const groupedPresets = useMemo(() => {
    const groups = new Map<string, typeof session.presets>();
    for (const cat of PRESET_CATEGORIES) {
      if (cat === 'All') continue;
      groups.set(cat, []);
    }
    for (const p of session.presets) {
      const list = groups.get(p.category) ?? [];
      list.push(p);
      groups.set(p.category, list);
    }
    return Array.from(groups.entries()).filter(([, list]) => list.length > 0);
  }, [session.presets]);

  const update = <K extends keyof GlassLayoutConfig>(key: K, value: GlassLayoutConfig[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const hasChanges = JSON.stringify(draft) !== JSON.stringify(session.layout);

  const intSlider = (
    key:
      | 'panelX'
      | 'panelY'
      | 'panelWidth'
      | 'panelHeight'
      | 'panelRadius'
      | 'blurRadius'
      | 'bgBlur'
      | 'itemFontSize'
      | 'selectedFontSize'
      | 'itemHeight'
      | 'itemSpacing'
      | 'itemPadding'
      | 'iconSize'
      | 'bootTimeoutSec',
    label: string,
    min: number,
    max: number,
    unit: string
  ) => (
    <label key={key} className="block space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#A49EB2]">{label}</span>
        <span className="font-mono text-[#F1EFF5] tabular-nums">
          {draft[key]} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={draft[key]}
        onChange={(e) => update(key, Number(e.target.value))}
        className="w-full accent-[#B06BFF] cursor-pointer"
      />
    </label>
  );

  const pctSlider = (
    key:
      | 'tintOpacity'
      | 'borderOpacity'
      | 'highlightIntensity'
      | 'glowIntensity'
      | 'bgBrightness'
      | 'bgSaturation'
      | 'bgContrast'
      | 'bgDim'
      | 'bgVignette',
    label: string,
    min: number,
    max: number
  ) => (
    <label key={key} className="block space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#A49EB2]">{label}</span>
        <span className="font-mono text-[#F1EFF5] tabular-nums">
          {Math.round(draft[key] * 100)}%
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={draft[key]}
        onChange={(e) => update(key, Number(e.target.value))}
        className="w-full accent-[#B06BFF] cursor-pointer"
      />
    </label>
  );

  const switchPreset = (presetId: UiPresetId) => {
    update('presetId', presetId);
    onRebuild({ presetId });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-4 border border-white/[0.08] bg-[#131119] rounded-xl p-5 space-y-4">
        <div className="space-y-1 pb-2 border-b border-white/[0.07]">
          <h1 className="text-base font-semibold text-[#F1EFF5]">Customize Every Tweak</h1>
          <p className="text-xs text-[#767085] leading-relaxed">
            Adjust preset, background grading, glass surface, menu sizing, typography, chrome
            details, and export naming — then rebuild your ZIP package.
          </p>
        </div>

        {/* Hidden direct uploaders */}
        <input
          ref={bgInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadWallpaper(file);
            e.target.value = '';
          }}
        />
        <input
          ref={fontInputRef}
          type="file"
          accept=".ttf,.otf,.pf2,.woff,.woff2,.zip"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadFont(file);
            e.target.value = '';
          }}
        />

        {/* Quick Asset Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isRebuilding}
            onClick={() => bgInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-white/[0.12] text-[#F1EFF5] hover:bg-white/[0.06] whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#B06BFF]" />
            Wallpaper
          </button>
          <button
            type="button"
            disabled={isRebuilding}
            onClick={() => fontInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-white/[0.12] text-[#F1EFF5] hover:bg-white/[0.06] whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5 text-[#B06BFF]" />
            Font / ZIP
          </button>
        </div>

        {/* Section 1: Preset & Surface */}
        <details open className="group border border-white/[0.07] rounded-lg bg-[#0F0D14]">
          <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#F1EFF5] cursor-pointer select-none flex items-center justify-between">
            <span>Preset &amp; Surface</span>
            <span className="text-[11px] font-normal text-[#767085]">{draft.tintMode}</span>
          </summary>
          <div className="px-3.5 pb-4 pt-1 space-y-3 border-t border-white/[0.06]">
            <label className="block space-y-1.5">
              <span className="text-xs text-[#A49EB2]">UI Preset ({session.presets.length})</span>
              <select
                value={draft.presetId}
                disabled={isRebuilding}
                onChange={(e) => switchPreset(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0C0B10] border border-white/[0.12] rounded-lg text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
              >
                {groupedPresets.map(([group, items]) => (
                  <optgroup key={group} label={group}>
                    {items.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.tintMode})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#A49EB2]">Layout Archetype</span>
              <select
                value={draft.archetype}
                disabled={isRebuilding}
                onChange={(e) => update('archetype', e.target.value as PresetArchetype)}
                className="w-full px-3 py-2 text-xs bg-[#0C0B10] border border-white/[0.12] rounded-lg text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
              >
                {ARCHETYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1.5">
              <span className="text-xs text-[#A49EB2]">Surface Tint Mode</span>
              <div className="grid grid-cols-5 gap-1">
                {TINT_MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => update('tintMode', m.value)}
                    className={`py-1.5 text-[11px] rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                      draft.tintMode === m.value
                        ? 'border-[#B06BFF] bg-[#241B30] text-[#F1EFF5] font-medium'
                        : 'border-white/[0.08] text-[#A49EB2] hover:text-[#F1EFF5]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </details>

        {/* Section 2: Background Adjustments */}
        <details open className="group border border-white/[0.07] rounded-lg bg-[#0F0D14]">
          <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#F1EFF5] cursor-pointer select-none flex items-center justify-between">
            <span>Background Adjustments</span>
            <span className="text-[11px] font-normal text-[#767085]">{draft.bgFit}</span>
          </summary>
          <div className="px-3.5 pb-4 pt-2 space-y-3 border-t border-white/[0.06]">
            <div className="flex items-center justify-between text-xs text-[#A49EB2]">
              <span>Scaling Fit</span>
              <div className="flex rounded-md border border-white/[0.1] overflow-hidden">
                {(['cover', 'contain', 'fill'] as const).map((fit) => (
                  <button
                    key={fit}
                    type="button"
                    onClick={() => update('bgFit', fit)}
                    className={`px-2.5 py-1 capitalize cursor-pointer ${
                      draft.bgFit === fit ? 'bg-[#251D31] text-[#F1EFF5]' : ''
                    }`}
                  >
                    {fit}
                  </button>
                ))}
              </div>
            </div>
            {pctSlider('bgBrightness', 'Brightness', 0.4, 1.4)}
            {pctSlider('bgContrast', 'Contrast', 0.6, 1.5)}
            {pctSlider('bgSaturation', 'Saturation', 0, 1.6)}
            {pctSlider('bgDim', 'Dark Dim Overlay', 0, 0.85)}
            {pctSlider('bgVignette', 'Edge Vignette', 0, 0.9)}
            {intSlider('bgBlur', 'Full Wallpaper Blur', 0, 28, 'px')}
          </div>
        </details>

        {/* Section 3: Glass, Colors & Glow */}
        <details open className="group border border-white/[0.07] rounded-lg bg-[#0F0D14]">
          <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#F1EFF5] cursor-pointer select-none flex items-center justify-between">
            <span>Glass Surface &amp; Glow</span>
            <span className="text-[11px] font-mono font-normal text-[#767085]">
              {draft.accentHexOverride ?? session.palette.accentPrimary.hex}
            </span>
          </summary>
          <div className="px-3.5 pb-4 pt-2 space-y-3.5 border-t border-white/[0.06]">
            <div className="space-y-2">
              <span className="text-xs text-[#A49EB2]">Active Pill Glow Accent</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => update('accentHexOverride', null)}
                  className={`px-2 py-1 text-[11px] rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    draft.accentHexOverride === null
                      ? 'border-[#B06BFF] text-[#F1EFF5] bg-white/[0.06]'
                      : 'border-white/[0.1] text-[#A49EB2]'
                  }`}
                >
                  Auto
                </button>
                {ACCENT_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    onClick={() => update('accentHexOverride', sw.hex)}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                      draft.accentHexOverride?.toUpperCase() === sw.hex
                        ? 'border-white/70 text-[#F1EFF5] bg-white/[0.06]'
                        : 'border-white/[0.1] text-[#A49EB2]'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sw.hex }} />
                    {sw.label}
                  </button>
                ))}
                <input
                  type="color"
                  aria-label="Custom accent glow color"
                  value={draft.accentHexOverride ?? session.palette.accentPrimary.hex}
                  onChange={(e) => update('accentHexOverride', e.target.value.toUpperCase())}
                  className="w-6 h-6 rounded bg-transparent border border-white/[0.15] cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[#A49EB2]">
              <span>Primary Text Color</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => update('textHexOverride', null)}
                  className={`px-2 py-1 text-[11px] rounded border cursor-pointer ${
                    draft.textHexOverride === null
                      ? 'border-[#B06BFF] text-[#F1EFF5]'
                      : 'border-white/[0.1]'
                  }`}
                >
                  Auto
                </button>
                <input
                  type="color"
                  aria-label="Custom text color"
                  value={draft.textHexOverride ?? session.palette.textPrimary.hex}
                  onChange={(e) => update('textHexOverride', e.target.value.toUpperCase())}
                  className="w-6 h-6 rounded bg-transparent border border-white/[0.15] cursor-pointer"
                />
              </div>
            </div>

            {pctSlider('glowIntensity', 'Active Pill Glow', 0.1, 1)}
            {intSlider('blurRadius', 'Panel Backdrop Blur', 4, 48, 'px')}
            {pctSlider('tintOpacity', 'Glass Tint Opacity', 0.16, 0.94)}
            {pctSlider('borderOpacity', 'Perimeter Rim Border', 0.04, 0.65)}
            {pctSlider('highlightIntensity', 'Top-Right Sheen', 0, 0.45)}
          </div>
        </details>

        {/* Section 4: Panel Geometry */}
        <details className="group border border-white/[0.07] rounded-lg bg-[#0F0D14]">
          <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#F1EFF5] cursor-pointer select-none flex items-center justify-between">
            <span>Panel Geometry</span>
            <span className="text-[11px] font-mono font-normal text-[#767085] tabular-nums">
              {draft.panelWidth}×{draft.panelHeight}
            </span>
          </summary>
          <div className="px-3.5 pb-4 pt-2 space-y-3 border-t border-white/[0.06]">
            {intSlider('panelX', 'Panel X Offset', 24, 1460, 'px')}
            {intSlider('panelY', 'Panel Y Offset', 24, 920, 'px')}
            {intSlider('panelWidth', 'Panel Width', 340, 1780, 'px')}
            {intSlider('panelHeight', 'Panel Height', 96, 980, 'px')}
            {intSlider('panelRadius', 'Corner Radius', 4, 64, 'px')}
          </div>
        </details>

        {/* Section 5: Typography, Menu Spacing & Labels */}
        <details className="group border border-white/[0.07] rounded-lg bg-[#0F0D14]">
          <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#F1EFF5] cursor-pointer select-none flex items-center justify-between">
            <span>Typography &amp; Menu Spacing</span>
            <span className="text-[11px] font-normal text-[#767085] tabular-nums">
              {draft.itemFontSize}px
            </span>
          </summary>
          <div className="px-3.5 pb-4 pt-2 space-y-3 border-t border-white/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#A49EB2]">Font Family</span>
              {isGoogleConnected && (
                <button
                  type="button"
                  onClick={onAttachFonts}
                  disabled={isAttachingFonts || isRebuilding}
                  className="text-[11px] text-[#C8A1FF] hover:text-white cursor-pointer"
                >
                  {isAttachingFonts ? 'Loading…' : '+ Drive fonts.zip'}
                </button>
              )}
            </div>
            <select
              value={draft.selectedFontId ?? ''}
              onChange={(e) => update('selectedFontId', e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#0C0B10] border border-white/[0.12] rounded-lg text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
            >
              {session.availableFonts.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} · {f.source}
                </option>
              ))}
            </select>

            <label className="block space-y-1">
              <span className="text-xs text-[#A49EB2]">Header Title</span>
              <input
                type="text"
                maxLength={40}
                value={draft.menuTitle}
                onChange={(e) => update('menuTitle', e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-[#0C0B10] border border-white/[0.1] rounded-lg text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#A49EB2]">Subtitle</span>
              <input
                type="text"
                maxLength={80}
                value={draft.menuSubtitle}
                onChange={(e) => update('menuSubtitle', e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-[#0C0B10] border border-white/[0.1] rounded-lg text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#A49EB2]">Footer Keyboard Hint</span>
              <input
                type="text"
                maxLength={120}
                value={draft.footerHint}
                onChange={(e) => update('footerHint', e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-[#0C0B10] border border-white/[0.1] rounded-lg text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
              />
            </label>

            {intSlider('itemFontSize', 'Item Font Size', 16, 32, 'px')}
            {intSlider('selectedFontSize', 'Selected Font Size', 18, 36, 'px')}
            {intSlider('itemHeight', 'Row Height', 40, 88, 'px')}
            {intSlider('itemSpacing', 'Row Spacing', 4, 28, 'px')}
            {intSlider('itemPadding', 'Row Padding', 4, 24, 'px')}
            {intSlider('iconSize', 'Icon Size', 18, 48, 'px')}
            {intSlider('bootTimeoutSec', 'Boot Timeout', 1, 60, 's')}
          </div>
        </details>

        {/* Section 6: Chrome & Element Toggles */}
        <details className="group border border-white/[0.07] rounded-lg bg-[#0F0D14]">
          <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#F1EFF5] cursor-pointer select-none">
            Chrome &amp; Elements
          </summary>
          <div className="px-3.5 pb-4 pt-2 space-y-2.5 border-t border-white/[0.06] text-xs text-[#A49EB2]">
            <div className="flex items-center justify-between">
              <span>Selection Pill Shape</span>
              <div className="flex rounded-md border border-white/[0.1] overflow-hidden">
                {(['capsule', 'rounded', 'sharp'] as const).map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    onClick={() => update('pillStyle', shape)}
                    className={`px-2 py-1 capitalize cursor-pointer ${
                      draft.pillStyle === shape ? 'bg-[#251D31] text-[#F1EFF5]' : ''
                    }`}
                  >
                    {shape}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span>Menu Icons</span>
              <div className="flex rounded-md border border-white/[0.1] overflow-hidden">
                {(['outline', 'original'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => update('iconStyle', st)}
                    className={`px-2.5 py-1 capitalize cursor-pointer ${
                      draft.iconStyle === st ? 'bg-[#251D31] text-[#F1EFF5]' : ''
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {(
              [
                ['showLeftIndicator', 'Glowing left indicator bar'],
                ['showDividers', 'Hairline group dividers'],
                ['showBadges', 'Right-side count badge'],
                ['showPowerBar', 'Reboot & Power Off section'],
                ['showTrafficDots', 'macOS window traffic dots'],
                ['showTopNotch', 'Glowing top notch beam'],
                ['showArcDial', 'Boot timeout arc dial'],
                ['showScrollbar', 'Menu scrollbar'],
                ['showProgressBar', 'Timeout progress bar'],
                ['showTimeoutLabel', 'Countdown text label'],
                ['showFooterHint', 'Bottom keyboard hint'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between cursor-pointer pt-0.5">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={draft[key]}
                  onChange={(e) => update(key, e.target.checked)}
                  className="w-4 h-4 accent-[#B06BFF] cursor-pointer"
                />
              </label>
            ))}
          </div>
        </details>

        {/* Section 7: Export Options */}
        <details className="group border border-white/[0.07] rounded-lg bg-[#0F0D14]">
          <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#F1EFF5] cursor-pointer select-none flex items-center justify-between">
            <span>Export Options</span>
            <span className="text-[11px] font-mono font-normal text-[#767085]">
              {draft.targetResolution}
            </span>
          </summary>
          <div className="px-3.5 pb-4 pt-2 space-y-3 border-t border-white/[0.06]">
            <label className="block space-y-1">
              <span className="text-xs text-[#A49EB2]">Theme Archive Name</span>
              <input
                type="text"
                maxLength={48}
                value={draft.themeSlug}
                onChange={(e) => update('themeSlug', e.target.value)}
                className="w-full px-3 py-1.5 font-mono text-xs bg-[#0C0B10] border border-white/[0.1] rounded-lg text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#A49EB2]">Target Display Profile</span>
              <select
                value={draft.targetResolution}
                onChange={(e) =>
                  update('targetResolution', e.target.value as GlassLayoutConfig['targetResolution'])
                }
                className="w-full px-3 py-1.5 text-xs bg-[#0C0B10] border border-white/[0.1] rounded-lg text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
              >
                {RESOLUTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>

        <div className="pt-2 flex items-center gap-2.5">
          <button
            type="button"
            disabled={isRebuilding}
            onClick={() => onRebuild(draft)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#B06BFF] text-[#0C0B10] hover:bg-[#C389FF] transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRebuilding ? 'animate-spin' : ''}`} />
            {isRebuilding ? 'Rebuilding…' : hasChanges ? 'Apply & Rebuild ZIP' : 'Rebuild Assets'}
          </button>
          <button
            type="button"
            disabled={isRebuilding}
            onClick={() => onRebuild({ presetId: draft.presetId })}
            className="p-2.5 rounded-lg border border-white/[0.12] text-[#A49EB2] hover:text-[#F1EFF5] hover:bg-white/[0.05] transition-colors cursor-pointer"
            title="Reset preset defaults"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Preview + Direct Downloads */}
      <div className="lg:col-span-8 space-y-5 sticky top-24">
        <div className="border border-white/[0.08] bg-[#131119] rounded-xl overflow-hidden">
          <div className="aspect-video w-full bg-[#09080C]">
            <AuthImage
              token={token}
              sessionKey={session.sessionKey}
              sessionId={session.sessionId}
              relPath={session.previews.bootMenu}
              cacheKey={session.builtAt}
              alt="Live customized GRUB boot preview"
              className="w-full h-full object-contain"
              onAuthError={onAuthError}
            />
          </div>
          <div className="px-5 py-3 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-xs text-[#767085] tabular-nums">
            <span>
              {session.layout.presetId} · {session.layout.archetype} · {session.layout.tintMode} ·{' '}
              {session.fontFamilyName} ·{' '}
              {session.layout.accentHexOverride ?? session.palette.accentPrimary.hex}
            </span>
            <span>
              {session.layout.panelWidth}×{session.layout.panelHeight} px · Blur{' '}
              {session.layout.blurRadius}px
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onDownload('release')}
            disabled={downloadingKind !== null || isRebuilding}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#B06BFF] text-[#0C0B10] hover:bg-[#C389FF] transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingKind === 'release'
              ? 'Downloading…'
              : `Download ${session.layout.themeSlug || 'grub-studio-theme'}-v1.0.0.zip`}
          </button>
          <button
            type="button"
            onClick={() => onDownload('full')}
            disabled={downloadingKind !== null || isRebuilding}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-white/[0.14] text-[#F1EFF5] hover:bg-white/[0.06] transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingKind === 'full' ? 'Downloading…' : 'Download Full Repository ZIP'}
          </button>
        </div>
      </div>
    </div>
  );
}
