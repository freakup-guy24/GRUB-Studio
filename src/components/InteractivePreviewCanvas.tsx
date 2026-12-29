import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyEnd,
  Grid3x3,
  Move,
  Type,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { BuildSessionSummary, GlassLayoutConfig } from '../types/theme.ts';
import { AuthImage } from './AuthImage.tsx';

const CANVAS_W = 1920;
const CANVAS_H = 1080;
const SNAP_THRESHOLD = 16;

type DragMode =
  | 'move'
  | 'n'
  | 's'
  | 'e'
  | 'w'
  | 'nw'
  | 'ne'
  | 'sw'
  | 'se'
  | 'radius'
  | null;

interface DragState {
  mode: DragMode;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  startW: number;
  startH: number;
  startR: number;
}

interface SnapGuides {
  vCenter: boolean;
  hCenter: boolean;
  leftMargin: boolean;
  rightMargin: boolean;
  topMargin: boolean;
  bottomMargin: boolean;
}

interface InteractivePreviewCanvasProps {
  token: string | null;
  session: BuildSessionSummary;
  draft: GlassLayoutConfig;
  onDraftChange: (patch: Partial<GlassLayoutConfig>) => void;
  onCommit: (patch: Partial<GlassLayoutConfig>) => void;
  isRebuilding: boolean;
  onAuthError: () => void;
}

const EMPTY_GUIDES: SnapGuides = {
  vCenter: false,
  hCenter: false,
  leftMargin: false,
  rightMargin: false,
  topMargin: false,
  bottomMargin: false,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function InteractivePreviewCanvas({
  token,
  session,
  draft,
  onDraftChange,
  onCommit,
  isRebuilding,
  onAuthError,
}: InteractivePreviewCanvasProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [editEnabled, setEditEnabled] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [guides, setGuides] = useState<SnapGuides>(EMPTY_GUIDES);
  const [editingText, setEditingText] = useState<'header' | 'footer' | null>(null);
  const liveDraftRef = useRef(draft);

  useEffect(() => {
    liveDraftRef.current = draft;
  }, [draft]);

  const toCanvasDelta = useCallback((dxClient: number, dyClient: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { dx: 0, dy: 0 };
    return {
      dx: (dxClient / rect.width) * CANVAS_W,
      dy: (dyClient / rect.height) * CANVAS_H,
    };
  }, []);

  const beginDrag = (e: React.PointerEvent, mode: DragMode) => {
    if (!editEnabled || !mode) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setEditingText(null);
    setDrag({
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: draft.panelX,
      startY: draft.panelY,
      startW: draft.panelWidth,
      startH: draft.panelHeight,
      startR: draft.panelRadius,
    });
  };

  useEffect(() => {
    if (!drag) return;

    const handleMove = (e: PointerEvent) => {
      const { dx, dy } = toCanvasDelta(
        e.clientX - drag.startClientX,
        e.clientY - drag.startClientY
      );
      const nextGuides: SnapGuides = { ...EMPTY_GUIDES };
      let x = drag.startX;
      let y = drag.startY;
      let w = drag.startW;
      let h = drag.startH;
      let r = drag.startR;

      if (drag.mode === 'move') {
        x = Math.round(clamp(drag.startX + dx, 12, CANVAS_W - w - 12));
        y = Math.round(clamp(drag.startY + dy, 12, CANVAS_H - h - 12));

        if (snapEnabled) {
          const centerX = Math.round((CANVAS_W - w) / 2);
          const centerY = Math.round((CANVAS_H - h) / 2);
          if (Math.abs(x - centerX) <= SNAP_THRESHOLD) {
            x = centerX;
            nextGuides.vCenter = true;
          } else if (Math.abs(x - 92) <= SNAP_THRESHOLD) {
            x = 92;
            nextGuides.leftMargin = true;
          } else if (Math.abs(x + w - (CANVAS_W - 92)) <= SNAP_THRESHOLD) {
            x = CANVAS_W - 92 - w;
            nextGuides.rightMargin = true;
          }

          if (Math.abs(y - centerY) <= SNAP_THRESHOLD) {
            y = centerY;
            nextGuides.hCenter = true;
          } else if (Math.abs(y - 82) <= SNAP_THRESHOLD) {
            y = 82;
            nextGuides.topMargin = true;
          } else if (Math.abs(y + h - (CANVAS_H - 82)) <= SNAP_THRESHOLD) {
            y = CANVAS_H - 82 - h;
            nextGuides.bottomMargin = true;
          }
        }
        setGuides(nextGuides);
        onDraftChange({ panelX: x, panelY: y });
        return;
      }

      if (drag.mode === 'radius') {
        const delta = Math.max(dx, dy) * 0.65;
        r = Math.round(clamp(drag.startR + delta, 0, Math.min(64, Math.floor(Math.min(w, h) / 2))));
        onDraftChange({ panelRadius: r });
        return;
      }

      // Edge & corner resize
      if (drag.mode?.includes('e')) {
        w = Math.round(clamp(drag.startW + dx, 320, CANVAS_W - drag.startX - 12));
      }
      if (drag.mode?.includes('s')) {
        h = Math.round(clamp(drag.startH + dy, 96, CANVAS_H - drag.startY - 12));
      }
      if (drag.mode?.includes('w')) {
        const newX = Math.round(clamp(drag.startX + dx, 12, drag.startX + drag.startW - 320));
        w = drag.startW + (drag.startX - newX);
        x = newX;
      }
      if (drag.mode?.includes('n')) {
        const newY = Math.round(clamp(drag.startY + dy, 12, drag.startY + drag.startH - 96));
        h = drag.startH + (drag.startY - newY);
        y = newY;
      }
      onDraftChange({ panelX: x, panelY: y, panelWidth: w, panelHeight: h });
    };

    const handleUp = () => {
      setDrag(null);
      setGuides(EMPTY_GUIDES);
      const cur = liveDraftRef.current;
      onCommit({
        panelX: cur.panelX,
        panelY: cur.panelY,
        panelWidth: cur.panelWidth,
        panelHeight: cur.panelHeight,
        panelRadius: cur.panelRadius,
      });
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [drag, snapEnabled, toCanvasDelta, onDraftChange, onCommit]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!editEnabled || editingText) return;
    const step = e.shiftKey ? 24 : 4;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;
    e.preventDefault();
    const nx = clamp(draft.panelX + dx, 12, CANVAS_W - draft.panelWidth - 12);
    const ny = clamp(draft.panelY + dy, 12, CANVAS_H - draft.panelHeight - 12);
    onDraftChange({ panelX: nx, panelY: ny });
    onCommit({ panelX: nx, panelY: ny });
  };

  const alignAndCommit = (patch: Partial<GlassLayoutConfig>) => {
    onDraftChange(patch);
    onCommit(patch);
  };

  const leftPct = (draft.panelX / CANVAS_W) * 100;
  const topPct = (draft.panelY / CANVAS_H) * 100;
  const widthPct = (draft.panelWidth / CANVAS_W) * 100;
  const heightPct = (draft.panelHeight / CANVAS_H) * 100;
  const radiusPctX = (draft.panelRadius / CANVAS_W) * 100;

  const isDirtyGeom =
    draft.panelX !== session.layout.panelX ||
    draft.panelY !== session.layout.panelY ||
    draft.panelWidth !== session.layout.panelWidth ||
    draft.panelHeight !== session.layout.panelHeight ||
    draft.panelRadius !== session.layout.panelRadius;

  const accentHex = draft.accentHexOverride ?? session.palette.accentPrimary.hex;

  return (
    <div className="border border-white/[0.08] bg-[#131119] rounded-xl overflow-hidden">
      {/* Interactive Toolbar */}
      <div className="px-4 py-2.5 border-b border-white/[0.07] bg-[#0F0D14] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditEnabled((v) => !v);
              setEditingText(null);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
              editEnabled
                ? 'border-[#B06BFF] bg-[#241B30] text-[#F1EFF5]'
                : 'border-white/[0.1] text-[#A49EB2] hover:text-[#F1EFF5]'
            }`}
            title="Toggle direct grab, drag, resize & inline text editing"
          >
            <Move className="w-3 h-3" />
            {editEnabled ? 'Interactive Edit: ON' : 'Interactive Edit: OFF'}
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md border transition-colors cursor-pointer ${
              snapEnabled
                ? 'border-white/[0.22] bg-white/[0.06] text-[#F1EFF5]'
                : 'border-white/[0.08] text-[#767085] hover:text-[#F1EFF5]'
            }`}
            title="Snap panel to center and margin guides"
          >
            <Grid3x3 className="w-3 h-3" />
            Snap
          </button>

          <div className="h-4 w-px bg-white/[0.1] mx-1 hidden sm:block" />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => alignAndCommit({ panelX: 92 })}
              className="p-1.5 rounded-md border border-white/[0.08] text-[#A49EB2] hover:text-[#F1EFF5] hover:bg-white/[0.06] cursor-pointer"
              title="Align Left (92px)"
            >
              <AlignHorizontalJustifyStart className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() =>
                alignAndCommit({ panelX: Math.round((CANVAS_W - draft.panelWidth) / 2) })
              }
              className="p-1.5 rounded-md border border-white/[0.08] text-[#A49EB2] hover:text-[#F1EFF5] hover:bg-white/[0.06] cursor-pointer"
              title="Center Horizontally"
            >
              <AlignCenterHorizontal className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => alignAndCommit({ panelX: CANVAS_W - draft.panelWidth - 92 })}
              className="p-1.5 rounded-md border border-white/[0.08] text-[#A49EB2] hover:text-[#F1EFF5] hover:bg-white/[0.06] cursor-pointer"
              title="Align Right (92px margin)"
            >
              <AlignHorizontalJustifyEnd className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() =>
                alignAndCommit({ panelY: Math.round((CANVAS_H - draft.panelHeight) / 2) })
              }
              className="p-1.5 rounded-md border border-white/[0.08] text-[#A49EB2] hover:text-[#F1EFF5] hover:bg-white/[0.06] cursor-pointer"
              title="Center Vertically"
            >
              <AlignCenterVertical className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-[#A49EB2] tabular-nums">
          <button
            type="button"
            onClick={() => setEditingText((prev) => (prev === 'header' ? null : 'header'))}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-white/[0.08] text-[#A49EB2] hover:text-[#F1EFF5] hover:bg-white/[0.06] cursor-pointer"
            title="Edit header title & subtitle directly"
          >
            <Type className="w-3 h-3" />
            Text
          </button>
          <span className="hidden md:inline">
            X:{draft.panelX} Y:{draft.panelY}
          </span>
          {isRebuilding && (
            <span className="text-[#C8A1FF]">Updating…</span>
          )}
        </div>
      </div>

      {/* Interactive 16:9 Stage */}
      <div
        ref={stageRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onClick={() => setEditingText(null)}
        className="relative aspect-video w-full bg-[#09080C] select-none outline-none overflow-hidden focus:ring-1 focus:ring-inset focus:ring-[#B06BFF]/50"
      >
        <AuthImage
          token={token}
          sessionKey={session.sessionKey}
          sessionId={session.sessionId}
          relPath={session.previews.bootMenu}
          cacheKey={session.builtAt}
          alt="Live customized GRUB boot preview"
          className="w-full h-full object-contain pointer-events-none"
          onAuthError={onAuthError}
        />

        {/* Snap guides while dragging */}
        {drag && (
          <div className="pointer-events-none absolute inset-0">
            {guides.vCenter && (
              <div className="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2 bg-[#B06BFF] shadow-[0_0_8px_#B06BFF]" />
            )}
            {guides.hCenter && (
              <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-[#B06BFF] shadow-[0_0_8px_#B06BFF]" />
            )}
            {guides.leftMargin && (
              <div
                className="absolute top-0 bottom-0 w-px bg-[#E292B6]/80"
                style={{ left: `${(92 / CANVAS_W) * 100}%` }}
              />
            )}
            {guides.rightMargin && (
              <div
                className="absolute top-0 bottom-0 w-px bg-[#E292B6]/80"
                style={{ left: `${((CANVAS_W - 92) / CANVAS_W) * 100}%` }}
              />
            )}
            {guides.topMargin && (
              <div
                className="absolute left-0 right-0 h-px bg-[#E292B6]/80"
                style={{ top: `${(82 / CANVAS_H) * 100}%` }}
              />
            )}
            {guides.bottomMargin && (
              <div
                className="absolute left-0 right-0 h-px bg-[#E292B6]/80"
                style={{ top: `${((CANVAS_H - 82) / CANVAS_H) * 100}%` }}
              />
            )}
          </div>
        )}

        {/* Interactive Panel Bounding Box */}
        {editEnabled && (
          <div
            onPointerDown={(e) => beginDrag(e, 'move')}
            onDoubleClick={(e) => {
              e.stopPropagation();
              setEditingText('header');
            }}
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
              borderRadius: `${radiusPctX}% / ${(draft.panelRadius / CANVAS_H) * 100}%`,
              borderColor: drag || isDirtyGeom ? accentHex : 'rgba(255,255,255,0.28)',
              backgroundColor:
                drag || isDirtyGeom ? 'rgba(176,107,255,0.08)' : 'transparent',
            }}
            className={`group absolute border-2 transition-colors ${
              drag ? 'cursor-grabbing border-solid shadow-[0_0_0_1px_rgba(176,107,255,0.45)]' : 'cursor-grab border-dashed hover:border-solid'
            }`}
          >
            {/* Floating Coordinate Pill */}
            <div className="pointer-events-none absolute -top-7 left-0 px-2 py-0.5 rounded bg-[#0C0B10]/90 border border-white/[0.14] text-[10px] font-mono text-[#F1EFF5] whitespace-nowrap opacity-0 group-hover:opacity-100 data-[active=true]:opacity-100 transition-opacity" data-active={Boolean(drag || isDirtyGeom)}>
              {draft.panelWidth}×{draft.panelHeight} · X:{draft.panelX} Y:{draft.panelY} · R:{draft.panelRadius}
            </div>

            {/* Inline Quick Chrome Toggles (top-right inside frame) */}
            <div
              className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => alignAndCommit({ showPowerBar: !draft.showPowerBar })}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0C0B10]/85 border border-white/[0.15] text-[10px] text-[#F1EFF5] hover:border-[#B06BFF] cursor-pointer"
                title="Toggle Reboot / Power Off bar"
              >
                {draft.showPowerBar ? <Eye className="w-2.5 h-2.5 text-[#B06BFF]" /> : <EyeOff className="w-2.5 h-2.5 text-[#767085]" />}
                Power
              </button>
              <button
                type="button"
                onClick={() => alignAndCommit({ showArcDial: !draft.showArcDial })}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0C0B10]/85 border border-white/[0.15] text-[10px] text-[#F1EFF5] hover:border-[#B06BFF] cursor-pointer"
                title="Toggle Timeout Arc Dial"
              >
                {draft.showArcDial ? <Eye className="w-2.5 h-2.5 text-[#B06BFF]" /> : <EyeOff className="w-2.5 h-2.5 text-[#767085]" />}
                Dial
              </button>
            </div>

            {/* Corner Radius Handle (top-left inner dot) */}
            <button
              type="button"
              aria-label="Drag to adjust corner radius"
              onPointerDown={(e) => beginDrag(e, 'radius')}
              title="Drag to adjust corner radius"
              className="absolute w-3 h-3 rounded-full bg-[#B06BFF] border border-white shadow cursor-nwse-resize opacity-0 group-hover:opacity-100 transition-opacity"
              style={{
                left: `${Math.min(24, Math.max(8, (draft.panelRadius / Math.max(1, draft.panelWidth)) * 60 + 4))}%`,
                top: '12px',
              }}
            />

            {/* 4 Corner Resize Handles */}
            {(
              [
                ['nw', '-top-1.5 -left-1.5 cursor-nwse-resize'],
                ['ne', '-top-1.5 -right-1.5 cursor-nesw-resize'],
                ['sw', '-bottom-1.5 -left-1.5 cursor-nesw-resize'],
                ['se', '-bottom-1.5 -right-1.5 cursor-nwse-resize'],
              ] as const
            ).map(([mode, cls]) => (
              <div
                key={mode}
                onPointerDown={(e) => beginDrag(e, mode)}
                className={`absolute w-3 h-3 rounded-sm bg-[#F1EFF5] border-2 border-[#B06BFF] shadow ${cls}`}
              />
            ))}

            {/* 4 Edge Resize Handles */}
            <div
              onPointerDown={(e) => beginDrag(e, 'n')}
              className="absolute -top-1 left-4 right-4 h-2 cursor-ns-resize"
            />
            <div
              onPointerDown={(e) => beginDrag(e, 's')}
              className="absolute -bottom-1 left-4 right-4 h-2 cursor-ns-resize"
            />
            <div
              onPointerDown={(e) => beginDrag(e, 'w')}
              className="absolute -left-1 top-4 bottom-4 w-2 cursor-ew-resize"
            />
            <div
              onPointerDown={(e) => beginDrag(e, 'e')}
              className="absolute -right-1 top-4 bottom-4 w-2 cursor-ew-resize"
            />

            {/* Inline Header Text Editor Popover */}
            {editingText === 'header' && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                className="absolute left-3 top-10 z-20 w-[260px] max-w-[92%] bg-[#0F0D14]/95 border border-[#B06BFF] rounded-lg p-3 shadow-2xl space-y-2"
              >
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#C8A1FF]">
                  <span>Edit Panel Text</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingText(null);
                      onCommit({
                        menuTitle: draft.menuTitle,
                        menuSubtitle: draft.menuSubtitle,
                        footerHint: draft.footerHint,
                      });
                    }}
                    className="px-1.5 py-0.5 rounded bg-[#B06BFF] text-[#0C0B10] font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={40}
                  value={draft.menuTitle}
                  onChange={(e) => onDraftChange({ menuTitle: e.target.value })}
                  placeholder="Header title"
                  className="w-full px-2.5 py-1.5 text-xs bg-[#09080C] border border-white/[0.14] rounded text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
                />
                <input
                  type="text"
                  maxLength={80}
                  value={draft.menuSubtitle}
                  onChange={(e) => onDraftChange({ menuSubtitle: e.target.value })}
                  placeholder="Subtitle"
                  className="w-full px-2.5 py-1.5 text-xs bg-[#09080C] border border-white/[0.14] rounded text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
                />
                <input
                  type="text"
                  maxLength={120}
                  value={draft.footerHint}
                  onChange={(e) => onDraftChange({ footerHint: e.target.value })}
                  placeholder="Footer keyboard hint"
                  className="w-full px-2.5 py-1.5 text-[11px] font-mono bg-[#09080C] border border-white/[0.14] rounded text-[#F1EFF5] focus:outline-none focus:border-[#B06BFF]"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer metadata */}
      <div className="px-5 py-3 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-xs text-[#767085] tabular-nums">
        <span>
          {session.layout.presetId} · {session.layout.archetype} · {session.layout.tintMode} ·{' '}
          {session.fontFamilyName} ·{' '}
          {session.layout.accentHexOverride ?? session.palette.accentPrimary.hex}
        </span>
        <span className="text-[#A49EB2]">
          Drag panel to move · Drag corners/edges to resize · Double-click to edit text · Arrow keys nudge
        </span>
      </div>
    </div>
  );
}
