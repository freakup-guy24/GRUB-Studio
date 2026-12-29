import { useEffect, useState } from 'react';
import { Check, Copy, FileCode2, FileImage, FileText } from 'lucide-react';
import type { BuildSessionSummary, RepoFileEntry } from '../types/theme.ts';
import { ApiAuthError, fetchSessionText, formatBytes } from '../lib/api.ts';
import { AuthImage } from './AuthImage.tsx';

interface RepoFilesViewProps {
  token: string | null;
  session: BuildSessionSummary;
  onAuthError: () => void;
}

export function RepoFilesView({ token, session, onAuthError }: RepoFilesViewProps) {
  const defaultFile =
    session.repoFiles.find((f) => f.path === 'theme/theme.txt') ??
    session.repoFiles.find((f) => f.path === 'README.md') ??
    session.repoFiles[0] ??
    null;

  const [selected, setSelected] = useState<RepoFileEntry | null>(defaultFile);
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!selected) return;
    if (selected.kind !== 'text') {
      setContent('');
      return;
    }
    let active = true;
    setLoading(true);
    fetchSessionText(token, session.sessionId, selected.path, session.sessionKey)
      .then((text) => {
        if (active) setContent(text);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiAuthError) {
          onAuthError();
          return;
        }
        setContent('Unable to read file contents.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, session.sessionKey, session.sessionId, selected, onAuthError]);

  const handleCopy = async () => {
    if (!content) return;
    await navigator.clipboard.writeText(content).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const iconFor = (entry: RepoFileEntry) => {
    if (entry.kind === 'image') return <FileImage className="w-3.5 h-3.5 text-[#A49EB2] shrink-0" />;
    if (entry.path.endsWith('.sh') || entry.path.endsWith('theme.txt')) {
      return <FileCode2 className="w-3.5 h-3.5 text-[#B898D4] shrink-0" />;
    }
    return <FileText className="w-3.5 h-3.5 text-[#767085] shrink-0" />;
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-[#F1EFF5]">
          Repository Explorer
        </h1>
        <p className="text-sm text-[#A49EB2]">
          Browse every file generated inside{' '}
          <span className="font-mono text-[#F1EFF5]">{session.layout.themeSlug || 'grub-studio-theme'}/</span> (
          {session.repoFiles.length} total files).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 border border-white/[0.08] bg-[#131119] rounded-xl overflow-hidden max-h-[680px] flex flex-col">
          <div className="px-4 py-3 border-b border-white/[0.07] text-xs font-medium text-[#767085]">
            Files ({session.repoFiles.length})
          </div>
          <div className="overflow-y-auto divide-y divide-white/[0.04]">
            {session.repoFiles.map((file) => {
              const isActive = selected?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelected(file)}
                  className={`w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#252131] text-[#F1EFF5]'
                      : 'text-[#A49EB2] hover:bg-white/[0.03] hover:text-[#F1EFF5]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {iconFor(file)}
                    <span className="font-mono text-xs truncate">{file.path}</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#767085] tabular-nums shrink-0">
                    {formatBytes(file.sizeBytes)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 border border-white/[0.08] bg-[#131119] rounded-xl overflow-hidden min-h-[420px]">
          {selected ? (
            <>
              <div className="px-5 py-3 border-b border-white/[0.07] flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-[#F1EFF5] truncate">{selected.path}</p>
                  <p className="text-[11px] text-[#767085] mt-0.5 tabular-nums">
                    {formatBytes(selected.sizeBytes)}
                    {selected.isExecutable ? ' · Executable (+x)' : ''}
                  </p>
                </div>
                {selected.kind === 'text' && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border border-white/[0.12] text-[#A49EB2] hover:text-[#F1EFF5] hover:bg-white/[0.05] transition-colors shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>

              {selected.kind === 'text' && (
                <div className="p-5 overflow-x-auto max-h-[620px]">
                  {loading ? (
                    <div className="h-48 animate-pulse bg-[#1A1723] rounded-lg" />
                  ) : (
                    <pre className="text-xs leading-relaxed font-mono text-[#DCD7E6] whitespace-pre">
                      {content}
                    </pre>
                  )}
                </div>
              )}

              {selected.kind === 'image' && (
                <div className="p-6 flex items-center justify-center bg-[#09080C] min-h-[380px]">
                  <AuthImage
                    token={token}
                    sessionKey={session.sessionKey}
                    sessionId={session.sessionId}
                    relPath={selected.path}
                    cacheKey={session.builtAt}
                    alt={selected.path}
                    className="max-w-full max-h-[540px] object-contain rounded-lg"
                    onAuthError={onAuthError}
                  />
                </div>
              )}

              {(selected.kind === 'font' || selected.kind === 'binary') && (
                <div className="p-10 text-center space-y-2 text-sm text-[#A49EB2]">
                  <p className="text-[#F1EFF5] font-medium">Binary asset included in archive</p>
                  <p className="text-xs text-[#767085]">
                    Download either ZIP archive to inspect or install <span className="font-mono">{selected.path}</span>.
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="p-10 text-center text-sm text-[#767085]">
              Select a file from the repository tree.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
