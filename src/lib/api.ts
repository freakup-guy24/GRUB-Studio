import type {
  BuildSessionSummary,
  DriveFileCandidate,
  GlassLayoutConfig,
} from '../types/theme.ts';
import {
  clientAttachFontsZip,
  clientDownloadArchive,
  clientFetchBlob,
  clientRebuildLayout,
  clientSetTemplateWallpaper,
  clientStartFromImageFile,
  clientStartFromTemplate,
  clientStartFromZipBuffer,
  clientUploadFont,
  clientUploadWallpaper,
  hasClientSession,
} from './clientEngine.ts';

export class ApiAuthError extends Error {
  constructor(message = 'Session expired. Please sign in again.') {
    super(message);
    this.name = 'ApiAuthError';
  }
}

export interface SessionAuth {
  token?: string | null;
  sessionKey?: string | null;
}

let staticFallbackEnabled = false;

export function shouldUseStaticMode(): boolean {
  if (staticFallbackEnabled) return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  if (
    host.endsWith('.github.io') ||
    host.endsWith('.pages.dev') ||
    host.endsWith('.netlify.app')
  ) {
    return true;
  }
  return false;
}

function isStaticFallbackError(err: unknown, status?: number): boolean {
  if (status === 404 || status === 405 || status === 501) return true;
  if (err instanceof TypeError) return true;
  return false;
}

function buildAuthHeaders(auth: SessionAuth, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  if (auth.sessionKey) headers['X-Session-Key'] = auth.sessionKey;
  return headers;
}

async function fetchJsonWithFallback(
  url: string,
  init: RequestInit,
  fallbackError: string
): Promise<{ data?: BuildSessionSummary; fallback: boolean }> {
  if (shouldUseStaticMode()) return { fallback: true };
  try {
    const res = await fetch(url, init);
    if (res.status === 401) throw new ApiAuthError();
    if (isStaticFallbackError(null, res.status)) {
      staticFallbackEnabled = true;
      return { fallback: true };
    }
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      staticFallbackEnabled = true;
      return { fallback: true };
    }
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || `${fallbackError} (HTTP ${res.status}).`);
    return { data: payload as BuildSessionSummary, fallback: false };
  } catch (err) {
    if (err instanceof ApiAuthError) throw err;
    if (isStaticFallbackError(err)) {
      staticFallbackEnabled = true;
      return { fallback: true };
    }
    throw err;
  }
}

// ── Google Drive Browser (optional — works 100% client-side on GitHub Pages too!) ──

async function driveQuery(accessToken: string, q: string): Promise<DriveFileCandidate[]> {
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,size,mimeType,modifiedTime,parents,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '40',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) throw new ApiAuthError('Google Drive session expired. Please reconnect.');
  if (!res.ok) throw new Error(`Google Drive search failed (HTTP ${res.status}).`);
  const data = (await res.json()) as { files?: DriveFileCandidate[] };
  return data.files ?? [];
}

async function fetchDriveFileBuffer(accessToken: string, fileId: string): Promise<{ buffer: ArrayBuffer; mime: string }> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (res.status === 401) throw new ApiAuthError('Google Drive session expired. Please reconnect.');
  if (!res.ok) throw new Error(`Google Drive download failed (HTTP ${res.status}).`);
  const buffer = await res.arrayBuffer();
  return { buffer, mime: res.headers.get('content-type') || 'application/octet-stream' };
}

export async function listDriveZips(accessToken: string): Promise<DriveFileCandidate[]> {
  return driveQuery(
    accessToken,
    `trashed = false and (mimeType = 'application/zip' or mimeType = 'application/x-zip-compressed' or name contains '.zip')`
  );
}

export async function listDriveImages(accessToken: string): Promise<DriveFileCandidate[]> {
  return driveQuery(
    accessToken,
    `trashed = false and (mimeType contains 'image/' or name contains '.png' or name contains '.jpg' or name contains '.jpeg' or name contains '.webp')`
  );
}

export async function findAssetsZipInDrive(accessToken: string): Promise<DriveFileCandidate[]> {
  return driveQuery(accessToken, `name = 'assets.zip' and trashed = false`);
}

export async function findFontsZipInDrive(accessToken: string): Promise<DriveFileCandidate[]> {
  return driveQuery(accessToken, `name = 'fonts.zip' and trashed = false`);
}

// ── Session Creators (No login or backend required!) ──

export async function startFromTemplate(
  templateId: string,
  auth: SessionAuth = {}
): Promise<BuildSessionSummary> {
  const result = await fetchJsonWithFallback(
    '/api/builder/start-template',
    {
      method: 'POST',
      headers: buildAuthHeaders(auth, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ templateId }),
    },
    'Failed to start template'
  );
  if (!result.fallback && result.data) return result.data;
  return clientStartFromTemplate(templateId);
}

export async function uploadCustomImageStart(
  file: File,
  auth: SessionAuth = {}
): Promise<BuildSessionSummary> {
  const result = await fetchJsonWithFallback(
    '/api/builder/upload-image',
    {
      method: 'POST',
      headers: buildAuthHeaders(auth, {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
      }),
      body: file,
    },
    'Image upload failed'
  );
  if (!result.fallback && result.data) return result.data;
  return clientStartFromImageFile(file);
}

export async function uploadCustomZipStart(
  file: File,
  auth: SessionAuth = {}
): Promise<BuildSessionSummary> {
  const result = await fetchJsonWithFallback(
    '/api/builder/upload-zip',
    {
      method: 'POST',
      headers: buildAuthHeaders(auth, {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
      }),
      body: file,
    },
    'ZIP upload failed'
  );
  if (!result.fallback && result.data) return result.data;
  const buffer = await file.arrayBuffer();
  return clientStartFromZipBuffer(file.name, buffer, 'upload-zip');
}

export async function importDriveArchive(
  token: string,
  fileId: string,
  fileName: string,
  fonts?: { fileId: string; fileName: string } | null
): Promise<BuildSessionSummary> {
  const result = await fetchJsonWithFallback(
    '/api/builder/import-drive',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        fileId,
        fileName,
        fontsFileId: fonts?.fileId,
        fontsFileName: fonts?.fileName,
      }),
    },
    'Import failed'
  );
  if (!result.fallback && result.data) return result.data;
  const main = await fetchDriveFileBuffer(token, fileId);
  const fontsData = fonts ? await fetchDriveFileBuffer(token, fonts.fileId) : null;
  return clientStartFromZipBuffer(
    fileName,
    main.buffer,
    'google-drive',
    fonts && fontsData ? { name: fonts.fileName, buffer: fontsData.buffer } : null
  );
}

// ── Active Session Mutators ──

export async function setTemplateWallpaper(
  sessionId: string,
  templateId: string,
  auth: SessionAuth
): Promise<BuildSessionSummary> {
  if (hasClientSession(sessionId) || shouldUseStaticMode()) {
    return clientSetTemplateWallpaper(sessionId, templateId);
  }
  const result = await fetchJsonWithFallback(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/set-template`,
    {
      method: 'POST',
      headers: buildAuthHeaders(auth, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ templateId }),
    },
    'Failed to switch wallpaper'
  );
  if (!result.fallback && result.data) return result.data;
  return clientSetTemplateWallpaper(sessionId, templateId);
}

export async function uploadSessionWallpaper(
  sessionId: string,
  file: File,
  auth: SessionAuth
): Promise<BuildSessionSummary> {
  if (hasClientSession(sessionId) || shouldUseStaticMode()) {
    return clientUploadWallpaper(sessionId, file.name, await file.arrayBuffer(), file.type);
  }
  const result = await fetchJsonWithFallback(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/upload-wallpaper`,
    {
      method: 'POST',
      headers: buildAuthHeaders(auth, {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
      }),
      body: file,
    },
    'Wallpaper upload failed'
  );
  if (!result.fallback && result.data) return result.data;
  return clientUploadWallpaper(sessionId, file.name, await file.arrayBuffer(), file.type);
}

export async function importDriveWallpaper(
  sessionId: string,
  fileId: string,
  fileName: string,
  auth: SessionAuth
): Promise<BuildSessionSummary> {
  if (hasClientSession(sessionId) || shouldUseStaticMode()) {
    if (!auth.token) throw new ApiAuthError('Please connect Google Drive first.');
    const data = await fetchDriveFileBuffer(auth.token, fileId);
    return clientUploadWallpaper(sessionId, fileName, data.buffer, data.mime);
  }
  const result = await fetchJsonWithFallback(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/import-drive-wallpaper`,
    {
      method: 'POST',
      headers: buildAuthHeaders(auth, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ fileId, fileName }),
    },
    'Drive wallpaper import failed'
  );
  if (!result.fallback && result.data) return result.data;
  if (!auth.token) throw new ApiAuthError('Please connect Google Drive first.');
  const data = await fetchDriveFileBuffer(auth.token, fileId);
  return clientUploadWallpaper(sessionId, fileName, data.buffer, data.mime);
}

export async function uploadSessionFont(
  sessionId: string,
  file: File,
  auth: SessionAuth
): Promise<BuildSessionSummary> {
  if (hasClientSession(sessionId) || shouldUseStaticMode()) {
    return clientUploadFont(sessionId, file.name, await file.arrayBuffer());
  }
  const result = await fetchJsonWithFallback(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/upload-font`,
    {
      method: 'POST',
      headers: buildAuthHeaders(auth, {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
      }),
      body: file,
    },
    'Font upload failed'
  );
  if (!result.fallback && result.data) return result.data;
  return clientUploadFont(sessionId, file.name, await file.arrayBuffer());
}

export async function attachFontsZipFromDrive(
  token: string,
  sessionId: string,
  fileId: string,
  fileName: string,
  sessionKey?: string | null
): Promise<BuildSessionSummary> {
  if (hasClientSession(sessionId) || shouldUseStaticMode()) {
    const data = await fetchDriveFileBuffer(token, fileId);
    return clientAttachFontsZip(sessionId, fileName, data.buffer);
  }
  const result = await fetchJsonWithFallback(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/attach-fonts`,
    {
      method: 'POST',
      headers: buildAuthHeaders({ token, sessionKey }, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ fileId, fileName }),
    },
    'Font archive import failed'
  );
  if (!result.fallback && result.data) return result.data;
  const data = await fetchDriveFileBuffer(token, fileId);
  return clientAttachFontsZip(sessionId, fileName, data.buffer);
}

export async function rebuildLayout(
  auth: SessionAuth,
  sessionId: string,
  layout: Partial<GlassLayoutConfig>
): Promise<BuildSessionSummary> {
  if (hasClientSession(sessionId) || shouldUseStaticMode()) {
    return clientRebuildLayout(sessionId, layout);
  }
  const result = await fetchJsonWithFallback(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/rebuild`,
    {
      method: 'POST',
      headers: buildAuthHeaders(auth, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ layout }),
    },
    'Rebuild failed'
  );
  if (!result.fallback && result.data) return result.data;
  return clientRebuildLayout(sessionId, layout);
}

export async function fetchSessionBlob(
  token: string | null | undefined,
  sessionId: string,
  relPath: string,
  sessionKey?: string | null
): Promise<Blob> {
  if (hasClientSession(sessionId) || shouldUseStaticMode()) {
    return clientFetchBlob(sessionId, relPath);
  }
  const res = await fetch(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/file?path=${encodeURIComponent(relPath)}`,
    { headers: buildAuthHeaders({ token, sessionKey }) }
  );
  if (res.status === 401) throw new ApiAuthError();
  if (isStaticFallbackError(null, res.status)) {
    staticFallbackEnabled = true;
    return clientFetchBlob(sessionId, relPath);
  }
  if (!res.ok) throw new Error(`Unable to fetch ${relPath} (HTTP ${res.status}).`);
  return res.blob();
}

export async function fetchSessionText(
  token: string | null | undefined,
  sessionId: string,
  relPath: string,
  sessionKey?: string | null
): Promise<string> {
  const blob = await fetchSessionBlob(token, sessionId, relPath, sessionKey);
  return blob.text();
}

export async function downloadArchiveZip(
  auth: SessionAuth,
  sessionId: string,
  kind: 'release' | 'full',
  filename: string
): Promise<void> {
  if (hasClientSession(sessionId) || shouldUseStaticMode()) {
    return clientDownloadArchive(sessionId, kind, filename);
  }
  const res = await fetch(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/download/${kind}`,
    { headers: buildAuthHeaders(auth) }
  );
  if (res.status === 401) throw new ApiAuthError();
  if (isStaticFallbackError(null, res.status)) {
    staticFallbackEnabled = true;
    return clientDownloadArchive(sessionId, kind, filename);
  }
  if (!res.ok) throw new Error(`Archive download failed (HTTP ${res.status}).`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
