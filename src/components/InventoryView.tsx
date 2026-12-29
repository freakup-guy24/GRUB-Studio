import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { AssetCategory, BuildSessionSummary } from '../types/theme.ts';
import { formatBytes } from '../lib/api.ts';
import { AuthImage } from './AuthImage.tsx';

interface InventoryViewProps {
  token: string | null;
  session: BuildSessionSummary;
  onAuthError: () => void;
}

const CATEGORY_LABELS: Record<AssetCategory, string> = {
  wallpaper: 'Wallpaper',
  glass_reference: 'Glass Reference',
  font_source: 'Font Source',
  font_license: 'Font Licence',
  grub_theme: 'GRUB Theme',
  icon: 'Icon',
  selection: 'Selection Graphic',
  script: 'Script',
  documentation: 'Documentation',
  image_other: 'Other Image',
  other: 'Other',
};

export function InventoryView({ token, session, onAuthError }: InventoryViewProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AssetCategory>('all');

  const categories = useMemo(() => {
    const counts = new Map<AssetCategory, number>();
    for (const item of session.inventory) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [session.inventory]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return session.inventory.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.originalPath.toLowerCase().includes(q) ||
        item.destinationPath.toLowerCase().includes(q) ||
        item.intendedUse.toLowerCase().includes(q)
      );
    });
  }, [session.inventory, query, categoryFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-[#F1EFF5]">
            Asset Inventory
          </h1>
          <p className="text-sm text-[#A49EB2]">
            {session.inventory.length} original files extracted from{' '}
            <span className="font-mono text-[#F1EFF5]">{session.driveFileName}</span> and preserved
            without modification.
          </p>
        </div>

        <label className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#767085] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by filename or path…"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#131119] border border-white/[0.1] rounded-lg text-[#F1EFF5] placeholder:text-[#767085] focus:outline-none focus:border-[#B898D4]"
          />
        </label>
      </div>

      {/* Interactive category filter controls */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#131119] border border-white/[0.08] rounded-lg w-fit max-w-full">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            categoryFilter === 'all'
              ? 'bg-[#252131] text-[#F1EFF5]'
              : 'text-[#A49EB2] hover:text-[#F1EFF5]'
          }`}
        >
          All ({session.inventory.length})
        </button>
        {categories.map(([cat, count]) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === cat
                ? 'bg-[#252131] text-[#F1EFF5]'
                : 'text-[#A49EB2] hover:text-[#F1EFF5]'
            }`}
          >
            {CATEGORY_LABELS[cat]} ({count})
          </button>
        ))}
      </div>

      <div className="border border-white/[0.08] bg-[#131119] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs text-[#767085]">
                <th className="py-3 px-4 font-medium w-14">Preview</th>
                <th className="py-3 px-4 font-medium">Original File</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Dimensions</th>
                <th className="py-3 px-4 font-medium text-right">Size</th>
                <th className="py-3 px-4 font-medium">Repository Destination</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {filtered.map((item) => {
                const isRaster = ['.png', '.jpg', '.jpeg', '.webp'].includes(item.extension);
                return (
                  <tr
                    key={item.id}
                    className="hover:bg-white/[0.02] transition-colors align-middle"
                  >
                    <td className="py-2.5 px-4">
                      {isRaster ? (
                        <div className="w-10 h-10 rounded-md overflow-hidden bg-[#0C0B10] border border-white/[0.08]">
                          <AuthImage
                            token={token}
                            sessionKey={session.sessionKey}
                            sessionId={session.sessionId}
                            relPath={item.destinationPath}
                            alt={item.filename}
                            className="w-full h-full object-cover"
                            onAuthError={onAuthError}
                          />
                        </div>
                      ) : (
                        <div className="w-10 h-10 rounded-md bg-[#0C0B10] border border-white/[0.06] flex items-center justify-center text-[10px] font-mono text-[#767085]">
                          {item.extension.replace('.', '').toUpperCase().slice(0, 4) || 'FILE'}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-mono text-xs text-[#F1EFF5]">{item.originalPath}</p>
                      <p className="text-xs text-[#767085] mt-0.5">{item.intendedUse}</p>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#A49EB2] whitespace-nowrap">
                      {CATEGORY_LABELS[item.category]}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono text-[#A49EB2] tabular-nums whitespace-nowrap">
                      {item.width && item.height ? `${item.width}×${item.height}` : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono text-[#A49EB2] tabular-nums text-right whitespace-nowrap">
                      {formatBytes(item.sizeBytes)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-[#A49EB2]">
                      {item.destinationPath}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-[#767085]">
                    No original assets match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
