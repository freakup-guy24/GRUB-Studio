import { useEffect, useMemo, useState } from 'react';
import { Check, Download, Search, SlidersHorizontal } from 'lucide-react';
import { PRESET_CATEGORIES } from '../data/presets.ts';
import { ApiAuthError, fetchSessionBlob } from '../lib/api.ts';
import type {
  BuildSessionSummary,
  GlassLayoutConfig,
  PresetCategory,
  UiPresetId,
} from '../types/theme.ts';
import { AuthImage } from './AuthImage.tsx';
import { PresetMiniPreview } from './PresetMiniPreview.tsx';

interface PresetGalleryViewProps {
  token: string | null;
  session: BuildSessionSummary;
  onSelectPreset: (presetId: UiPresetId, openCustomizer: boolean) => void;
  onQuickUpdate: (patch: Partial<GlassLayoutConfig>) => void;
  onAttachFonts: () => void;
  onUploadFont: (file: File) => void;
  onDownloadRelease: () => void;
  isGoogleConnected: boolean;
  isBusy: boolean;
  isAttachingFonts: boolean;
  onAuthError: () => void;
}

const ACCENT_PRESETS = [
  { label: 'Orchid Glow', hex: '#B06BFF' },
  { label: 'Soft Lavender', hex: '#A78BFA' },
  { label: 'Muted Rose', hex: '#E292B6' },
  { label: 'Silver Mist', hex: '#D4D4DC' },
];

const SIGNATURE_RENDERED_IDS = new Set([
  'obsidian-rail',
  'floating-dock',
  'top-notch-glow',
  'macos-frosted',
  'liquid-pill',
  'mist-frost',
]);

const REFERENCE_IMAGES = [
  {
    src: './assets/aistudio/image_ec0df3b0.png',
    title: 'Iconsax Rail & Dock',
    detail: 'Matte obsidian sidebar, glowing violet capsule, left bar, outline icons.',
  },
  {
    src: './assets/aistudio/image_2e30454f.png',
    title: 'Top Notch Glow Squircle',
    detail: 'Deep rounded card with top-edge light beam and circular active indicator.',
  },
  {
    src: './assets/aistudio/image_27873152.png',
    title: 'macOS Frosted Sheet',
    detail: 'Smoked vertical glass menu, traffic dots, edge tick, hairline groups.',
  },
  {
    src: './assets/aistudio/image_bbef71e0.png',
    title: 'Liquid Pill Bar',
    detail: 'Full-capsule horizontal bar with rim sheen and detached circular orb.',
  },
  {
    src: './assets/aistudio/image_40cc5bdb.png',
    title: 'Mist Frost Dial',
    detail: 'Airy light frosted squircle, countdown arc dial, paired white icon chips.',
  },
];

export function PresetGalleryView({
  token,
  session,
  onSelectPreset,
  onQuickUpdate,
  onAttachFonts,
  onUploadFont,
  onDownloadRelease,
  isGoogleConnected,
  isBusy,
  isAttachingFonts,
  onAuthError,
}: PresetGalleryViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | PresetCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null);

  // Fetch the active wallpaper ONCE as a Blob URL for instant 56-card previews
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    fetchSessionBlob(
      token,
      session.sessionId,
      session.previews.wallpaperOriginal,
      session.sessionKey
    )
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setWallpaperUrl(objectUrl);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiAuthError) onAuthError();
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, session.sessionKey, session.sessionId, session.previews.wallpaperOriginal, onAuthError]);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return session.presets.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.archetype.toLowerCase().includes(q) ||
        p.tintMode.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [session.presets, selectedCategory, searchQuery]);

  return (
    <div className="space-y-8">
      {/* Header + Actions */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1EFF5]">
            {session.presets.length} Glass UI Presets
          </h1>
          <p className="text-sm text-[#A49EB2] max-w-[68ch]">
            All 5 attached reference designs plus 50 curated glass layouts previewed live over
            your active wallpaper. Select any preset to build a full 1920×1080 GRUB2 theme and ZIP
            archive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/[0.12] text-[#F1EFF5] hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            Upload Font
            <input
              type="file"
              accept=".ttf,.otf,.pf2,.woff,.woff2,.zip"
              className="hidden"
              disabled={isBusy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadFont(file);
                e.target.value = '';
              }}
            />
          </label>
          {isGoogleConnected && (
            <button
              type="button"
              onClick={onAttachFonts}
              disabled={isAttachingFonts || isBusy}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/[0.12] text-[#F1EFF5] hover:bg-white/[0.06] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAttachingFonts
                ? 'Loading fonts.zip…'
                : session.fontsZipName
                ? `Refresh ${session.fontsZipName}`
                : 'Load fonts.zip from Drive'}
            </button>
          )}
          <button
            type="button"
            onClick={onDownloadRelease}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#B06BFF] text-[#0C0B10] hover:bg-[#C389FF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Release ZIP
          </button>
        </div>
      </section>

      {/* Quick Font & Glow Bar */}
      <section className="border border-white/[0.08] bg-[#131119] rounded-xl p-5 flex flex-wrap items-center justify-between gap-5">
        <label className="flex items-center gap-3 min-w-[260px]">
          <span className="text-xs text-[#A49EB2] whitespace-nowrap">Active Font</span>
          <select
            value={session.layout.selectedFontId ?? ''}
            disabled={isBusy}
            onChange={(e) => onQuickUpdate({ selectedFontId: e.target.value })}
            className="flex-1 bg-[#0C0B10] border border-white/[0.12] rounded-lg px-3 py-2 text-xs text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
          >
            {session.availableFonts.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.source})
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs text-[#A49EB2] whitespace-nowrap">Active Glow</span>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onQuickUpdate({ accentHexOverride: null })}
            className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              session.layout.accentHexOverride === null
                ? 'border-[#B06BFF] text-[#F1EFF5] bg-white/[0.05]'
                : 'border-white/[0.1] text-[#A49EB2] hover:text-[#F1EFF5]'
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/20"
              style={{ backgroundColor: session.palette.accentPrimary.hex }}
            />
            Wallpaper
          </button>
          {ACCENT_PRESETS.map((preset) => {
            const active =
              session.layout.accentHexOverride?.toUpperCase() === preset.hex.toUpperCase();
            return (
              <button
                key={preset.hex}
                type="button"
                disabled={isBusy}
                onClick={() => onQuickUpdate({ accentHexOverride: preset.hex })}
                className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-white/60 text-[#F1EFF5] bg-white/[0.06]'
                    : 'border-white/[0.1] text-[#A49EB2] hover:text-[#F1EFF5]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: preset.hex }}
                />
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter Tabs + Search */}
      <section className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {PRESET_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3 py-1.5 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#251D31] text-[#F1EFF5] font-medium border border-[#B06BFF]/50'
                      : 'text-[#A49EB2] hover:text-[#F1EFF5] hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-[#767085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search presets…"
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#131119] border border-white/[0.1] rounded-lg text-[#F1EFF5] placeholder:text-[#767085] focus:outline-none focus:border-[#B06BFF]"
            />
          </div>
        </div>
        <p className="text-xs text-[#767085] tabular-nums">
          Showing {filteredPresets.length} of {session.presets.length} presets · Signature cards
          display 1080p server renders; others display live wallpaper mockups until activated.
        </p>
      </section>

      {/* Preset Grid */}
      {filteredPresets.length === 0 ? (
        <div className="border border-white/[0.08] bg-[#131119] rounded-xl p-10 text-center space-y-2">
          <p className="text-sm text-[#F1EFF5]">No presets match &ldquo;{searchQuery}&rdquo;.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSearchQuery('');
            }}
            className="text-xs text-[#C8A1FF] hover:text-white cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredPresets.map((preset) => {
            const isActive = session.layout.presetId === preset.id;
            const hasRealServerRender =
              isActive || SIGNATURE_RENDERED_IDS.has(preset.id);

            return (
              <article
                key={preset.id}
                className={`border rounded-xl overflow-hidden bg-[#131119] transition-colors flex flex-col ${
                  isActive
                    ? 'border-[#B06BFF]/80'
                    : 'border-white/[0.08] hover:border-white/[0.18]'
                }`}
              >
                <div className="aspect-video w-full bg-[#09080C] relative overflow-hidden">
                  {hasRealServerRender ? (
                    <AuthImage
                      token={token}
                      sessionKey={session.sessionKey}
                      sessionId={session.sessionId}
                      relPath={`preview/presets/${preset.id}.png`}
                      cacheKey={session.builtAt}
                      alt={preset.name}
                      className="w-full h-full object-cover"
                      onAuthError={onAuthError}
                    />
                  ) : (
                    <PresetMiniPreview
                      preset={preset}
                      wallpaperUrl={wallpaperUrl}
                      accentHex={preset.accentHex}
                    />
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[#F1EFF5] leading-snug">
                        {preset.name}
                      </h2>
                      <span className="text-[11px] text-[#767085] whitespace-nowrap shrink-0 tabular-nums">
                        {preset.tintMode}
                      </span>
                    </div>
                    <p className="text-xs text-[#A49EB2] leading-relaxed line-clamp-2">
                      {preset.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.07]">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onSelectPreset(preset.id, false)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#251D31] text-[#E4CCFF] border border-[#B06BFF]/40'
                          : 'border border-white/[0.12] text-[#F1EFF5] hover:bg-white/[0.06]'
                      }`}
                    >
                      {isActive && <Check className="w-3.5 h-3.5" />}
                      {isActive ? 'Active' : 'Set Active'}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onSelectPreset(preset.id, true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/[0.07] text-[#F1EFF5] hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Customize
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Attached Reference Showcase */}
      <section className="space-y-4 pt-6 border-t border-white/[0.08]">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[#F1EFF5]">Your 5 Reference Designs</h2>
          <p className="text-xs text-[#767085]">
            All five attached UI studies are modeled as live, customizable GRUB layout archetypes
            in the gallery above.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {REFERENCE_IMAGES.map((ref) => (
            <div
              key={ref.src}
              className="border border-white/[0.08] bg-[#131119] rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] w-full bg-[#09080C] overflow-hidden flex items-center justify-center">
                <img
                  src={ref.src}
                  alt={ref.title}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="p-3 space-y-0.5">
                <h3 className="text-xs font-semibold text-[#F1EFF5] truncate">{ref.title}</h3>
                <p className="text-[11px] text-[#767085] leading-snug">{ref.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
