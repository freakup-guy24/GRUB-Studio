import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Download,
  HardDrive,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { googleSignIn, initAuth, logout } from './auth.ts';
import {
  ApiAuthError,
  attachFontsZipFromDrive,
  downloadArchiveZip,
  findFontsZipInDrive,
  formatBytes,
  importDriveArchive,
  importDriveWallpaper,
  listDriveImages,
  listDriveZips,
  rebuildLayout,
  setTemplateWallpaper,
  startFromTemplate,
  uploadCustomImageStart,
  uploadCustomZipStart,
  uploadSessionFont,
  uploadSessionWallpaper,
} from './lib/api.ts';
import type {
  BuildSessionSummary,
  DriveFileCandidate,
  GlassLayoutConfig,
  UiPresetId,
} from './types/theme.ts';
import { SignedOutScreen } from './components/SignedOutScreen.tsx';
import { PresetGalleryView } from './components/PresetGalleryView.tsx';
import { WallpapersView } from './components/WallpapersView.tsx';
import { PreviewsView } from './components/PreviewsView.tsx';
import { GlassTuningView } from './components/GlassTuningView.tsx';
import { InventoryView } from './components/InventoryView.tsx';
import { RepoFilesView } from './components/RepoFilesView.tsx';
import { ValidationView } from './components/ValidationView.tsx';

type StudioTab =
  | 'presets'
  | 'wallpapers'
  | 'customize'
  | 'previews'
  | 'inventory'
  | 'files'
  | 'validation';

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [phase, setPhase] = useState<'landing' | 'selecting-drive' | 'building' | 'ready'>(
    'landing'
  );
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [driveZips, setDriveZips] = useState<DriveFileCandidate[]>([]);
  const [driveImages, setDriveImages] = useState<DriveFileCandidate[]>([]);
  const [isLoadingDriveImages, setIsLoadingDriveImages] = useState(false);
  const [pendingFontsCandidate, setPendingFontsCandidate] = useState<DriveFileCandidate | null>(
    null
  );
  const [session, setSession] = useState<BuildSessionSummary | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('presets');
  const [isRebuilding, setIsRebuilding] = useState(false);
  const [isAttachingFonts, setIsAttachingFonts] = useState(false);
  const [downloadingKind, setDownloadingKind] = useState<'release' | 'full' | null>(null);

  const authCtx = useCallback(
    () => ({ token, sessionKey: session?.sessionKey ?? null }),
    [token, session?.sessionKey]
  );

  const handleAuthExpired = useCallback(() => {
    setToken(null);
    setUser(null);
    setAuthNotice('Your Google Drive session expired. Reconnect anytime to browse Drive files.');
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleStartTemplate = async (templateId: string) => {
    setPhase('building');
    setErrorMessage(null);
    setStatusMessage('Setting up GRUB Studio with your selected wallpaper and 56 presets…');
    try {
      const summary = await startFromTemplate(templateId, { token });
      setSession(summary);
      setPhase('ready');
      setActiveTab('presets');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not open template wallpaper.');
      setPhase('landing');
    }
  };

  const handleUploadImageStart = async (file: File) => {
    setPhase('building');
    setErrorMessage(null);
    setStatusMessage(`Processing ${file.name}, sampling colors, and generating glass presets…`);
    try {
      const summary = await uploadCustomImageStart(file, { token });
      setSession(summary);
      setPhase('ready');
      setActiveTab('presets');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not load background image.');
      setPhase('landing');
    }
  };

  const handleUploadZipStart = async (file: File) => {
    setPhase('building');
    setErrorMessage(null);
    setStatusMessage(`Extracting ${file.name} and building your 56-preset GRUB Studio…`);
    try {
      const summary = await uploadCustomZipStart(file, { token });
      setSession(summary);
      setPhase('ready');
      setActiveTab('presets');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not import ZIP archive.');
      setPhase('landing');
    }
  };

  const runDriveImport = async (
    accessToken: string,
    candidate: DriveFileCandidate,
    fontsCandidate?: DriveFileCandidate | null
  ) => {
    setPhase('building');
    setErrorMessage(null);
    setStatusMessage(
      `Importing ${candidate.name} from Google Drive and rendering your 56-preset studio…`
    );
    try {
      const summary = await importDriveArchive(
        accessToken,
        candidate.id,
        candidate.name,
        fontsCandidate ? { fileId: fontsCandidate.id, fileName: fontsCandidate.name } : null
      );
      setSession(summary);
      setPhase('ready');
      setActiveTab('presets');
    } catch (err) {
      if (err instanceof ApiAuthError) {
        handleAuthExpired();
        setPhase('landing');
        return;
      }
      setErrorMessage(err instanceof Error ? err.message : 'Failed to import from Google Drive.');
      setPhase('landing');
    }
  };

  const handleConnectDrive = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    setErrorMessage(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      const [zips, fonts] = await Promise.all([
        listDriveZips(result.accessToken).catch(() => []),
        findFontsZipInDrive(result.accessToken).catch(() => []),
      ]);
      setDriveZips(zips);
      setPendingFontsCandidate(fonts[0] ?? null);
      if (session) {
        // Already inside studio — fetch Drive images right away
        setIsLoadingDriveImages(true);
        const imgs = await listDriveImages(result.accessToken).catch(() => []);
        setDriveImages(imgs);
        setIsLoadingDriveImages(false);
        setActiveTab('wallpapers');
      } else if (zips.length > 0) {
        setPhase('selecting-drive');
      } else {
        setAuthNotice('Connected to Google Drive! Start with a template or upload any file below.');
      }
    } catch {
      setAuthNotice('Google Drive sign-in was cancelled or blocked. You can still use GRUB Studio freely without signing in.');
    } finally {
      setIsSigningIn(false);
      setIsLoadingDriveImages(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setToken(null);
    setUser(null);
    setDriveZips([]);
    setDriveImages([]);
    setPendingFontsCandidate(null);
    setAuthNotice(null);
  };

  const handleLoadDriveImages = async () => {
    if (!token) return;
    setIsLoadingDriveImages(true);
    setErrorMessage(null);
    try {
      const imgs = await listDriveImages(token);
      setDriveImages(imgs);
      if (imgs.length === 0) {
        setErrorMessage('No image files were found in your connected Google Drive.');
      }
    } catch (err) {
      if (err instanceof ApiAuthError) {
        handleAuthExpired();
        return;
      }
      setErrorMessage(err instanceof Error ? err.message : 'Unable to browse Drive images.');
    } finally {
      setIsLoadingDriveImages(false);
    }
  };

  const handleApplyTemplateWallpaper = async (templateId: string) => {
    if (!session) return;
    setIsRebuilding(true);
    setErrorMessage(null);
    try {
      const updated = await setTemplateWallpaper(session.sessionId, templateId, authCtx());
      setSession(updated);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to apply template wallpaper.');
    } finally {
      setIsRebuilding(false);
    }
  };

  const handleUploadSessionWallpaper = async (file: File) => {
    if (!session) return;
    setIsRebuilding(true);
    setErrorMessage(null);
    try {
      const updated = await uploadSessionWallpaper(session.sessionId, file, authCtx());
      setSession(updated);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload background image.');
    } finally {
      setIsRebuilding(false);
    }
  };

  const handleImportDriveWallpaper = async (file: DriveFileCandidate) => {
    if (!session || !token) return;
    setIsRebuilding(true);
    setErrorMessage(null);
    try {
      const updated = await importDriveWallpaper(session.sessionId, file.id, file.name, authCtx());
      setSession(updated);
    } catch (err) {
      if (err instanceof ApiAuthError) {
        handleAuthExpired();
        return;
      }
      setErrorMessage(err instanceof Error ? err.message : 'Failed to import wallpaper from Drive.');
    } finally {
      setIsRebuilding(false);
    }
  };

  const handleUploadFont = async (file: File) => {
    if (!session) return;
    setIsRebuilding(true);
    setErrorMessage(null);
    try {
      const updated = await uploadSessionFont(session.sessionId, file, authCtx());
      setSession(updated);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload font.');
    } finally {
      setIsRebuilding(false);
    }
  };

  const handleAttachFontsFromDrive = async () => {
    if (!token || !session) return;
    setIsAttachingFonts(true);
    setErrorMessage(null);
    try {
      const found = await findFontsZipInDrive(token);
      if (found.length === 0) {
        setErrorMessage('No file named "fonts.zip" was found in your Google Drive.');
        return;
      }
      const updated = await attachFontsZipFromDrive(
        token,
        session.sessionId,
        found[0].id,
        found[0].name,
        session.sessionKey
      );
      setSession(updated);
    } catch (err) {
      if (err instanceof ApiAuthError) {
        handleAuthExpired();
        return;
      }
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load fonts.zip from Drive.');
    } finally {
      setIsAttachingFonts(false);
    }
  };

  const handleRebuild = async (patch: Partial<GlassLayoutConfig>) => {
    if (!session) return;
    setIsRebuilding(true);
    setErrorMessage(null);
    try {
      const updated = await rebuildLayout(authCtx(), session.sessionId, patch);
      setSession(updated);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Rebuild failed.');
    } finally {
      setIsRebuilding(false);
    }
  };

  const handleSelectPreset = async (presetId: UiPresetId, openCustomizer: boolean) => {
    await handleRebuild({ presetId });
    if (openCustomizer) setActiveTab('customize');
  };

  const handleDownload = async (kind: 'release' | 'full') => {
    if (!session) return;
    setDownloadingKind(kind);
    setErrorMessage(null);
    try {
      const slug = session.layout.themeSlug || 'grub-studio-theme';
      const filename = kind === 'release' ? `${slug}-v1.0.0.zip` : `${slug}-full-repo.zip`;
      await downloadArchiveZip(authCtx(), session.sessionId, kind, filename);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingKind(null);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#0C0B10] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-[#B06BFF] animate-spin" />
      </div>
    );
  }

  if (phase === 'landing' && !session) {
    return (
      <SignedOutScreen
        onStartTemplate={handleStartTemplate}
        onUploadImage={handleUploadImageStart}
        onUploadZip={handleUploadZipStart}
        onSignIn={handleConnectDrive}
        isSigningIn={isSigningIn}
        isBusy={false}
        notice={errorMessage ?? authNotice}
      />
    );
  }

  const navItems: Array<{ id: StudioTab; label: string }> = [
    { id: 'presets', label: 'Presets' },
    { id: 'wallpapers', label: 'Wallpapers' },
    { id: 'customize', label: 'Customize' },
    { id: 'previews', label: 'Previews' },
    { id: 'inventory', label: 'Inventory' },
    { id: 'files', label: 'Files' },
    { id: 'validation', label: 'Validation' },
  ];

  return (
    <div className="min-h-screen bg-[#0C0B10] text-[#F1EFF5] flex flex-col">
      {/* Three-zone Top Bar */}
      <header className="h-16 px-6 lg:px-10 border-b border-white/[0.08] flex items-center justify-between gap-8 sticky top-0 z-20 bg-[#0C0B10]/95 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => {
            setSession(null);
            setPhase('landing');
            setErrorMessage(null);
          }}
          className="text-base font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer hover:text-white transition-colors"
        >
          GRUB Studio
        </button>

        {phase === 'ready' && session ? (
          <nav className="hidden md:flex items-center gap-6 text-sm">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'border-[#B06BFF] text-[#F1EFF5] font-medium'
                    : 'border-transparent text-[#A49EB2] hover:text-[#F1EFF5]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        ) : (
          <div className="hidden md:block" />
        )}

        <div className="flex items-center gap-2.5 shrink-0">
          {phase === 'ready' && session ? (
            <button
              type="button"
              onClick={() => handleDownload('release')}
              disabled={downloadingKind !== null}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#B06BFF] text-[#0C0B10] hover:bg-[#C389FF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingKind === 'release' ? 'Downloading…' : 'Release ZIP'}
            </button>
          ) : token ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/[0.12] text-[#A49EB2] hover:text-[#F1EFF5] hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Disconnect Drive
            </button>
          ) : null}
        </div>
      </header>

      {/* Mobile tab strip */}
      {phase === 'ready' && session && (
        <div className="md:hidden px-4 py-2 border-b border-white/[0.08] flex items-center gap-2 overflow-x-auto bg-[#131119]">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id ? 'bg-[#251D31] text-[#F1EFF5]' : 'text-[#A49EB2]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-6 lg:px-10 py-8 space-y-6">
        {errorMessage && (
          <div
            role="alert"
            className="border border-[#6E3B46] bg-[#24161B] rounded-xl px-5 py-4 text-sm text-[#F3C6C6] flex flex-wrap items-center justify-between gap-4"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#8E5360] text-[#F7DCDC] hover:bg-white/[0.05] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Dismiss
            </button>
          </div>
        )}

        {phase === 'building' && (
          <div className="border border-white/[0.08] bg-[#131119] rounded-xl p-12 flex flex-col items-center justify-center text-center gap-4 min-h-[360px]">
            <Loader2 className="w-7 h-7 text-[#B06BFF] animate-spin" />
            <div className="space-y-1.5 max-w-lg">
              <h1 className="text-lg font-semibold text-[#F1EFF5]">Building GRUB Theme</h1>
              <p className="text-sm text-[#A49EB2] leading-relaxed">{statusMessage}</p>
            </div>
          </div>
        )}

        {phase === 'selecting-drive' && token && (
          <div className="border border-white/[0.08] bg-[#131119] rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-base font-semibold text-[#F1EFF5]">
                  Select any ZIP from your Google Drive
                </h1>
                <p className="text-sm text-[#A49EB2] mt-1">
                  Connected as {user?.email ?? 'Google account'}. Choose an archive below, or
                  start fresh with a template wallpaper.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleStartTemplate('obsidian-silk')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/[0.12] text-[#F1EFF5] hover:bg-white/[0.06] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Use Template Instead
              </button>
            </div>
            <div className="divide-y divide-white/[0.06] max-h-[460px] overflow-y-auto">
              {driveZips.map((file) => (
                <div
                  key={file.id}
                  className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02]"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-mono text-sm text-[#F1EFF5] truncate">{file.name}</p>
                    <p className="text-xs text-[#767085] tabular-nums">
                      {file.size ? formatBytes(Number(file.size)) : 'ZIP archive'}
                      {file.modifiedTime
                        ? ` · Modified ${new Date(file.modifiedTime).toLocaleString()}`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => runDriveImport(token, file, pendingFontsCandidate)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#B06BFF] text-[#0C0B10] hover:bg-[#C389FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Import Archive
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {phase === 'ready' && session && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.08] text-xs text-[#A49EB2]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                <span className="font-mono text-[#F1EFF5]">{session.driveFileName}</span>
                {session.fontsZipName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#D2B6FF]">
                      {session.fontsZipName} ({session.fontsZipFileCount} fonts)
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{session.presets.length} presets</span>
                <span aria-hidden="true">·</span>
                <span>{session.fontFamilyName}</span>
                <span aria-hidden="true">·</span>
                <span>{session.availableFonts.length} fonts available</span>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                {!token ? (
                  <button
                    type="button"
                    onClick={handleConnectDrive}
                    disabled={isSigningIn}
                    className="inline-flex items-center gap-1.5 text-[#D2B6FF] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    {isSigningIn ? 'Connecting…' : 'Connect Google Drive'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="text-[#767085] hover:text-[#F1EFF5] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Disconnect Drive
                  </button>
                )}
              </div>
            </div>

            {activeTab === 'presets' && (
              <PresetGalleryView
                token={token}
                session={session}
                onSelectPreset={handleSelectPreset}
                onQuickUpdate={handleRebuild}
                onAttachFonts={handleAttachFontsFromDrive}
                onUploadFont={handleUploadFont}
                onDownloadRelease={() => handleDownload('release')}
                isGoogleConnected={Boolean(token)}
                isBusy={isRebuilding}
                isAttachingFonts={isAttachingFonts}
                onAuthError={handleAuthExpired}
              />
            )}
            {activeTab === 'wallpapers' && (
              <WallpapersView
                session={session}
                isGoogleConnected={Boolean(token)}
                isBusy={isRebuilding}
                driveImages={driveImages}
                isLoadingDriveImages={isLoadingDriveImages}
                onApplyTemplate={handleApplyTemplateWallpaper}
                onUploadWallpaper={handleUploadSessionWallpaper}
                onUploadZip={handleUploadZipStart}
                onUploadFont={handleUploadFont}
                onConnectDrive={handleConnectDrive}
                onLoadDriveImages={handleLoadDriveImages}
                onImportDriveImage={handleImportDriveWallpaper}
              />
            )}
            {activeTab === 'customize' && (
              <GlassTuningView
                token={token}
                session={session}
                onRebuild={handleRebuild}
                onDownload={handleDownload}
                onAttachFonts={handleAttachFontsFromDrive}
                onUploadWallpaper={handleUploadSessionWallpaper}
                onUploadFont={handleUploadFont}
                isGoogleConnected={Boolean(token)}
                isRebuilding={isRebuilding}
                isAttachingFonts={isAttachingFonts}
                downloadingKind={downloadingKind}
                onAuthError={handleAuthExpired}
              />
            )}
            {activeTab === 'previews' && (
              <PreviewsView
                token={token}
                session={session}
                onDownload={handleDownload}
                downloadingKind={downloadingKind}
                onAuthError={handleAuthExpired}
              />
            )}
            {activeTab === 'inventory' && (
              <InventoryView token={token} session={session} onAuthError={handleAuthExpired} />
            )}
            {activeTab === 'files' && (
              <RepoFilesView token={token} session={session} onAuthError={handleAuthExpired} />
            )}
            {activeTab === 'validation' && <ValidationView session={session} />}
          </>
        )}
      </main>
    </div>
  );
}
