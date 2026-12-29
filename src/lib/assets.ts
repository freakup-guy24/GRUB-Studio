/**
 * Resolves a public/ asset path relative to the current Vite base URL so
 * images work cleanly both locally (`/`) and on GitHub Pages (`/GRUB-Studio/`).
 */
export function assetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${clean}`;
}
