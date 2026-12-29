import { useRef, useState } from 'react';
import {
  Check,
  Download,
  FileArchive,
  HardDrive,
  ImagePlus,
  Type,
  Upload,
} from 'lucide-react';
import { TEMPLATE_WALLPAPERS, type TemplateWallpaper } from '../data/wallpapers.ts';
import type { BuildSessionSummary, DriveFileCandidate } from '../types/theme.ts';
import { formatBytes } from '../lib/api.ts';

interface WallpapersViewProps {
  session: BuildSessionSummary;
  isGoogleConnected: boolean;
  isBusy: boolean;
  driveImages: DriveFileCandidate[];
  isLoadingDriveImages: boolean;
  onApplyTemplate: (templateId: string) => void;
  onUploadWallpaper: (file: File) => void;
  onUploadZip: (file: File) => void;
  onUploadFont: (file: File) => void;
  onConnectDrive: () => void;
  onLoadDriveImages: () => void;
  onImportDriveImage: (file: DriveFileCandidate) => void;
}

export function WallpapersView({
  session,
  isGoogleConnected,
  isBusy,
  driveImages,
  isLoadingDriveImages,
  onApplyTemplate,
  onUploadWallpaper,
  onUploadZip,
  onUploadFont,
  onConnectDrive,
  onLoadDriveImages,
  onImportDriveImage,
}: WallpapersViewProps) {
  const [category, setCategory] = useState<'All' | TemplateWallpaper['category']>('All');
  const imageInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);

  const categories: Array<'All' | TemplateWallpaper['category']> = [
    'All',
    'Dark Minimal',
    'Landscape',
    'Architecture',
    'Gradient',
    'City',
  ];

  const filtered =
    category === 'All'
      ? TEMPLATE_WALLPAPERS
      : TEMPLATE_WALLPAPERS.filter((w) => w.category === category);

  return (
    <div className="space-y-8">
      {/* Top header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1EFF5]">
            Wallpapers &amp; Custom Assets
          </h1>
          <p className="text-sm text-[#A49EB2] max-w-[68ch]">
            Download or apply free high-resolution template wallpapers, upload your own background
            image, import any ZIP archive or font file, or browse images from your own Google Drive.
          </p>
        </div>
      </section>

      {/* Direct Local Upload Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <input
          ref={imageInputRef}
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
          ref={zipInputRef}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadZip(file);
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

        <button
          type="button"
          disabled={isBusy}
          onClick={() => imageInputRef.current?.click()}
          className="border border-white/[0.1] bg-[#131119] hover:border-[#B06BFF]/60 hover:bg-[#181520] transition-colors rounded-xl p-5 text-left flex flex-col gap-3 cursor-pointer disabled:opacity-60"
        >
          <div className="flex items-center justify-between">
            <ImagePlus className="w-5 h-5 text-[#B06BFF]" />
            <Upload className="w-3.5 h-3.5 text-[#767085]" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#F1EFF5]">Upload Custom Wallpaper</h2>
            <p className="text-xs text-[#767085] mt-1 leading-relaxed">
              PNG, JPG, WebP, GIF, or BMP — normalized automatically with fresh color sampling.
            </p>
          </div>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => fontInputRef.current?.click()}
          className="border border-white/[0.1] bg-[#131119] hover:border-[#B06BFF]/60 hover:bg-[#181520] transition-colors rounded-xl p-5 text-left flex flex-col gap-3 cursor-pointer disabled:opacity-60"
        >
          <div className="flex items-center justify-between">
            <Type className="w-5 h-5 text-[#B06BFF]" />
            <Upload className="w-3.5 h-3.5 text-[#767085]" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#F1EFF5]">Upload Font or Font ZIP</h2>
            <p className="text-xs text-[#767085] mt-1 leading-relaxed">
              Drop any .ttf, .otf, .pf2, .woff, .woff2, or .zip pack directly into the studio.
            </p>
          </div>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => zipInputRef.current?.click()}
          className="border border-white/[0.1] bg-[#131119] hover:border-[#B06BFF]/60 hover:bg-[#181520] transition-colors rounded-xl p-5 text-left flex flex-col gap-3 cursor-pointer disabled:opacity-60"
        >
          <div className="flex items-center justify-between">
            <FileArchive className="w-5 h-5 text-[#B06BFF]" />
            <Upload className="w-3.5 h-3.5 text-[#767085]" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#F1EFF5]">Import Any Theme ZIP</h2>
            <p className="text-xs text-[#767085] mt-1 leading-relaxed">
              Any filename works — brings in your wallpapers, icons, fonts, and existing scripts.
            </p>
          </div>
        </button>
      </section>

      {/* Free Downloadable Template Wallpapers */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#F1EFF5]">
              Free Template Wallpapers ({TEMPLATE_WALLPAPERS.length})
            </h2>
            <p className="text-xs text-[#767085] mt-0.5">
              Curated 16:9 widescreen backgrounds tuned for frosted-glass GRUB layouts.
            </p>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-[#251D31] text-[#F1EFF5] font-medium border border-[#B06BFF]/50'
                    : 'text-[#A49EB2] hover:text-[#F1EFF5] border border-transparent hover:bg-white/[0.04]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((tpl) => {
            const isActive = session.activeTemplateWallpaperId === tpl.id;
            return (
              <article
                key={tpl.id}
                className={`border rounded-xl overflow-hidden bg-[#131119] flex flex-col transition-colors ${
                  isActive
                    ? 'border-[#B06BFF]/80'
                    : 'border-white/[0.08] hover:border-white/[0.18]'
                }`}
              >
                <div className="aspect-video w-full bg-[#09080C] overflow-hidden relative">
                  <img
                    src={tpl.url}
                    alt={tpl.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#F1EFF5]">{tpl.name}</h3>
                      <span className="text-[11px] text-[#767085] whitespace-nowrap">
                        {tpl.category}
                      </span>
                    </div>
                    <p className="text-xs text-[#A49EB2] leading-relaxed">{tpl.description}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.07]">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onApplyTemplate(tpl.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#251D31] text-[#E4CCFF] border border-[#B06BFF]/40'
                          : 'bg-[#B06BFF] text-[#0C0B10] hover:bg-[#C389FF]'
                      }`}
                    >
                      {isActive && <Check className="w-3.5 h-3.5" />}
                      {isActive ? 'Applied' : 'Use Wallpaper'}
                    </button>

                    <a
                      href={tpl.url}
                      download={tpl.fileName}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/[0.12] text-[#F1EFF5] hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Optional Google Drive Image Browser */}
      <section className="border border-white/[0.08] bg-[#131119] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#F1EFF5] flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#B06BFF]" />
              Google Drive Wallpapers (Optional)
            </h2>
            <p className="text-xs text-[#767085]">
              Connect your own Google Drive to pull any wallpaper image straight into this theme.
            </p>
          </div>
          {!isGoogleConnected ? (
            <button
              type="button"
              onClick={onConnectDrive}
              disabled={isBusy}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-white/[0.14] text-[#F1EFF5] hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Connect Google Drive
            </button>
          ) : (
            <button
              type="button"
              onClick={onLoadDriveImages}
              disabled={isLoadingDriveImages || isBusy}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-white/[0.14] text-[#F1EFF5] hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isLoadingDriveImages ? 'Loading images…' : 'Browse Drive Images'}
            </button>
          )}
        </div>

        {isGoogleConnected && driveImages.length > 0 && (
          <div className="divide-y divide-white/[0.06] border-t border-white/[0.07] max-h-72 overflow-y-auto">
            {driveImages.map((file) => (
              <div
                key={file.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs text-[#F1EFF5] truncate">{file.name}</p>
                  <p className="text-[11px] text-[#767085] tabular-nums">
                    {file.size ? formatBytes(Number(file.size)) : 'Image file'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onImportDriveImage(file)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/[0.12] text-[#F1EFF5] hover:bg-white/[0.06] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Use as Background
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
