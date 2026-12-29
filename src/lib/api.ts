import type {
  BuildSessionSummary,
  DriveFileCandidate,
  GlassLayoutConfig,
} from '../types/theme.ts';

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

function buildAuthHeaders(auth: SessionAuth, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  if (auth.sessionKey) headers['X-Session-Key'] = auth.sessionKey;
  return headers;
}

// ── Google Drive Browser (optional — ANY ZIP, wallpaper image, or font) ──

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

// ── Session Creators (No login required!) ──

export async function startFromTemplate(
  templateId: string,
  auth: SessionAuth = {}
): Promise<BuildSessionSummary> {
  const res = await fetch('/api/builder/start-template', {
    method: 'POST',
    headers: buildAuthHeaders(auth, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ templateId }),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `Failed to start template (HTTP ${res.status}).`);
  return payload as BuildSessionSummary;
}

export async function uploadCustomImageStart(
  file: File,
  auth: SessionAuth = {}
): Promise<BuildSessionSummary> {
  const res = await fetch('/api/builder/upload-image', {
    method: 'POST',
    headers: buildAuthHeaders(auth, {
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
    }),
    body: file,
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `Image upload failed (HTTP ${res.status}).`);
  return payload as BuildSessionSummary;
}

export async function uploadCustomZipStart(
  file: File,
  auth: SessionAuth = {}
): Promise<BuildSessionSummary> {
  const res = await fetch('/api/builder/upload-zip', {
    method: 'POST',
    headers: buildAuthHeaders(auth, {
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
    }),
    body: file,
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `ZIP upload failed (HTTP ${res.status}).`);
  return payload as BuildSessionSummary;
}

export async function importDriveArchive(
  token: string,
  fileId: string,
  fileName: string,
  fonts?: { fileId: string; fileName: string } | null
): Promise<BuildSessionSummary> {
  const res = await fetch('/api/builder/import-drive', {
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
  });
  if (res.status === 401) throw new ApiAuthError();
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `Import failed (HTTP ${res.status}).`);
  return payload as BuildSessionSummary;
}

// ── Active Session Mutators ──

export async function setTemplateWallpaper(
  sessionId: string,
  templateId: string,
  auth: SessionAuth
): Promise<BuildSessionSummary> {
  const res = await fetch(`/api/builder/sessions/${encodeURIComponent(sessionId)}/set-template`, {
    method: 'POST',
    headers: buildAuthHeaders(auth, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ templateId }),
  });
  if (res.status === 401) throw new ApiAuthError();
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `Failed to switch wallpaper (HTTP ${res.status}).`);
  return payload as BuildSessionSummary;
}

export async function uploadSessionWallpaper(
  sessionId: string,
  file: File,
  auth: SessionAuth
): Promise<BuildSessionSummary> {
  const res = await fetch(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/upload-wallpaper`,
    {
      method: 'POST',
      headers: buildAuthHeaders(auth, {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
      }),
      body: file,
    }
  );
  if (res.status === 401) throw new ApiAuthError();
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `Wallpaper upload failed (HTTP ${res.status}).`);
  return payload as BuildSessionSummary;
}

export async function importDriveWallpaper(
  sessionId: string,
  fileId: string,
  fileName: string,
  auth: SessionAuth
): Promise<BuildSessionSummary> {
  const res = await fetch(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/import-drive-wallpaper`,
    {
      method: 'POST',
      headers: buildAuthHeaders(auth, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ fileId, fileName }),
    }
  );
  if (res.status === 401) throw new ApiAuthError();
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `Drive wallpaper import failed (HTTP ${res.status}).`);
  return payload as BuildSessionSummary;
}

export async function uploadSessionFont(
  sessionId: string,
  file: File,
  auth: SessionAuth
): Promise<BuildSessionSummary> {
  const res = await fetch(`/api/builder/sessions/${encodeURIComponent(sessionId)}/upload-font`, {
    method: 'POST',
    headers: buildAuthHeaders(auth, {
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
    }),
    body: file,
  });
  if (res.status === 401) throw new ApiAuthError();
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `Font upload failed (HTTP ${res.status}).`);
  return payload as BuildSessionSummary;
}

export async function attachFontsZipFromDrive(
  token: string,
  sessionId: string,
  fileId: string,
  fileName: string,
  sessionKey?: string | null
): Promise<BuildSessionSummary> {
  const res = await fetch(`/api/builder/sessions/${encodeURIComponent(sessionId)}/attach-fonts`, {
    method: 'POST',
    headers: buildAuthHeaders({ token, sessionKey }, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ fileId, fileName }),
  });
  if (res.status === 401) throw new ApiAuthError();
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `Font archive import failed (HTTP ${res.status}).`);
  return payload as BuildSessionSummary;
}

export async function rebuildLayout(
  auth: SessionAuth,
  sessionId: string,
  layout: Partial<GlassLayoutConfig>
): Promise<BuildSessionSummary> {
  const res = await fetch(`/api/builder/sessions/${encodeURIComponent(sessionId)}/rebuild`, {
    method: 'POST',
    headers: buildAuthHeaders(auth, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ layout }),
  });
  if (res.status === 401) throw new ApiAuthError();
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `Rebuild failed (HTTP ${res.status}).`);
  return payload as BuildSessionSummary;
}

export async function fetchSessionBlob(
  token: string | null | undefined,
  sessionId: string,
  relPath: string,
  sessionKey?: string | null
): Promise<Blob> {
  const res = await fetch(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/file?path=${encodeURIComponent(relPath)}`,
    { headers: buildAuthHeaders({ token, sessionKey }) }
  );
  if (res.status === 401) throw new ApiAuthError();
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
  const res = await fetch(
    `/api/builder/sessions/${encodeURIComponent(sessionId)}/download/${kind}`,
    { headers: buildAuthHeaders(auth) }
  );
  if (res.status === 401) throw new ApiAuthError();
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
