import { useState } from 'react';
import { Download, AlertCircle } from 'lucide-react';
import type { BuildSessionSummary } from '../types/theme.ts';
import { formatBytes } from '../lib/api.ts';
import { AuthImage } from './AuthImage.tsx';

interface PreviewsViewProps {
  token: string | null;
  session: BuildSessionSummary;
  onDownload: (kind: 'release' | 'full') => void;
  downloadingKind: 'release' | 'full' | null;
  onAuthError: () => void;
}

type PreviewKey =
  | 'bootMenu'
  | 'glassDetail'
  | 'themeOverview'
  | 'wallpaperOriginal'
  | 'glassBackground'
  | 'glassReference';

export function PreviewsView({
  token,
  session,
  onDownload,
  downloadingKind,
  onAuthError,
}: PreviewsViewProps) {
  const [selected, setSelected] = useState<PreviewKey>('bootMenu');

  const options: Array<{ key: PreviewKey; label: string; path: string; note: string }> = [
    {
      key: 'bootMenu',
      label: 'Boot Menu',
      path: session.previews.bootMenu,
      note: '1920×1080 layout simulation combining your frosted-glass background, selected typography, selection pill, and power entries.',
    },
    {
      key: 'glassDetail',
      label: 'Glass Detail',
      path: session.previews.glassDetail,
      note: 'Close-up inspection of panel geometry, border highlights, specular rim lighting, and sampled swatches.',
    },
    {
      key: 'themeOverview',
      label: 'Overview',
      path: session.previews.themeOverview,
      note: 'Combined presentation comparing the original wallpaper, derived glass background, boot menu simulation, and sampled palette.',
    },
    {
      key: 'wallpaperOriginal',
      label: 'Original Wallpaper',
      path: session.previews.wallpaperOriginal,
      note: 'Source background image preserved untouched.',
    },
    {
      key: 'glassBackground',
      label: 'Glass Background',
      path: session.previews.glassBackground,
      note: 'Pre-rendered blurred glass composite ready for GRUB2 without baked-in menu text.',
    },
  ];

  if (session.previews.glassReference) {
    options.push({
      key: 'glassReference',
      label: 'UI Reference',
      path: session.previews.glassReference,
      note: 'Original glass UI reference screenshot preserved from your archive.',
    });
  }

  const active = options.find((o) => o.key === selected) ?? options[0];

  return (
    <div className="space-y-8">
      {/* Main preview stage */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-[#F1EFF5]">
              {active.label}
            </h1>
            <p className="text-sm text-[#A49EB2] max-w-[78ch]">{active.note}</p>
          </div>

          <div
            role="tablist"
            aria-label="Preview switcher"
            className="flex items-center gap-1 p-1 bg-[#131119] border border-white/[0.08] rounded-lg overflow-x-auto max-w-full"
          >
            {options.map((opt) => (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={selected === opt.key}
                onClick={() => setSelected(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selected === opt.key
                    ? 'bg-[#252131] text-[#F1EFF5]'
                    : 'text-[#A49EB2] hover:text-[#F1EFF5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border border-white/[0.08] bg-[#131119] rounded-xl overflow-hidden">
          <div className="aspect-video w-full bg-[#09080C]">
            <AuthImage
              token={token}
              sessionKey={session.sessionKey}
              sessionId={session.sessionId}
              relPath={active.path}
              cacheKey={session.builtAt}
              alt={active.label}
              className="w-full h-full object-contain"
              onAuthError={onAuthError}
            />
          </div>
          <div className="px-5 py-3 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3 text-xs text-[#767085]">
            <span className="font-mono">{active.path}</span>
            <span className="tabular-nums">
              1920×1080 target · Layout simulation (not a live hardware GRUB capture)
            </span>
          </div>
        </div>
      </section>

      {/* Environment notices (only if real caveats exist) */}
      {session.environmentNotes.length > 0 && (
        <div className="border border-white/[0.08] bg-[#131119] rounded-xl p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#E8C88E]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Build Environment Notes</span>
          </div>
          <ul className="space-y-1.5 text-sm text-[#A49EB2] pl-6 list-disc">
            {session.environmentNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Dual Archive Downloads */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-white/[0.08] bg-[#131119] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs text-[#A49EB2]">GitHub Releases archive</p>
            <h2 className="text-base font-semibold text-[#F1EFF5] font-mono break-all">
              {session.archives.releaseName}
            </h2>
            <p className="text-sm text-[#A49EB2] leading-relaxed">
              Clean, install-ready package containing <span className="font-mono text-[#F1EFF5]">theme/</span>,{' '}
              <span className="font-mono text-[#F1EFF5]">install.sh</span>,{' '}
              <span className="font-mono text-[#F1EFF5]">uninstall.sh</span>, scripts, docs, and
              1920×1080 previews without temporary files.
            </p>
          </div>
          <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/[0.07]">
            <span className="text-xs text-[#767085] tabular-nums">
              {formatBytes(session.archives.releaseSizeBytes)}
            </span>
            <button
              type="button"
              onClick={() => onDownload('release')}
              disabled={downloadingKind !== null}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#B898D4] text-[#0C0B10] hover:bg-[#CAAEE2] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingKind === 'release' ? 'Preparing…' : 'Download Release ZIP'}
            </button>
          </div>
        </div>

        <div className="border border-white/[0.08] bg-[#131119] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs text-[#A49EB2]">Complete repository archive</p>
            <h2 className="text-base font-semibold text-[#F1EFF5] font-mono break-all">
              {session.archives.fullRepoName}
            </h2>
            <p className="text-sm text-[#A49EB2] leading-relaxed">
              Includes the full GitHub repository layout plus every unmodified original asset
              preserved under <span className="font-mono text-[#F1EFF5]">originals/</span>.
            </p>
          </div>
          <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/[0.07]">
            <span className="text-xs text-[#767085] tabular-nums">
              {formatBytes(session.archives.fullRepoSizeBytes)} · {session.repoFiles.length} files
            </span>
            <button
              type="button"
              onClick={() => onDownload('full')}
              disabled={downloadingKind !== null}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-white/[0.14] text-[#F1EFF5] hover:bg-white/[0.06] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingKind === 'full' ? 'Preparing…' : 'Download Full Repo ZIP'}
            </button>
          </div>
        </div>
      </section>

      {/* Sampled Wallpaper Palette */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[#F1EFF5]">
            Wallpaper-Matched Palette
          </h2>
          <p className="text-sm text-[#A49EB2]">{session.palette.paletteSummary}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {session.palette.swatches.map((swatch) => (
            <div
              key={swatch.role}
              className="border border-white/[0.08] bg-[#131119] rounded-xl p-4 space-y-3"
            >
              <div
                className="h-14 rounded-lg border border-white/[0.1]"
                style={{ backgroundColor: swatch.hex }}
              />
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#F1EFF5] truncate">
                    {swatch.name}
                  </span>
                  <span className="text-xs font-mono text-[#A49EB2] tabular-nums shrink-0">
                    {swatch.hex}
                  </span>
                </div>
                <p className="text-xs text-[#767085] leading-relaxed">{swatch.usage}</p>
                {swatch.contrastVsText && (
                  <p className="text-xs font-mono text-[#A49EB2] tabular-nums pt-0.5">
                    Contrast: {swatch.contrastVsText}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
