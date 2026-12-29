import { useRef } from 'react';
import {
  ArrowRight,
  Download,
  FileArchive,
  HardDrive,
  ImagePlus,
} from 'lucide-react';
import { TEMPLATE_WALLPAPERS } from '../data/wallpapers.ts';

interface SignedOutScreenProps {
  onStartTemplate: (templateId: string) => void;
  onUploadImage: (file: File) => void;
  onUploadZip: (file: File) => void;
  onSignIn: () => void;
  isSigningIn: boolean;
  isBusy: boolean;
  notice: string | null;
}

export function SignedOutScreen({
  onStartTemplate,
  onUploadImage,
  onUploadZip,
  onSignIn,
  isSigningIn,
  isBusy,
  notice,
}: SignedOutScreenProps) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="min-h-screen bg-[#0C0B10] text-[#F1EFF5] flex flex-col">
      <header className="h-16 px-6 lg:px-10 border-b border-white/[0.08] flex items-center justify-between gap-8">
        <span className="text-base font-semibold tracking-tight whitespace-nowrap shrink-0">
          GRUB Studio
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn || isBusy}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/[0.12] text-[#F1EFF5] hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HardDrive className="w-3.5 h-3.5 text-[#B06BFF]" />
            {isSigningIn ? 'Connecting…' : 'Connect Google Drive'}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 lg:px-10 py-14 space-y-14">
        {/* Hero */}
        <section className="max-w-3xl space-y-6">
          <h1
            className="text-4xl sm:text-5xl font-semibold leading-[1.08] tracking-tight text-[#F1EFF5]"
            style={{ textWrap: 'balance' }}
          >
            Design frosted-glass GRUB2 boot themes with full control.
          </h1>
          <p className="text-[15px] leading-relaxed text-[#A49EB2] max-w-[62ch]">
            Start immediately with a free widescreen wallpaper below, upload any custom image,
            font, or ZIP archive from your device, or connect your own Google Drive — nothing is
            mandatory.
          </p>

          {notice && (
            <div
              role="alert"
              className="text-sm text-[#F3C6C6] bg-[#24161B] border border-[#6E3B46] rounded-lg px-4 py-3"
            >
              {notice}
            </div>
          )}

          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadImage(file);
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

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onStartTemplate(TEMPLATE_WALLPAPERS[0].id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#B06BFF] text-[#0C0B10] hover:bg-[#C389FF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Studio
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => imageInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-white/[0.14] text-[#F1EFF5] hover:bg-white/[0.06] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-[#B06BFF]" />
              Upload Background
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => zipInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-white/[0.14] text-[#F1EFF5] hover:bg-white/[0.06] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileArchive className="w-4 h-4 text-[#B06BFF]" />
              Upload Any ZIP
            </button>
          </div>
        </section>

        {/* Free Template Wallpapers Gallery */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#F1EFF5]">
              Start with a free template wallpaper
            </h2>
            <span className="text-xs text-[#767085]">
              56 glass UI presets included · Download or use instantly
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {TEMPLATE_WALLPAPERS.map((tpl) => (
              <article
                key={tpl.id}
                className="group border border-white/[0.08] hover:border-[#B06BFF]/60 bg-[#131119] rounded-xl overflow-hidden flex flex-col transition-colors"
              >
                <div className="aspect-video w-full bg-[#09080C] overflow-hidden">
                  <img
                    src={tpl.url}
                    alt={tpl.name}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#F1EFF5] truncate">{tpl.name}</h3>
                    <p className="text-xs text-[#767085] truncate">{tpl.category}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={tpl.url}
                      download={tpl.fileName}
                      title={`Download ${tpl.name}`}
                      className="p-2 rounded-lg border border-white/[0.1] text-[#A49EB2] hover:text-[#F1EFF5] hover:bg-white/[0.05] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onStartTemplate(tpl.id)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/[0.08] text-[#F1EFF5] hover:bg-[#B06BFF] hover:text-[#0C0B10] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Use
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
