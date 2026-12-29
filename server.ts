import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import {
  attachFontsArchiveToSession,
  attachUploadedFontToSession,
  buildSessionFromArchive,
  buildSessionFromTemplate,
  buildSessionFromWallpaper,
  createGuestKey,
  getSessionForOwner,
  rebuildSessionLayout,
  replaceSessionWallpaper,
  resolveSafeSubpath,
} from './server/builder.ts';
import { findTemplateWallpaperById } from './src/data/wallpapers.ts';

interface AuthRequest extends Request {
  userSub?: string | null;
  accessToken?: string | null;
  guestSessionKey?: string | null;
}

const verifiedTokenCache = new Map<string, { sub: string; expiresAt: number }>();

async function resolveOptionalAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  req.userSub = null;
  req.accessToken = null;
  const rawKey = req.headers['x-session-key'];
  req.guestSessionKey = typeof rawKey === 'string' && rawKey.trim() ? rawKey.trim() : null;

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next();
    return;
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const cached = verifiedTokenCache.get(tokenHash);
    if (cached && cached.expiresAt > Date.now()) {
      req.userSub = cached.sub;
      req.accessToken = token;
      next();
      return;
    }

    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!userInfoRes.ok) {
      verifiedTokenCache.delete(tokenHash);
      // If a guest session key is supplied, allow fallback cleanly; otherwise report 401
      if (req.guestSessionKey) {
        next();
        return;
      }
      res.status(401).json({ error: 'Google session expired or invalid. Please sign in again.' });
      return;
    }
    const info = (await userInfoRes.json()) as { sub?: string };
    if (info.sub) {
      verifiedTokenCache.set(tokenHash, {
        sub: info.sub,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      req.userSub = info.sub;
      req.accessToken = token;
    }
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    next();
  }
}

async function requireGoogleBearerToken(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  await resolveOptionalAuth(req, res, () => {
    if (!req.userSub || !req.accessToken) {
      res.status(401).json({ error: 'Connect your Google Drive account to use this action.' });
      return;
    }
    next();
  });
}

function validateDriveFileId(id: string): boolean {
  return /^[A-Za-z0-9_-]{8,128}$/.test(id);
}

function safeUploadFilename(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  let decoded = raw.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Use raw string
  }
  const clean = path.basename(decoded).replace(/[^\w.-]+/g, '_');
  return clean || fallback;
}

async function fetchDriveMediaBuffer(
  fileId: string,
  safeName: string,
  accessToken: string
): Promise<Buffer> {
  const driveUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
    fileId
  )}?alt=media&supportsAllDrives=true`;
  const driveRes = await fetch(driveUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!driveRes.ok) {
    const err = new Error(
      `Google Drive returned HTTP ${driveRes.status} while downloading ${safeName}.`
    ) as Error & { status?: number };
    err.status = driveRes.status === 401 ? 401 : driveRes.status === 404 ? 404 : 502;
    throw err;
  }
  return Buffer.from(await driveRes.arrayBuffer());
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // 1. Start immediately from one of the 6 curated template wallpapers (no sign-in required!)
  app.post(
    '/api/builder/start-template',
    resolveOptionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const templateId =
          typeof req.body?.templateId === 'string' ? req.body.templateId.trim() : 'obsidian-silk';
        const guest = req.userSub ? null : createGuestKey();
        const summary = await buildSessionFromTemplate({
          ownerSub: req.userSub ?? null,
          guestKeyHash: guest?.hash ?? null,
          guestSessionKey: guest?.key,
          templateId,
        });
        res.json(summary);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to start from template wallpaper.';
        res.status(400).json({ error: message });
      }
    }
  );

  // 2. Start immediately from any uploaded custom background image
  app.post(
    '/api/builder/upload-image',
    express.raw({ type: '*/*', limit: '45mb' }),
    resolveOptionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        if (buf.length < 32) {
          res.status(400).json({ error: 'No image data received.' });
          return;
        }
        const filename = safeUploadFilename(req.headers['x-file-name'], 'custom_background.png');
        const guest = req.userSub ? null : createGuestKey();
        const summary = await buildSessionFromWallpaper({
          ownerSub: req.userSub ?? null,
          guestKeyHash: guest?.hash ?? null,
          guestSessionKey: guest?.key,
          sourceKind: 'upload-image',
          filename,
          imageBuffer: buf,
        });
        res.json(summary);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load custom background image.';
        res.status(400).json({ error: message });
      }
    }
  );

  // 3. Start immediately from ANY uploaded ZIP archive (no assets.zip filename restriction!)
  app.post(
    '/api/builder/upload-zip',
    express.raw({ type: '*/*', limit: '205mb' }),
    resolveOptionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
          res.status(400).json({ error: 'Uploaded file is not a valid ZIP archive.' });
          return;
        }
        const filename = safeUploadFilename(req.headers['x-file-name'], 'theme_assets.zip');
        const guest = req.userSub ? null : createGuestKey();
        const summary = await buildSessionFromArchive({
          ownerSub: req.userSub ?? null,
          guestKeyHash: guest?.hash ?? null,
          guestSessionKey: guest?.key,
          sourceKind: 'upload-zip',
          driveFileId: 'local-zip',
          driveFileName: filename,
          archiveBuffer: buf,
        });
        res.json(summary);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to import uploaded ZIP archive.';
        res.status(400).json({ error: message });
      }
    }
  );

  // 4. Optional Google Drive ZIP import (works with ANY ZIP on user's Drive)
  app.post(
    '/api/builder/import-drive',
    requireGoogleBearerToken,
    async (req: AuthRequest, res: Response) => {
      try {
        const { fileId, fileName, fontsFileId, fontsFileName } = req.body as {
          fileId?: string;
          fileName?: string;
          fontsFileId?: string;
          fontsFileName?: string;
        };
        if (!fileId || !validateDriveFileId(fileId)) {
          res.status(400).json({ error: 'Invalid Google Drive file ID.' });
          return;
        }

        const safeName = safeUploadFilename(fileName, 'theme_assets.zip');
        const archiveBuffer = await fetchDriveMediaBuffer(fileId, safeName, req.accessToken!);
        if (archiveBuffer.length < 4 || archiveBuffer[0] !== 0x50 || archiveBuffer[1] !== 0x4b) {
          res.status(400).json({ error: `${safeName} is not a valid ZIP archive.` });
          return;
        }

        let fontsArchiveBuffer: Buffer | null = null;
        let safeFontsName: string | null = null;
        if (fontsFileId && validateDriveFileId(fontsFileId)) {
          safeFontsName = safeUploadFilename(fontsFileName, 'fonts.zip');
          try {
            const fBuf = await fetchDriveMediaBuffer(fontsFileId, safeFontsName, req.accessToken!);
            if (fBuf.length >= 4 && fBuf[0] === 0x50 && fBuf[1] === 0x4b) {
              fontsArchiveBuffer = fBuf;
            } else {
              safeFontsName = null;
            }
          } catch {
            safeFontsName = null;
          }
        }

        const summary = await buildSessionFromArchive({
          ownerSub: req.userSub!,
          sourceKind: 'google-drive',
          driveFileId: fileId,
          driveFileName: safeName,
          archiveBuffer,
          fontsZipName: safeFontsName,
          fontsArchiveBuffer,
        });

        res.json(summary);
      } catch (err: unknown) {
        const status = (err as { status?: number })?.status ?? 500;
        const message = err instanceof Error ? err.message : 'Failed to import archive from Google Drive.';
        res.status(status).json({ error: message });
      }
    }
  );

  // 5. Switch active session wallpaper to a built-in template wallpaper
  app.post(
    '/api/builder/sessions/:sessionId/set-template',
    resolveOptionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const session = getSessionForOwner(
          req.params.sessionId,
          req.userSub ?? null,
          req.guestSessionKey
        );
        if (!session) {
          res.status(404).json({ error: 'Build session not found or unauthorized.' });
          return;
        }
        const templateId = typeof req.body?.templateId === 'string' ? req.body.templateId : '';
        const tpl = findTemplateWallpaperById(templateId);
        if (!tpl) {
          res.status(400).json({ error: 'Unknown template wallpaper.' });
          return;
        }
        const absPath = path.resolve(process.cwd(), 'public', 'assets', 'wallpapers', tpl.fileName);
        const imageBuffer = await fs.readFile(absPath);
        const summary = await replaceSessionWallpaper(session, {
          filename: tpl.fileName,
          imageBuffer,
          sourceKind: 'template',
          templateId: tpl.id,
          suggestedAccent: tpl.suggestedAccent,
          suggestedTint: tpl.suggestedTint,
        });
        res.json(summary);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to apply template wallpaper.';
        res.status(500).json({ error: message });
      }
    }
  );

  // 6. Swap active session wallpaper with a custom uploaded image
  app.post(
    '/api/builder/sessions/:sessionId/upload-wallpaper',
    express.raw({ type: '*/*', limit: '45mb' }),
    resolveOptionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const session = getSessionForOwner(
          req.params.sessionId,
          req.userSub ?? null,
          req.guestSessionKey
        );
        if (!session) {
          res.status(404).json({ error: 'Build session not found or unauthorized.' });
          return;
        }
        const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        if (buf.length < 32) {
          res.status(400).json({ error: 'No image data received.' });
          return;
        }
        const filename = safeUploadFilename(req.headers['x-file-name'], 'custom_wallpaper.png');
        const summary = await replaceSessionWallpaper(session, {
          filename,
          imageBuffer: buf,
          sourceKind: 'upload-image',
        });
        res.json(summary);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update wallpaper.';
        res.status(400).json({ error: message });
      }
    }
  );

  // 7. Import a custom wallpaper image directly from Google Drive
  app.post(
    '/api/builder/sessions/:sessionId/import-drive-wallpaper',
    requireGoogleBearerToken,
    async (req: AuthRequest, res: Response) => {
      try {
        const session = getSessionForOwner(
          req.params.sessionId,
          req.userSub ?? null,
          req.guestSessionKey
        );
        if (!session) {
          res.status(404).json({ error: 'Build session not found or unauthorized.' });
          return;
        }
        const { fileId, fileName } = req.body as { fileId?: string; fileName?: string };
        if (!fileId || !validateDriveFileId(fileId)) {
          res.status(400).json({ error: 'Invalid Google Drive file ID.' });
          return;
        }
        const safeName = safeUploadFilename(fileName, 'drive_wallpaper.png');
        const buf = await fetchDriveMediaBuffer(fileId, safeName, req.accessToken!);
        const summary = await replaceSessionWallpaper(session, {
          filename: safeName,
          imageBuffer: buf,
          sourceKind: 'google-drive',
        });
        res.json(summary);
      } catch (err: unknown) {
        const status = (err as { status?: number })?.status ?? 500;
        const message = err instanceof Error ? err.message : 'Failed to import wallpaper from Drive.';
        res.status(status).json({ error: message });
      }
    }
  );

  // 8. Upload ANY font file (.ttf, .otf, .pf2, .woff, .woff2) or fonts .zip directly
  app.post(
    '/api/builder/sessions/:sessionId/upload-font',
    express.raw({ type: '*/*', limit: '60mb' }),
    resolveOptionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const session = getSessionForOwner(
          req.params.sessionId,
          req.userSub ?? null,
          req.guestSessionKey
        );
        if (!session) {
          res.status(404).json({ error: 'Build session not found or unauthorized.' });
          return;
        }
        const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        if (buf.length < 16) {
          res.status(400).json({ error: 'No font data received.' });
          return;
        }
        const filename = safeUploadFilename(req.headers['x-file-name'], 'custom_font.ttf');
        if (filename.toLowerCase().endsWith('.zip')) {
          const summary = await attachFontsArchiveToSession(session, filename, buf);
          res.json(summary);
          return;
        }
        const summary = await attachUploadedFontToSession(session, { filename, fontBuffer: buf });
        res.json(summary);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to upload font.';
        res.status(400).json({ error: message });
      }
    }
  );

  // 9. Attach or refresh fonts.zip from Google Drive inside an existing session
  app.post(
    '/api/builder/sessions/:sessionId/attach-fonts',
    requireGoogleBearerToken,
    async (req: AuthRequest, res: Response) => {
      try {
        const session = getSessionForOwner(
          req.params.sessionId,
          req.userSub ?? null,
          req.guestSessionKey
        );
        if (!session) {
          res.status(404).json({ error: 'Build session not found or unauthorized.' });
          return;
        }
        const { fileId, fileName } = req.body as { fileId?: string; fileName?: string };
        if (!fileId || !validateDriveFileId(fileId)) {
          res.status(400).json({ error: 'Invalid font archive Google Drive file ID.' });
          return;
        }
        const safeName = safeUploadFilename(fileName, 'fonts.zip');
        const fontsBuffer = await fetchDriveMediaBuffer(fileId, safeName, req.accessToken!);
        const summary = await attachFontsArchiveToSession(session, safeName, fontsBuffer);
        res.json(summary);
      } catch (err: unknown) {
        const status = (err as { status?: number })?.status ?? 500;
        const message = err instanceof Error ? err.message : 'Failed to import font archive.';
        res.status(status).json({ error: message });
      }
    }
  );

  // 10. Rebuild glass background, previews, theme.txt, docs, and ZIP archives
  app.post(
    '/api/builder/sessions/:sessionId/rebuild',
    resolveOptionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const session = getSessionForOwner(
          req.params.sessionId,
          req.userSub ?? null,
          req.guestSessionKey
        );
        if (!session) {
          res.status(404).json({ error: 'Build session not found or unauthorized.' });
          return;
        }
        const summary = await rebuildSessionLayout(session, req.body?.layout ?? {});
        res.json(summary);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to rebuild theme assets.';
        res.status(500).json({ error: message });
      }
    }
  );

  // 11. Fetch repository file safely confined to repoDir
  app.get(
    '/api/builder/sessions/:sessionId/file',
    resolveOptionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const session = getSessionForOwner(
          req.params.sessionId,
          req.userSub ?? null,
          req.guestSessionKey
        );
        if (!session) {
          res.status(404).json({ error: 'Build session not found or unauthorized.' });
          return;
        }
        const relPath = typeof req.query.path === 'string' ? req.query.path : '';
        const targetPath = resolveSafeSubpath(session.repoDir, relPath);
        if (!targetPath) {
          res.status(400).json({ error: 'Invalid file path.' });
          return;
        }
        const stat = await fs.stat(targetPath).catch(() => null);
        if (!stat || !stat.isFile()) {
          res.status(404).json({ error: 'File not found.' });
          return;
        }

        const ext = path.extname(targetPath).toLowerCase();
        const mimeMap: Record<string, string> = {
          '.png': 'image/png',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.webp': 'image/webp',
          '.svg': 'image/svg+xml',
          '.md': 'text/plain; charset=utf-8',
          '.txt': 'text/plain; charset=utf-8',
          '.sh': 'text/plain; charset=utf-8',
          '.cfg': 'text/plain; charset=utf-8',
          '.json': 'application/json; charset=utf-8',
          '.ttf': 'font/ttf',
          '.otf': 'font/otf',
        };
        res.setHeader('Content-Type', mimeMap[ext] ?? 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        const data = await fs.readFile(targetPath);
        res.send(data);
      } catch (err) {
        console.error('file fetch error:', err);
        res.status(500).json({ error: 'Unable to read repository file.' });
      }
    }
  );

  // 12. Download generated Full Repository ZIP or Release-Ready ZIP
  app.get(
    '/api/builder/sessions/:sessionId/download/:kind',
    resolveOptionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const session = getSessionForOwner(
          req.params.sessionId,
          req.userSub ?? null,
          req.guestSessionKey
        );
        if (!session) {
          res.status(404).json({ error: 'Build session not found or unauthorized.' });
          return;
        }
        const kind = req.params.kind;
        const filename =
          kind === 'release'
            ? session.summary.archives.releaseName
            : kind === 'full'
            ? session.summary.archives.fullRepoName
            : null;
        if (!filename) {
          res.status(400).json({ error: 'Invalid archive kind.' });
          return;
        }
        const zipPath = resolveSafeSubpath(session.archiveDir, filename);
        if (!zipPath) {
          res.status(400).json({ error: 'Invalid archive path.' });
          return;
        }
        const downloadName =
          kind === 'release'
            ? `${session.summary.layout.themeSlug || 'grub-studio-theme'}-v1.0.0.zip`
            : `${session.summary.layout.themeSlug || 'grub-studio-theme'}-full-repo.zip`;
        const data = await fs.readFile(zipPath);
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
        res.setHeader('Cache-Control', 'no-store');
        res.send(data);
      } catch (err) {
        console.error('download error:', err);
        res.status(500).json({ error: 'Unable to read generated archive.' });
      }
    }
  );

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`GRUB Studio running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
