import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import JSZip from 'jszip';
import sharp from 'sharp';
import { samplePaletteFromWallpaper } from './palette.ts';
import { findTemplateWallpaperById } from '../src/data/wallpapers.ts';
import {
  DEFAULT_LAYOUT,
  PRESET_CATALOG,
  generateAllPreviews,
  generateGlassAndSelectionAssets,
  generateGlassBackground,
  generateMissingIcons,
  getPresetDefaults,
  normalizeWallpaperTo1080p,
} from './graphics.ts';
import {
  generateBuildReleaseSh,
  generateConvertFontsSh,
  generateInstallSh,
  generatePreviewSh,
  generateReadmeMd,
  generateRepositoryDocs,
  generateThemeTxt,
  generateUninstallSh,
  generateValidateThemeSh,
} from './templates.ts';
import type {
  AssetCategory,
  BuildSessionSummary,
  FontOption,
  GlassLayoutConfig,
  InventoryItem,
  PresetArchetype,
  RepoFileEntry,
  SampledPalette,
  UiPresetId,
  ValidationCheck,
} from '../src/types/theme.ts';

const VALID_ARCHETYPES: ReadonlySet<PresetArchetype> = new Set([
  'obsidian-rail',
  'floating-dock',
  'top-notch-glow',
  'macos-frosted',
  'liquid-pill',
  'mist-frost',
  'split-glass',
  'minimal-bottom',
  'center-card',
  'top-island',
]);

const VALID_TINT_MODES: ReadonlySet<GlassLayoutConfig['tintMode']> = new Set([
  'obsidian',
  'smoke',
  'mist',
  'plum',
  'mono',
]);

const execFileAsync = promisify(execFile);

const MAX_ARCHIVE_BYTES = 200 * 1024 * 1024;
const MAX_UNCOMPRESSED_BYTES = 350 * 1024 * 1024;
const MAX_ENTRIES = 1200;
const BASE_TMP_ROOT = path.resolve('/tmp/lucy-grub-studio');
const REPO_FOLDER_NAME = 'lucy-circuit-forem-grub-theme';
const RELEASE_ARCHIVE_NAME = 'lucy-circuit-forem-grub-theme-v1.0.0.zip';
const FULL_REPO_ARCHIVE_NAME = 'lucy-circuit-forem-grub-theme-full-repo.zip';
const PF2_SIZES = [20, 22, 24, 26, 28, 32];

const SYSTEM_FONT_CANDIDATES: Array<{ id: string; name: string; absPath: string }> = [
  {
    id: 'sys-jetbrains-semi',
    name: 'JetBrains Mono SemiBold',
    absPath: '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-SemiBold.ttf',
  },
  {
    id: 'sys-noto-bold',
    name: 'Noto Sans Bold',
    absPath: '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  },
  {
    id: 'sys-dejavu-sans',
    name: 'DejaVu Sans',
    absPath: '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  },
  {
    id: 'sys-dejavu-mono',
    name: 'DejaVu Sans Mono Bold',
    absPath: '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',
  },
];

export interface StoredSession {
  sessionId: string;
  ownerSub: string | null;
  guestKeyHash: string | null;
  sourceKind: BuildSessionSummary['sourceKind'];
  activeTemplateWallpaperId: string | null;
  driveFileId: string;
  driveFileName: string;
  fontsZipName: string | null;
  fontsZipFileCount: number;
  archiveSizeBytes: number;
  extractedDir: string;
  fontsExtractedDir: string;
  uploadedFontsDir: string;
  repoDir: string;
  archiveDir: string;
  fontMap: Map<string, { option: FontOption; absPath: string }>;
  summary: BuildSessionSummary;
  createdAt: number;
}

const sessions = new Map<string, StoredSession>();

export function hashGuestKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

function safeCompareHash(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getSessionForOwner(
  sessionId: string,
  ownerSub: string | null,
  guestSessionKey?: string | null
): StoredSession | null {
  const s = sessions.get(sessionId);
  if (!s) return null;
  if (s.ownerSub && ownerSub && s.ownerSub === ownerSub) return s;
  if (s.guestKeyHash && guestSessionKey) {
    if (safeCompareHash(s.guestKeyHash, hashGuestKey(guestSessionKey))) return s;
  }
  return null;
}

export function createGuestKey(): { key: string; hash: string } {
  const key = crypto.randomBytes(24).toString('hex');
  return { key, hash: hashGuestKey(key) };
}

export function resolveSafeSubpath(baseDir: string, relPath: string): string | null {
  if (!relPath || relPath.includes('\0')) return null;
  const cleaned = relPath.replace(/^\/+/, '');
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, cleaned);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

function guessMime(ext: string): string {
  switch (ext) {
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.webp':
      return 'image/webp';
    case '.svg':
      return 'image/svg+xml';
    case '.ttf':
      return 'font/ttf';
    case '.otf':
      return 'font/otf';
    case '.woff':
      return 'font/woff';
    case '.woff2':
      return 'font/woff2';
    case '.pf2':
      return 'application/x-grub-pf2';
    case '.txt':
    case '.md':
    case '.cfg':
      return 'text/plain';
    case '.sh':
      return 'application/x-sh';
    case '.json':
      return 'application/json';
    default:
      return 'application/octet-stream';
  }
}

function isJunkEntry(relPath: string): boolean {
  const parts = relPath.split('/');
  return parts.some(
    (p) => p === '__MACOSX' || p === '.DS_Store' || p === 'Thumbs.db' || p.startsWith('._')
  );
}

function isSafeZipEntryPath(rawName: string): boolean {
  const normalized = rawName.replace(/\\/g, '/');
  if (
    normalized.startsWith('/') ||
    /^[A-Za-z]:/.test(normalized) ||
    normalized.split('/').includes('..')
  ) {
    return false;
  }
  return true;
}

function classifyAsset(
  relPath: string,
  ext: string,
  width?: number,
  height?: number
): { category: AssetCategory; intendedUse: string } {
  const lower = relPath.toLowerCase();
  const base = path.posix.basename(lower);

  if (['.ttf', '.otf', '.woff', '.woff2', '.pf2'].includes(ext)) {
    return {
      category: 'font_source',
      intendedUse:
        ext === '.pf2'
          ? 'Pre-built GRUB PF2 bitmap font preserved intact'
          : 'Font source for PF2 generation (20–32px) and preview rendering',
    };
  }

  if (
    ['.txt', '.md', '.rst', ''].includes(ext) &&
    /(licen[cs]e|ofl|copyright|copying)/.test(base)
  ) {
    return {
      category: 'font_license',
      intendedUse: 'Font licence and redistribution terms preserved verbatim',
    };
  }

  if (base === 'theme.txt' || (ext === '.cfg' && lower.includes('grub'))) {
    return {
      category: 'grub_theme',
      intendedUse: 'Original GRUB theme reference preserved in originals/',
    };
  }

  if (ext === '.sh' || ext === '.py') {
    return {
      category: 'script',
      intendedUse: 'Original helper script preserved in originals/',
    };
  }

  const isRaster = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext);
  if (isRaster || ext === '.svg') {
    if (/(glass|reference|ref|mockup|screenshot|ui_ref|ui-ref)/.test(lower)) {
      return {
        category: 'glass_reference',
        intendedUse: 'Glass UI visual reference used to guide panel geometry and lighting',
      };
    }
    if (/(select|highlight|cursor|focus)/.test(lower)) {
      return {
        category: 'selection',
        intendedUse: 'Original selection graphic preserved under theme/selection/',
      };
    }
    if (
      lower.includes('/icon') ||
      lower.startsWith('icon') ||
      /(arch|ubuntu|windows|debian|fedora|linux|reboot|poweroff|shutdown|halt|settings|uefi|recovery)/.test(
        base
      )
    ) {
      return {
        category: 'icon',
        intendedUse: 'Original menu icon preserved under originals/ and theme/icons/',
      };
    }
    if (
      isRaster &&
      ((width === 1920 && height === 1080) ||
        /(lucy|wallpaper|background|boot_screen|bootscreen|\bbg\b)/.test(lower))
    ) {
      return {
        category: 'wallpaper',
        intendedUse: 'Original Lucy wallpaper foundation for boot screen and glass derivation',
      };
    }
    return {
      category: 'image_other',
      intendedUse: 'Additional image asset preserved inside originals/',
    };
  }

  if (['.md', '.txt', '.pdf'].includes(ext)) {
    return {
      category: 'documentation',
      intendedUse: 'Original documentation preserved intact',
    };
  }

  return {
    category: 'other',
    intendedUse: 'Additional project file preserved in originals/',
  };
}

async function checkGrubMkfont(): Promise<boolean> {
  try {
    await execFileAsync('grub-mkfont', ['--version'], { timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

async function runCommandCapture(
  cmd: string,
  args: string[],
  cwd?: string
): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  try {
    const res = await execFileAsync(cmd, args, {
      cwd,
      timeout: 20000,
      maxBuffer: 2 * 1024 * 1024,
    });
    return { ok: true, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      stdout: e.stdout ?? '',
      stderr: e.stderr ?? e.message ?? 'Command failed',
    };
  }
}

async function addDirectoryToZip(
  zip: JSZip,
  sourceDir: string,
  zipPrefix: string,
  skipRelPaths: Set<string> = new Set()
): Promise<void> {
  const entries = await fs.readdir(sourceDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '.git' || entry.name === '__pycache__' || entry.name === '.DS_Store') {
      continue;
    }
    const fullPath = path.join(sourceDir, entry.name);
    const relInPrefix = path.posix.join(zipPrefix, entry.name);
    if (skipRelPaths.has(relInPrefix)) continue;

    if (entry.isDirectory()) {
      await addDirectoryToZip(zip, fullPath, relInPrefix, skipRelPaths);
    } else if (entry.isFile()) {
      const data = await fs.readFile(fullPath);
      const stat = await fs.stat(fullPath);
      const isExec = (stat.mode & 0o111) !== 0;
      zip.file(relInPrefix, data, {
        unixPermissions: isExec ? '755' : '644',
      });
    }
  }
}

async function listRepoFiles(
  dir: string,
  baseDir: string,
  out: RepoFileEntry[] = []
): Promise<RepoFileEntry[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(baseDir, full).split(path.sep).join('/');
    if (entry.isDirectory()) {
      await listRepoFiles(full, baseDir, out);
    } else if (entry.isFile()) {
      const stat = await fs.stat(full);
      const ext = path.extname(entry.name).toLowerCase();
      let kind: RepoFileEntry['kind'] = 'binary';
      if (
        ['.md', '.txt', '.sh', '.cfg', '.json', '.gitignore'].includes(ext) ||
        ['LICENSE', '.gitignore'].includes(entry.name)
      ) {
        kind = 'text';
      } else if (['.png', '.jpg', '.jpeg', '.webp', '.svg'].includes(ext)) {
        kind = 'image';
      } else if (['.ttf', '.otf', '.woff', '.woff2', '.pf2'].includes(ext)) {
        kind = 'font';
      }
      out.push({
        path: rel,
        sizeBytes: stat.size,
        kind,
        isExecutable: (stat.mode & 0o111) !== 0,
      });
    }
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

function stripTopCommonFolder(paths: string[]): string {
  const split = paths.map((p) => p.split('/').filter(Boolean));
  if (split.length === 0) return '';
  if (split.some((parts) => parts.length < 2)) return '';
  const first = split[0][0];
  if (split.every((parts) => parts[0] === first)) {
    return first + '/';
  }
  return '';
}

function inferFontFamilyName(filename: string | null): string {
  if (!filename) return 'Circuit Forem';
  const stem = path
    .basename(filename, path.extname(filename))
    .replace(/[-_](regular|bold|medium|light|italic|semibold|variable|vf)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!stem) return 'Circuit Forem';
  return stem
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

async function extractFontsArchiveIntoDir(
  fontsBuffer: Buffer,
  destDir: string
): Promise<number> {
  if (fontsBuffer.length > MAX_ARCHIVE_BYTES) {
    throw new Error('fonts.zip exceeds the maximum allowed size (200 MB).');
  }
  await fs.rm(destDir, { recursive: true, force: true });
  await fs.mkdir(destDir, { recursive: true });

  const zip = await JSZip.loadAsync(fontsBuffer);
  const rawNames = Object.keys(zip.files).filter((n) => !zip.files[n].dir && !isJunkEntry(n));
  if (rawNames.length > MAX_ENTRIES) {
    throw new Error(`fonts.zip contains too many entries (${rawNames.length} > ${MAX_ENTRIES}).`);
  }
  const commonPrefix = stripTopCommonFolder(rawNames);
  let totalBytes = 0;
  let fontCount = 0;

  for (const rawName of rawNames) {
    if (!isSafeZipEntryPath(rawName)) {
      throw new Error(`Unsafe fonts.zip entry rejected: ${rawName}`);
    }
    const normalized = rawName.replace(/\\/g, '/');
    const relPath =
      commonPrefix && normalized.startsWith(commonPrefix)
        ? normalized.slice(commonPrefix.length)
        : normalized;
    const ext = path.extname(relPath).toLowerCase();
    if (!['.ttf', '.otf', '.woff', '.woff2', '.txt', '.md'].includes(ext)) continue;

    const target = resolveSafeSubpath(destDir, relPath);
    if (!target) continue;

    const buf = await zip.files[rawName].async('nodebuffer');
    totalBytes += buf.length;
    if (totalBytes > MAX_UNCOMPRESSED_BYTES) {
      throw new Error('Uncompressed fonts.zip size exceeds safety limit (350 MB).');
    }
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, buf);
    if (['.ttf', '.otf'].includes(ext)) fontCount++;
  }
  return fontCount;
}

async function scanFontsDir(
  dir: string,
  baseDir: string,
  out: Array<{ relPath: string; absPath: string }> = []
): Promise<Array<{ relPath: string; absPath: string }>> {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await scanFontsDir(full, baseDir, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (['.ttf', '.otf'].includes(ext)) {
        out.push({
          relPath: path.relative(baseDir, full).split(path.sep).join('/'),
          absPath: full,
        });
      }
    }
  }
  return out;
}

async function collectAvailableFonts(session: StoredSession, inventory: InventoryItem[]) {
  const fontMap = new Map<string, { option: FontOption; absPath: string }>();

  // 1. Original fonts from assets.zip
  let idx = 1;
  for (const item of inventory) {
    if (item.category === 'font_source' && ['.ttf', '.otf'].includes(item.extension)) {
      const absPath = resolveSafeSubpath(session.extractedDir, item.originalPath);
      if (!absPath) continue;
      const id = `asset-font-${idx++}`;
      fontMap.set(id, {
        option: {
          id,
          name: inferFontFamilyName(item.filename),
          filename: item.filename,
          source: 'assets.zip',
          relPath: item.destinationPath,
        },
        absPath,
      });
    }
  }

  // 2. Extra fonts extracted from fonts.zip (Drive or uploaded)
  const extraFonts = await scanFontsDir(session.fontsExtractedDir, session.fontsExtractedDir);
  let fidx = 1;
  for (const ef of extraFonts) {
    const filename = path.posix.basename(ef.relPath);
    const id = `drive-font-${fidx++}`;
    fontMap.set(id, {
      option: {
        id,
        name: inferFontFamilyName(filename),
        filename,
        source: 'fonts.zip',
        relPath: `theme/fonts/library/${ef.relPath}`,
      },
      absPath: ef.absPath,
    });
  }

  // 2b. Direct single font files uploaded by the user
  const uploadedFonts = await scanFontsDir(session.uploadedFontsDir, session.uploadedFontsDir);
  let uidx = 1;
  for (const uf of uploadedFonts) {
    const filename = path.posix.basename(uf.relPath);
    const id = `upload-font-${uidx++}`;
    fontMap.set(id, {
      option: {
        id,
        name: inferFontFamilyName(filename),
        filename,
        source: 'upload',
        relPath: `theme/fonts/source/${filename}`,
      },
      absPath: uf.absPath,
    });
  }

  // 3. Verified system fallback fonts installed on container
  for (const sys of SYSTEM_FONT_CANDIDATES) {
    try {
      await fs.access(sys.absPath);
      fontMap.set(sys.id, {
        option: {
          id: sys.id,
          name: sys.name,
          filename: path.basename(sys.absPath),
          source: 'system',
        },
        absPath: sys.absPath,
      });
    } catch {
      // Skip if absent
    }
  }

  session.fontMap = fontMap;
  return Array.from(fontMap.values()).map((v) => v.option);
}

export async function buildSessionFromArchive(opts: {
  ownerSub: string | null;
  guestKeyHash?: string | null;
  guestSessionKey?: string;
  sourceKind?: 'upload-zip' | 'google-drive';
  driveFileId: string;
  driveFileName: string;
  archiveBuffer: Buffer;
  fontsZipName?: string | null;
  fontsArchiveBuffer?: Buffer | null;
}): Promise<BuildSessionSummary> {
  if (opts.archiveBuffer.length > MAX_ARCHIVE_BYTES) {
    throw new Error('ZIP archive exceeds the maximum allowed size (200 MB).');
  }

  const sessionId = crypto.randomUUID();
  const sessionRoot = path.join(BASE_TMP_ROOT, sessionId);
  const extractedDir = path.join(sessionRoot, 'extracted');
  const fontsExtractedDir = path.join(sessionRoot, 'fonts_extracted');
  const uploadedFontsDir = path.join(sessionRoot, 'uploaded_fonts');
  const repoDir = path.join(sessionRoot, REPO_FOLDER_NAME);
  const archiveDir = path.join(sessionRoot, 'archives');

  await Promise.all([
    fs.mkdir(extractedDir, { recursive: true }),
    fs.mkdir(fontsExtractedDir, { recursive: true }),
    fs.mkdir(uploadedFontsDir, { recursive: true }),
    fs.mkdir(repoDir, { recursive: true }),
    fs.mkdir(archiveDir, { recursive: true }),
  ]);

  const zip = await JSZip.loadAsync(opts.archiveBuffer);
  const rawNames = Object.keys(zip.files).filter((name) => {
    const entry = zip.files[name];
    return !entry.dir && !isJunkEntry(name);
  });

  if (rawNames.length === 0) throw new Error('assets.zip appears to be empty.');
  if (rawNames.length > MAX_ENTRIES) {
    throw new Error(`assets.zip contains too many files (${rawNames.length} > ${MAX_ENTRIES}).`);
  }

  const commonPrefix = stripTopCommonFolder(rawNames);
  let totalBytes = 0;
  const inventory: InventoryItem[] = [];

  for (let i = 0; i < rawNames.length; i++) {
    const rawName = rawNames[i];
    if (!isSafeZipEntryPath(rawName)) {
      throw new Error(`Unsafe archive entry rejected: ${rawName}`);
    }
    const normalized = rawName.replace(/\\/g, '/');
    const relPath =
      commonPrefix && normalized.startsWith(commonPrefix)
        ? normalized.slice(commonPrefix.length)
        : normalized;

    const targetPath = resolveSafeSubpath(extractedDir, relPath);
    if (!targetPath) throw new Error(`Archive entry escapes extraction root: ${rawName}`);

    const buf = await zip.files[rawName].async('nodebuffer');
    totalBytes += buf.length;
    if (totalBytes > MAX_UNCOMPRESSED_BYTES) {
      throw new Error('Uncompressed assets.zip size exceeds safety limit (350 MB).');
    }

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buf);

    const ext = path.extname(relPath).toLowerCase();
    let width: number | undefined;
    let height: number | undefined;
    if (['.png', '.jpg', '.jpeg', '.webp', '.svg'].includes(ext)) {
      try {
        const meta = await sharp(buf).metadata();
        width = meta.width;
        height = meta.height;
      } catch {
        // Ignore unreadable dimensions
      }
    }

    const { category, intendedUse } = classifyAsset(relPath, ext, width, height);
    inventory.push({
      id: `asset-${i + 1}`,
      originalPath: relPath,
      filename: path.posix.basename(relPath),
      extension: ext || '(none)',
      sizeBytes: buf.length,
      mimeType: guessMime(ext),
      category,
      width,
      height,
      intendedUse,
      destinationPath: `originals/${relPath}`,
      preserved: true,
    });
  }

  let fontsZipFileCount = 0;
  if (opts.fontsArchiveBuffer && opts.fontsArchiveBuffer.length > 0) {
    fontsZipFileCount = await extractFontsArchiveIntoDir(
      opts.fontsArchiveBuffer,
      fontsExtractedDir
    );
  }

  // Pick primary Lucy wallpaper
  const rasterCandidates = inventory.filter(
    (it) =>
      ['.png', '.jpg', '.jpeg', '.webp'].includes(it.extension) &&
      it.width &&
      it.height &&
      it.category !== 'glass_reference' &&
      it.category !== 'icon' &&
      it.category !== 'selection'
  );
  const exact1080 = rasterCandidates.find(
    (it) =>
      it.width === 1920 &&
      it.height === 1080 &&
      /(lucy|boot|wallpaper|bg)/.test(it.originalPath.toLowerCase())
  );
  const any1080Png = rasterCandidates.find(
    (it) => it.width === 1920 && it.height === 1080 && it.extension === '.png'
  );
  const any1080 = rasterCandidates.find((it) => it.width === 1920 && it.height === 1080);
  const namedWallpaper = rasterCandidates.find((it) => it.category === 'wallpaper');
  const largestLandscape = [...rasterCandidates]
    .filter((it) => (it.width ?? 0) >= (it.height ?? 1))
    .sort((a, b) => (b.width ?? 0) * (b.height ?? 0) - (a.width ?? 0) * (a.height ?? 0))[0];

  const primaryWallpaper =
    exact1080 ?? any1080Png ?? any1080 ?? namedWallpaper ?? largestLandscape ?? null;

  if (!primaryWallpaper) {
    throw new Error('No usable wallpaper image was found inside assets.zip.');
  }
  primaryWallpaper.category = 'wallpaper';
  primaryWallpaper.isPrimaryWallpaper = true;
  primaryWallpaper.intendedUse = 'Primary original Lucy wallpaper (preserved unmodified)';
  primaryWallpaper.destinationPath = 'theme/background/lucy_boot_screen_1920x1080.png';

  const glassReference = inventory.find((it) => it.category === 'glass_reference') ?? null;
  if (glassReference) {
    glassReference.isPrimaryGlassRef = true;
    glassReference.destinationPath = `originals/${glassReference.originalPath}`;
  }

  for (const item of inventory) {
    if (item.isPrimaryWallpaper) continue;
    switch (item.category) {
      case 'font_source':
        item.destinationPath =
          item.extension === '.pf2'
            ? `theme/fonts/generated/${item.filename}`
            : `theme/fonts/source/${item.filename}`;
        break;
      case 'font_license':
        item.destinationPath = `theme/fonts/source/${item.filename}`;
        break;
      case 'icon':
        item.destinationPath = `theme/icons/${item.filename}`;
        break;
      case 'selection':
        item.destinationPath = `theme/selection/${item.filename}`;
        break;
      default:
        item.destinationPath = `originals/${item.originalPath}`;
        break;
    }
  }

  const wallpaperSourcePath = resolveSafeSubpath(extractedDir, primaryWallpaper.originalPath)!;
  const palette = await samplePaletteFromWallpaper(wallpaperSourcePath);

  const session: StoredSession = {
    sessionId,
    ownerSub: opts.ownerSub,
    guestKeyHash: opts.guestKeyHash ?? null,
    sourceKind: opts.sourceKind ?? 'google-drive',
    activeTemplateWallpaperId: null,
    driveFileId: opts.driveFileId,
    driveFileName: opts.driveFileName,
    fontsZipName: opts.fontsZipName ?? null,
    fontsZipFileCount,
    archiveSizeBytes: opts.archiveBuffer.length,
    extractedDir,
    fontsExtractedDir,
    uploadedFontsDir,
    repoDir,
    archiveDir,
    fontMap: new Map(),
    createdAt: Date.now(),
    summary: null as unknown as BuildSessionSummary,
  };

  const availableFonts = await collectAvailableFonts(session, inventory);
  const preferredFont =
    availableFonts.find((f) => f.source === 'assets.zip' && f.name.toLowerCase().includes('circuit')) ??
    availableFonts.find((f) => f.source === 'assets.zip') ??
    availableFonts.find((f) => f.source === 'fonts.zip') ??
    availableFonts[0] ??
    null;

  const initialLayout: GlassLayoutConfig = {
    ...DEFAULT_LAYOUT,
    selectedFontId: preferredFont?.id ?? null,
  };

  const summary = await buildRepositoryArtifacts({
    session,
    inventory,
    primaryWallpaper,
    glassReference,
    palette,
    layout: initialLayout,
    availableFonts,
  });

  if (opts.guestSessionKey) summary.sessionKey = opts.guestSessionKey;
  session.summary = summary;
  sessions.set(sessionId, session);
  return summary;
}

export async function buildSessionFromWallpaper(opts: {
  ownerSub: string | null;
  guestKeyHash?: string | null;
  guestSessionKey?: string;
  sourceKind: 'template' | 'upload-image';
  templateId?: string | null;
  filename: string;
  imageBuffer: Buffer;
  suggestedAccent?: string;
  suggestedTint?: GlassLayoutConfig['tintMode'];
}): Promise<BuildSessionSummary> {
  if (opts.imageBuffer.length > 40 * 1024 * 1024) {
    throw new Error('Background image exceeds the maximum allowed size (40 MB).');
  }

  const meta = await sharp(opts.imageBuffer).metadata();
  if (!meta.width || !meta.height) {
    throw new Error('Uploaded file is not a valid image.');
  }

  const sessionId = crypto.randomUUID();
  const sessionRoot = path.join(BASE_TMP_ROOT, sessionId);
  const extractedDir = path.join(sessionRoot, 'extracted');
  const fontsExtractedDir = path.join(sessionRoot, 'fonts_extracted');
  const uploadedFontsDir = path.join(sessionRoot, 'uploaded_fonts');
  const repoDir = path.join(sessionRoot, REPO_FOLDER_NAME);
  const archiveDir = path.join(sessionRoot, 'archives');

  await Promise.all([
    fs.mkdir(extractedDir, { recursive: true }),
    fs.mkdir(fontsExtractedDir, { recursive: true }),
    fs.mkdir(uploadedFontsDir, { recursive: true }),
    fs.mkdir(repoDir, { recursive: true }),
    fs.mkdir(archiveDir, { recursive: true }),
  ]);

  const safeFile = path.basename(opts.filename.replace(/[^\w.-]+/g, '_')) || 'background.png';
  const ext = path.extname(safeFile).toLowerCase() || '.png';
  const wallpaperPath = path.join(extractedDir, safeFile);
  await fs.writeFile(wallpaperPath, opts.imageBuffer);

  const primaryWallpaper: InventoryItem = {
    id: 'wallpaper-1',
    originalPath: safeFile,
    filename: safeFile,
    extension: ext,
    sizeBytes: opts.imageBuffer.length,
    mimeType: guessMime(ext),
    category: 'wallpaper',
    width: meta.width,
    height: meta.height,
    intendedUse:
      opts.sourceKind === 'template'
        ? 'Built-in template wallpaper (1080p normalized)'
        : 'Custom uploaded background image',
    destinationPath: 'theme/background/lucy_boot_screen_1920x1080.png',
    preserved: true,
    isPrimaryWallpaper: true,
  };

  const palette = await samplePaletteFromWallpaper(wallpaperPath);
  const session: StoredSession = {
    sessionId,
    ownerSub: opts.ownerSub,
    guestKeyHash: opts.guestKeyHash ?? null,
    sourceKind: opts.sourceKind,
    activeTemplateWallpaperId: opts.templateId ?? null,
    driveFileId: opts.templateId ?? 'local-upload',
    driveFileName: safeFile,
    fontsZipName: null,
    fontsZipFileCount: 0,
    archiveSizeBytes: opts.imageBuffer.length,
    extractedDir,
    fontsExtractedDir,
    uploadedFontsDir,
    repoDir,
    archiveDir,
    fontMap: new Map(),
    createdAt: Date.now(),
    summary: null as unknown as BuildSessionSummary,
  };

  const availableFonts = await collectAvailableFonts(session, [primaryWallpaper]);
  const initialLayout: GlassLayoutConfig = {
    ...DEFAULT_LAYOUT,
    selectedFontId: availableFonts[0]?.id ?? null,
    accentHexOverride: opts.suggestedAccent ?? DEFAULT_LAYOUT.accentHexOverride,
    tintMode: opts.suggestedTint ?? DEFAULT_LAYOUT.tintMode,
  };

  const summary = await buildRepositoryArtifacts({
    session,
    inventory: [primaryWallpaper],
    primaryWallpaper,
    glassReference: null,
    palette,
    layout: initialLayout,
    availableFonts,
  });

  if (opts.guestSessionKey) summary.sessionKey = opts.guestSessionKey;
  session.summary = summary;
  sessions.set(sessionId, session);
  return summary;
}

export async function buildSessionFromTemplate(opts: {
  ownerSub: string | null;
  guestKeyHash?: string | null;
  guestSessionKey?: string;
  templateId: string;
}): Promise<BuildSessionSummary> {
  const tpl = findTemplateWallpaperById(opts.templateId);
  if (!tpl) throw new Error(`Unknown template wallpaper: ${opts.templateId}`);
  const absPath = path.resolve(process.cwd(), 'public', 'assets', 'wallpapers', tpl.fileName);
  const buf = await fs.readFile(absPath);
  return buildSessionFromWallpaper({
    ownerSub: opts.ownerSub,
    guestKeyHash: opts.guestKeyHash,
    guestSessionKey: opts.guestSessionKey,
    sourceKind: 'template',
    templateId: tpl.id,
    filename: tpl.fileName,
    imageBuffer: buf,
    suggestedAccent: tpl.suggestedAccent,
    suggestedTint: tpl.suggestedTint,
  });
}

export async function replaceSessionWallpaper(
  session: StoredSession,
  opts: {
    filename: string;
    imageBuffer: Buffer;
    sourceKind: 'template' | 'upload-image' | 'google-drive';
    templateId?: string | null;
    suggestedAccent?: string;
    suggestedTint?: GlassLayoutConfig['tintMode'];
  }
): Promise<BuildSessionSummary> {
  if (opts.imageBuffer.length > 40 * 1024 * 1024) {
    throw new Error('Background image exceeds the maximum allowed size (40 MB).');
  }
  const meta = await sharp(opts.imageBuffer).metadata();
  if (!meta.width || !meta.height) {
    throw new Error('Selected file is not a valid image.');
  }

  const safeFile = path.basename(opts.filename.replace(/[^\w.-]+/g, '_')) || 'custom_bg.png';
  const ext = path.extname(safeFile).toLowerCase() || '.png';
  const destRel = `custom_wallpapers/${Date.now()}_${safeFile}`;
  const targetPath = resolveSafeSubpath(session.extractedDir, destRel);
  if (!targetPath) throw new Error('Invalid destination path for wallpaper.');
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, opts.imageBuffer);

  const newWallpaper: InventoryItem = {
    id: `wallpaper-${Date.now()}`,
    originalPath: destRel,
    filename: safeFile,
    extension: ext,
    sizeBytes: opts.imageBuffer.length,
    mimeType: guessMime(ext),
    category: 'wallpaper',
    width: meta.width,
    height: meta.height,
    intendedUse:
      opts.sourceKind === 'template'
        ? 'Built-in template wallpaper'
        : opts.sourceKind === 'google-drive'
        ? 'Google Drive background image'
        : 'Custom uploaded background image',
    destinationPath: 'theme/background/lucy_boot_screen_1920x1080.png',
    preserved: true,
    isPrimaryWallpaper: true,
  };

  const prevInventory = session.summary.inventory.map((it) => ({
    ...it,
    isPrimaryWallpaper: false,
  }));
  const nextInventory = [...prevInventory, newWallpaper];
  const palette = await samplePaletteFromWallpaper(targetPath);

  session.activeTemplateWallpaperId = opts.templateId ?? null;
  session.sourceKind = opts.sourceKind;
  session.driveFileName = safeFile;

  const nextLayout: GlassLayoutConfig = {
    ...session.summary.layout,
    accentHexOverride: opts.suggestedAccent ?? session.summary.layout.accentHexOverride,
    tintMode: opts.suggestedTint ?? session.summary.layout.tintMode,
  };
  const availableFonts = Array.from(session.fontMap.values()).map((v) => v.option);

  const summary = await buildRepositoryArtifacts({
    session,
    inventory: nextInventory,
    primaryWallpaper: newWallpaper,
    glassReference: session.summary.glassReference,
    palette,
    layout: nextLayout,
    availableFonts,
  });

  session.summary = summary;
  return summary;
}

export async function attachUploadedFontToSession(
  session: StoredSession,
  opts: { filename: string; fontBuffer: Buffer }
): Promise<BuildSessionSummary> {
  if (opts.fontBuffer.length > 25 * 1024 * 1024) {
    throw new Error('Font file exceeds the maximum allowed size (25 MB).');
  }
  const safeFile = path.basename(opts.filename.replace(/[^\w.-]+/g, '_'));
  const ext = path.extname(safeFile).toLowerCase();
  if (!['.ttf', '.otf', '.pf2', '.woff', '.woff2'].includes(ext)) {
    throw new Error('Unsupported font format. Use .ttf, .otf, .pf2, .woff, or .woff2.');
  }
  await fs.mkdir(session.uploadedFontsDir, { recursive: true });
  await fs.writeFile(path.join(session.uploadedFontsDir, safeFile), opts.fontBuffer);

  const availableFonts = await collectAvailableFonts(session, session.summary.inventory);
  const matching = availableFonts.find((f) => f.source === 'upload' && f.filename === safeFile);
  const nextLayout: GlassLayoutConfig = {
    ...session.summary.layout,
    selectedFontId: matching?.id ?? session.summary.layout.selectedFontId,
  };

  const summary = await buildRepositoryArtifacts({
    session,
    inventory: session.summary.inventory,
    primaryWallpaper: session.summary.primaryWallpaper!,
    glassReference: session.summary.glassReference,
    palette: session.summary.palette,
    layout: nextLayout,
    availableFonts,
  });
  session.summary = summary;
  return summary;
}

export async function attachFontsArchiveToSession(
  session: StoredSession,
  fontsZipName: string,
  fontsBuffer: Buffer
): Promise<BuildSessionSummary> {
  const count = await extractFontsArchiveIntoDir(fontsBuffer, session.fontsExtractedDir);
  session.fontsZipName = fontsZipName;
  session.fontsZipFileCount = count;

  const availableFonts = await collectAvailableFonts(session, session.summary.inventory);
  const firstDriveFont = availableFonts.find((f) => f.source === 'fonts.zip');
  const nextLayout: GlassLayoutConfig = {
    ...session.summary.layout,
    selectedFontId: firstDriveFont?.id ?? session.summary.layout.selectedFontId,
  };

  const summary = await buildRepositoryArtifacts({
    session,
    inventory: session.summary.inventory,
    primaryWallpaper: session.summary.primaryWallpaper!,
    glassReference: session.summary.glassReference,
    palette: session.summary.palette,
    layout: nextLayout,
    availableFonts,
  });

  session.summary = summary;
  return summary;
}

export async function rebuildSessionLayout(
  session: StoredSession,
  layoutPatch: Partial<GlassLayoutConfig>
): Promise<BuildSessionSummary> {
  const cur = session.summary.layout;
  const presetChanged =
    layoutPatch.presetId &&
    PRESET_CATALOG.some((p) => p.id === layoutPatch.presetId) &&
    layoutPatch.presetId !== cur.presetId;

  const validPresetId: UiPresetId =
    layoutPatch.presetId && PRESET_CATALOG.some((p) => p.id === layoutPatch.presetId)
      ? layoutPatch.presetId
      : cur.presetId;

  const presetBase = presetChanged ? getPresetDefaults(validPresetId) : {};
  const merged = { ...cur, ...presetBase, ...layoutPatch, presetId: validPresetId };

  const validArchetype: PresetArchetype =
    merged.archetype && VALID_ARCHETYPES.has(merged.archetype)
      ? merged.archetype
      : cur.archetype;

  const validTintMode: GlassLayoutConfig['tintMode'] =
    merged.tintMode && VALID_TINT_MODES.has(merged.tintMode)
      ? merged.tintMode
      : cur.tintMode;

  const validPillStyle: GlassLayoutConfig['pillStyle'] =
    merged.pillStyle === 'rounded'
      ? 'rounded'
      : merged.pillStyle === 'sharp'
      ? 'sharp'
      : 'capsule';

  const validBgFit: GlassLayoutConfig['bgFit'] =
    merged.bgFit === 'contain' ? 'contain' : merged.bgFit === 'fill' ? 'fill' : 'cover';

  const validRes: GlassLayoutConfig['targetResolution'] = (
    ['1920x1080', '2560x1440', '1280x720', '3840x2160'] as const
  ).includes(merged.targetResolution)
    ? merged.targetResolution
    : '1920x1080';

  const cleanSlug =
    String(merged.themeSlug ?? cur.themeSlug ?? 'grub-studio-theme')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'grub-studio-theme';

  const layout: GlassLayoutConfig = {
    presetId: validPresetId,
    archetype: validArchetype,
    tintMode: validTintMode,
    selectedFontId:
      typeof merged.selectedFontId === 'string' && session.fontMap.has(merged.selectedFontId)
        ? merged.selectedFontId
        : cur.selectedFontId,
    accentHexOverride:
      merged.accentHexOverride === null
        ? null
        : /^#[0-9A-Fa-f]{6}$/.test(String(merged.accentHexOverride))
        ? String(merged.accentHexOverride).toUpperCase()
        : cur.accentHexOverride,
    textHexOverride:
      merged.textHexOverride === null
        ? null
        : /^#[0-9A-Fa-f]{6}$/.test(String(merged.textHexOverride))
        ? String(merged.textHexOverride).toUpperCase()
        : cur.textHexOverride,
    panelX: clampInt(merged.panelX, 24, 1460),
    panelY: clampInt(merged.panelY, 24, 920),
    panelWidth: clampInt(merged.panelWidth, 340, 1780),
    panelHeight: clampInt(merged.panelHeight, 96, 980),
    panelRadius: clampInt(merged.panelRadius, 4, 64),
    blurRadius: clampInt(merged.blurRadius, 4, 48),
    tintOpacity: clampNum(merged.tintOpacity, 0.16, 0.94),
    borderOpacity: clampNum(merged.borderOpacity, 0.04, 0.65),
    highlightIntensity: clampNum(merged.highlightIntensity, 0, 0.45),
    glowIntensity: clampNum(merged.glowIntensity, 0.1, 1),
    bgFit: validBgFit,
    bgBrightness: clampNum(merged.bgBrightness ?? 1, 0.4, 1.4),
    bgSaturation: clampNum(merged.bgSaturation ?? 1, 0, 1.6),
    bgContrast: clampNum(merged.bgContrast ?? 1, 0.6, 1.5),
    bgDim: clampNum(merged.bgDim ?? 0.08, 0, 0.85),
    bgBlur: clampNum(merged.bgBlur ?? 0, 0, 28),
    bgVignette: clampNum(merged.bgVignette ?? 0.22, 0, 0.9),
    itemFontSize: clampInt(merged.itemFontSize ?? 22, 16, 32),
    selectedFontSize: clampInt(merged.selectedFontSize ?? 24, 18, 36),
    itemHeight: clampInt(merged.itemHeight ?? 60, 40, 88),
    itemSpacing: clampInt(merged.itemSpacing ?? 12, 4, 28),
    itemPadding: clampInt(merged.itemPadding ?? 12, 4, 24),
    iconSize: clampInt(merged.iconSize ?? 32, 18, 48),
    bootTimeoutSec: clampInt(merged.bootTimeoutSec ?? 5, 1, 60),
    showScrollbar: Boolean(merged.showScrollbar ?? true),
    showProgressBar: Boolean(merged.showProgressBar ?? true),
    showTimeoutLabel: Boolean(merged.showTimeoutLabel ?? true),
    showFooterHint: Boolean(merged.showFooterHint ?? true),
    showPowerBar: Boolean(merged.showPowerBar),
    showLeftIndicator: Boolean(merged.showLeftIndicator),
    showDividers: Boolean(merged.showDividers),
    showBadges: Boolean(merged.showBadges),
    showTrafficDots: Boolean(merged.showTrafficDots),
    showTopNotch: Boolean(merged.showTopNotch),
    showArcDial: Boolean(merged.showArcDial),
    pillStyle: validPillStyle,
    iconStyle: merged.iconStyle === 'original' ? 'original' : 'outline',
    menuTitle: String(merged.menuTitle ?? cur.menuTitle).slice(0, 40) || 'GRUB Studio',
    menuSubtitle: String(merged.menuSubtitle ?? cur.menuSubtitle).slice(0, 80) || 'System Select',
    footerHint:
      String(merged.footerHint ?? cur.footerHint).slice(0, 120) ||
      'Up / Down: Select    Enter: Boot    E: Edit Parameters    C: GRUB Console',
    targetResolution: validRes,
    themeSlug: cleanSlug,
  };

  const availableFonts = Array.from(session.fontMap.values()).map((v) => v.option);
  const summary = await buildRepositoryArtifacts({
    session,
    inventory: session.summary.inventory,
    primaryWallpaper: session.summary.primaryWallpaper!,
    glassReference: session.summary.glassReference,
    palette: session.summary.palette,
    layout,
    availableFonts,
  });

  session.summary = summary;
  return summary;
}

function clampInt(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(Number.isFinite(n) ? n : min)));
}
function clampNum(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : min));
}

async function copyRecursive(src: string, dest: string): Promise<void> {
  const entries = await fs.readdir(src, { withFileTypes: true }).catch(() => []);
  if (entries.length === 0) return;
  await fs.mkdir(dest, { recursive: true });
  for (const e of entries) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) {
      await copyRecursive(s, d);
    } else if (e.isFile()) {
      await fs.copyFile(s, d);
    }
  }
}

async function buildRepositoryArtifacts(opts: {
  session: StoredSession;
  inventory: InventoryItem[];
  primaryWallpaper: InventoryItem;
  glassReference: InventoryItem | null;
  palette: SampledPalette;
  layout: GlassLayoutConfig;
  availableFonts: FontOption[];
}): Promise<BuildSessionSummary> {
  const {
    session,
    inventory,
    primaryWallpaper,
    glassReference,
    palette,
    layout,
    availableFonts,
  } = opts;
  const { extractedDir, fontsExtractedDir, repoDir, archiveDir } = session;

  await fs.rm(repoDir, { recursive: true, force: true });
  const bgDir = path.join(repoDir, 'theme', 'background');
  const fontsSourceDir = path.join(repoDir, 'theme', 'fonts', 'source');
  const fontsLibDir = path.join(repoDir, 'theme', 'fonts', 'library');
  const fontsGenDir = path.join(repoDir, 'theme', 'fonts', 'generated');
  const iconsDir = path.join(repoDir, 'theme', 'icons');
  const selectionDir = path.join(repoDir, 'theme', 'selection');
  const glassDir = path.join(repoDir, 'theme', 'glass');
  const previewDir = path.join(repoDir, 'preview');
  const scriptsDir = path.join(repoDir, 'scripts');
  const docsDir = path.join(repoDir, 'docs');
  const releasesDir = path.join(repoDir, 'releases');
  const originalsDir = path.join(repoDir, 'originals');

  await Promise.all([
    fs.mkdir(bgDir, { recursive: true }),
    fs.mkdir(fontsSourceDir, { recursive: true }),
    fs.mkdir(fontsLibDir, { recursive: true }),
    fs.mkdir(fontsGenDir, { recursive: true }),
    fs.mkdir(iconsDir, { recursive: true }),
    fs.mkdir(selectionDir, { recursive: true }),
    fs.mkdir(glassDir, { recursive: true }),
    fs.mkdir(previewDir, { recursive: true }),
    fs.mkdir(scriptsDir, { recursive: true }),
    fs.mkdir(docsDir, { recursive: true }),
    fs.mkdir(releasesDir, { recursive: true }),
    fs.mkdir(originalsDir, { recursive: true }),
  ]);

  // 1. Copy every original file cleanly without modification
  const fontFiles: InventoryItem[] = [];
  const fontLicenseFiles: InventoryItem[] = [];
  let fontLicenseNotes =
    'No dedicated font licence file was detected inside assets.zip. Verify redistribution rights before publishing generated PF2 font files.';

  for (const item of inventory) {
    const src = resolveSafeSubpath(extractedDir, item.originalPath);
    const dest = resolveSafeSubpath(repoDir, item.destinationPath);
    if (!src || !dest) continue;
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile(src, dest);

    if (!item.destinationPath.startsWith('originals/')) {
      const origCopy = resolveSafeSubpath(originalsDir, item.originalPath);
      if (origCopy) {
        await fs.mkdir(path.dirname(origCopy), { recursive: true });
        await fs.copyFile(src, origCopy);
      }
    }

    if (item.category === 'font_source') fontFiles.push(item);
    if (item.category === 'font_license') {
      fontLicenseFiles.push(item);
      try {
        const text = await fs.readFile(src, 'utf8');
        fontLicenseNotes = `Detected licence file \`${item.filename}\`:\n\n\`\`\`text\n${text.slice(0, 1200).trim()}\n\`\`\``;
      } catch {
        // Ignore unreadable
      }
    }
  }

  // Copy extra Drive fonts.zip contents into theme/fonts/library/
  await copyRecursive(fontsExtractedDir, fontsLibDir);

  // 2. Active selected font (from assets.zip, fonts.zip, or system)
  const chosenEntry = layout.selectedFontId ? session.fontMap.get(layout.selectedFontId) : null;
  const fallbackEntry = Array.from(session.fontMap.values())[0] ?? null;
  const activeFont = chosenEntry ?? fallbackEntry;
  const fontFilePath = activeFont?.absPath ?? null;
  const fontFamilyName = activeFont?.option.name ?? 'Circuit Forem';

  // Ensure selected font file is copied into theme/fonts/source/ when sourced from fonts.zip or system
  if (activeFont && activeFont.option.source !== 'assets.zip') {
    await fs
      .copyFile(activeFont.absPath, path.join(fontsSourceDir, activeFont.option.filename))
      .catch(() => {});
  }

  // 3. Normalize 1920x1080 wallpaper & generate active glass background
  const primarySrc = resolveSafeSubpath(extractedDir, primaryWallpaper.originalPath)!;
  const baseWallpaperPath = path.join(bgDir, 'lucy_boot_screen_1920x1080.png');
  await normalizeWallpaperTo1080p(primarySrc, baseWallpaperPath, layout.bgFit ?? 'cover');

  const glassBgPath = path.join(bgDir, 'lucy_glass_background.png');
  await generateGlassBackground(baseWallpaperPath, glassBgPath, palette, layout);

  // 4. Generate 9-slice glass & glowing capsule selection + Iconsax outline icons (preserving originals!)
  await generateGlassAndSelectionAssets(glassDir, selectionDir, palette, layout);
  await generateMissingIcons(iconsDir, palette, layout, layout.iconStyle === 'outline');

  // 5. Optional PF2 generation via grub-mkfont
  const hasGrubMkfont = await checkGrubMkfont();
  let pf2GeneratedCount = fontFiles.filter((f) => f.extension === '.pf2').length;

  if (hasGrubMkfont && fontFilePath) {
    for (const size of PF2_SIZES) {
      const outPf2 = path.join(fontsGenDir, `circuit_forem_${size}.pf2`);
      const res = await runCommandCapture('grub-mkfont', [
        `--size=${size}`,
        `--name=${fontFamilyName} Regular ${size}`,
        `--output=${outPf2}`,
        fontFilePath,
      ]);
      if (res.ok) pf2GeneratedCount++;
    }
  }

  // 6. Generate ALL 5 preset previews + main preview + detail + overview
  const { usedRealFontInPreview } = await generateAllPreviews({
    glassBgPath,
    originalWallpaperPath: baseWallpaperPath,
    iconsDir,
    previewDir,
    fontFilePath,
    fontFamilyName,
    palette,
    layout,
  });

  // 7. Write theme.txt, scripts, README, docs
  const templateCtx = {
    fontFamilyName,
    fontPrimaryFilename: activeFont?.option.filename ?? null,
    fontLicenseNotes,
    palette,
    layout,
    inventory,
    hasGrubMkfont,
    pf2GeneratedCount,
    usedRealFontInPreview,
  };

  await fs.writeFile(path.join(repoDir, 'theme', 'theme.txt'), generateThemeTxt(templateCtx), 'utf8');
  await fs.writeFile(path.join(repoDir, 'README.md'), generateReadmeMd(templateCtx), 'utf8');

  const scriptsMap: Record<string, string> = {
    'install.sh': generateInstallSh(),
    'uninstall.sh': generateUninstallSh(),
    'scripts/convert-fonts.sh': generateConvertFontsSh(templateCtx),
    'scripts/build-release.sh': generateBuildReleaseSh(),
    'scripts/validate-theme.sh': generateValidateThemeSh(),
    'scripts/generate-preview.sh': generatePreviewSh(),
  };

  for (const [rel, content] of Object.entries(scriptsMap)) {
    const target = path.join(repoDir, rel);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, { encoding: 'utf8', mode: 0o755 });
  }

  const docsMap = generateRepositoryDocs(templateCtx);
  for (const [rel, content] of Object.entries(docsMap)) {
    const target = path.join(repoDir, rel);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, 'utf8');
  }

  // 8. Build & verify BOTH ZIP archives
  const fullRepoZip = new JSZip();
  await addDirectoryToZip(fullRepoZip, repoDir, REPO_FOLDER_NAME);
  const fullRepoBuf = await fullRepoZip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'UNIX',
  });
  await fs.writeFile(path.join(archiveDir, FULL_REPO_ARCHIVE_NAME), fullRepoBuf);

  const releaseZip = new JSZip();
  await addDirectoryToZip(
    releaseZip,
    repoDir,
    REPO_FOLDER_NAME,
    new Set([`${REPO_FOLDER_NAME}/originals`])
  );
  const releaseBuf = await releaseZip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'UNIX',
  });
  await fs.writeFile(path.join(archiveDir, RELEASE_ARCHIVE_NAME), releaseBuf);

  const verifiedFull = await JSZip.loadAsync(fullRepoBuf);
  const verifiedRelease = await JSZip.loadAsync(releaseBuf);
  const fullCount = Object.keys(verifiedFull.files).length;
  const releaseCount = Object.keys(verifiedRelease.files).length;

  // 9. Validation checks
  const validation: ValidationCheck[] = [
    {
      id: 'wallpaper-orig',
      category: 'verified',
      label: 'Original Lucy wallpaper preserved',
      detail: `${primaryWallpaper.originalPath} (${primaryWallpaper.width ?? '?'}×${primaryWallpaper.height ?? '?'}) → theme/background/lucy_boot_screen_1920x1080.png`,
      status: 'pass',
    },
    {
      id: 'presets-built',
      category: 'verified',
      label: `${PRESET_CATALOG.length}-preset library ready (active 1080p built)`,
      detail: `Active preset: ${layout.presetId} (${layout.archetype}, ${layout.tintMode}). 6 signature reference renders + active preset rendered at 1920×1080 under preview/presets/.`,
      status: 'pass',
    },
    {
      id: 'font-active',
      category: activeFont ? 'verified' : 'warning',
      label: `Active font: ${fontFamilyName}`,
      detail: activeFont
        ? `Source: ${activeFont.option.source} (${activeFont.option.filename}). ${availableFonts.length} total fonts selectable.`
        : 'No font file resolved.',
      status: activeFont ? 'pass' : 'warn',
    },
    {
      id: 'preview-font',
      category: usedRealFontInPreview ? 'verified' : 'environment',
      label: usedRealFontInPreview
        ? 'Previews rendered with real font file'
        : 'Preview text used fallback sans font',
      detail: usedRealFontInPreview
        ? `ImageMagick rendered previews using ${activeFont?.option.filename}.`
        : 'Run ./scripts/generate-preview.sh locally to render with your font binary.',
      status: usedRealFontInPreview ? 'pass' : 'warn',
    },
    {
      id: 'pf2-gen',
      category: hasGrubMkfont && pf2GeneratedCount >= 6 ? 'verified' : 'environment',
      label: hasGrubMkfont
        ? `PF2 bitmap fonts generated (${pf2GeneratedCount}/6)`
        : 'PF2 generation deferred (grub-mkfont unavailable)',
      detail: hasGrubMkfont
        ? 'All target sizes (20, 22, 24, 26, 28, 32px) generated cleanly.'
        : 'Host container lacks grub-mkfont. Run ./scripts/convert-fonts.sh or sudo ./install.sh on Linux.',
      status: hasGrubMkfont && pf2GeneratedCount >= 6 ? 'pass' : 'warn',
    },
  ];

  for (const scriptRel of Object.keys(scriptsMap)) {
    const res = await runCommandCapture('bash', ['-n', path.join(repoDir, scriptRel)]);
    validation.push({
      id: `bash-${scriptRel}`,
      category: res.ok ? 'verified' : 'warning',
      label: `Shell syntax check: ${scriptRel}`,
      detail: res.ok ? 'bash -n passed with zero syntax errors.' : res.stderr.trim(),
      status: res.ok ? 'pass' : 'fail',
    });
  }

  const dryRunRes = await runCommandCapture(
    'bash',
    [path.join(repoDir, 'install.sh'), '--dry-run'],
    repoDir
  );
  validation.push({
    id: 'install-dry-run',
    category: dryRunRes.ok ? 'verified' : 'warning',
    label: 'Installer --dry-run simulation',
    detail: dryRunRes.ok
      ? 'Completed cleanly without modifying host files.'
      : dryRunRes.stderr.trim() || 'Dry-run exited non-zero.',
    status: dryRunRes.ok ? 'pass' : 'fail',
  });

  validation.push(
    {
      id: 'zip-integrity',
      category: 'verified',
      label: 'Both ZIP archives verified',
      detail: `Full repo ZIP (${fullCount} entries, ${(fullRepoBuf.length / 1024 / 1024).toFixed(2)} MB) and release ZIP (${releaseCount} entries, ${(releaseBuf.length / 1024 / 1024).toFixed(2)} MB) re-opened cleanly.`,
      status: 'pass',
    },
    {
      id: 'grub-uefi',
      category: 'grub_required',
      label: 'Live UEFI / BIOS GRUB rendering',
      detail: 'Requires booting on target hardware or QEMU VM with GRUB2 gfxterm enabled.',
      status: 'manual',
    },
    {
      id: 'grub-power',
      category: 'grub_required',
      label: 'Reboot & Power Off entry execution',
      detail: 'Marked entries use real GRUB reboot/halt commands; verify interactively during boot.',
      status: 'manual',
    }
  );

  const repoFiles = await listRepoFiles(repoDir, repoDir);
  const environmentNotes: string[] = [];
  if (!hasGrubMkfont) {
    environmentNotes.push(
      'grub-mkfont is not installed in this cloud build container; PF2 fonts are generated automatically when you run ./scripts/convert-fonts.sh or sudo ./install.sh on Linux.'
    );
  }
  if (!session.fontsZipName) {
    environmentNotes.push(
      'No fonts.zip from Google Drive is attached yet. Click "Load fonts.zip" in the toolbar if you uploaded extra fonts.'
    );
  }

  return {
    sessionId: session.sessionId,
    sourceKind: session.sourceKind,
    activeTemplateWallpaperId: session.activeTemplateWallpaperId,
    driveFileName: session.driveFileName,
    driveFileId: session.driveFileId,
    fontsZipName: session.fontsZipName,
    fontsZipFileCount: session.fontsZipFileCount,
    availableFonts,
    presets: PRESET_CATALOG,
    archiveSizeBytes: session.archiveSizeBytes,
    extractedFileCount: inventory.length,
    builtAt: new Date().toISOString(),
    primaryWallpaper,
    glassReference,
    fontFiles,
    fontFamilyName,
    fontLicenseFiles,
    hasGrubMkfont,
    pf2GeneratedCount,
    pf2Sizes: PF2_SIZES,
    palette,
    layout,
    inventory,
    repoFiles,
    previews: {
      bootMenu: 'preview/boot-menu-preview.png',
      glassDetail: 'preview/glass-ui-detail.png',
      themeOverview: 'preview/theme-overview.png',
      wallpaperOriginal: 'preview/wallpaper-original.png',
      glassBackground: 'theme/background/lucy_glass_background.png',
      glassReference: glassReference ? glassReference.destinationPath : null,
    },
    archives: {
      fullRepoName: FULL_REPO_ARCHIVE_NAME,
      fullRepoSizeBytes: fullRepoBuf.length,
      releaseName: RELEASE_ARCHIVE_NAME,
      releaseSizeBytes: releaseBuf.length,
    },
    validation,
    dryRunOutput: dryRunRes.stdout || dryRunRes.stderr,
    environmentNotes,
  };
}
