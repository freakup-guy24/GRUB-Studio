import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp, { type OverlayOptions } from 'sharp';
import {
  PRESET_LIBRARY,
  getArchetypeDefaults,
} from '../src/data/presets.ts';
import type {
  GlassLayoutConfig,
  PresetArchetype,
  PresetInfo,
  SampledPalette,
} from '../src/types/theme.ts';

const execFileAsync = promisify(execFile);

export const TARGET_WIDTH = 1920;
export const TARGET_HEIGHT = 1080;

export const PRESET_CATALOG: PresetInfo[] = PRESET_LIBRARY;

export const DEFAULT_LAYOUT: GlassLayoutConfig = {
  presetId: 'obsidian-rail',
  archetype: 'obsidian-rail',
  tintMode: 'obsidian',
  selectedFontId: null,
  accentHexOverride: '#B06BFF',
  textHexOverride: null,
  panelX: 92,
  panelY: 82,
  panelWidth: 500,
  panelHeight: 916,
  panelRadius: 34,
  blurRadius: 24,
  tintOpacity: 0.72,
  borderOpacity: 0.16,
  highlightIntensity: 0.14,
  glowIntensity: 0.74,
  bgFit: 'cover',
  bgBrightness: 1,
  bgSaturation: 1,
  bgContrast: 1,
  bgDim: 0.08,
  bgBlur: 0,
  bgVignette: 0.22,
  itemFontSize: 22,
  selectedFontSize: 24,
  itemHeight: 60,
  itemSpacing: 12,
  itemPadding: 12,
  iconSize: 32,
  bootTimeoutSec: 5,
  showScrollbar: true,
  showProgressBar: true,
  showTimeoutLabel: true,
  showFooterHint: true,
  showPowerBar: true,
  showLeftIndicator: true,
  showDividers: true,
  showBadges: true,
  showTrafficDots: false,
  showTopNotch: false,
  showArcDial: false,
  pillStyle: 'capsule',
  iconStyle: 'outline',
  menuTitle: 'GRUB Studio',
  menuSubtitle: 'System Select',
  footerHint: 'Up / Down: Select    Enter: Boot    E: Edit Parameters    C: GRUB Console',
  targetResolution: '1920x1080',
  themeSlug: 'grub-studio-theme',
};

export function getPresetDefaults(presetId: string): Partial<GlassLayoutConfig> {
  const found = PRESET_LIBRARY.find((p) => p.id === presetId);
  if (!found) return getArchetypeDefaults('obsidian-rail');
  return {
    presetId: found.id,
    ...getArchetypeDefaults(found.archetype),
    tintMode: found.tintMode,
    accentHexOverride: found.accentHex,
    ...found.defaultOverrides,
  };
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [176, 107, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function resolveActiveAccent(
  palette: SampledPalette,
  layout: GlassLayoutConfig
): { hex: string; rgb: [number, number, number] } {
  if (layout.accentHexOverride && /^#[0-9A-Fa-f]{6}$/.test(layout.accentHexOverride)) {
    return {
      hex: layout.accentHexOverride.toUpperCase(),
      rgb: hexToRgb(layout.accentHexOverride),
    };
  }
  return { hex: palette.accentPrimary.hex, rgb: palette.accentPrimary.rgb };
}

function getTintBaseRgb(
  tintMode: GlassLayoutConfig['tintMode'],
  palette: SampledPalette
): [number, number, number] {
  switch (tintMode) {
    case 'mist':
      return [226, 224, 232];
    case 'smoke':
      return [30, 30, 34];
    case 'plum': {
      const [pr, pg, pb] = palette.mutedPlum.rgb;
      return [Math.round(pr * 0.72 + 12), Math.round(pg * 0.62 + 8), Math.round(pb * 0.78 + 16)];
    }
    case 'mono':
      return [14, 14, 16];
    default: {
      const [cr, cg, cb] = palette.charcoal.rgb;
      return [
        Math.round(cr * 0.6 + 10),
        Math.round(cg * 0.6 + 9),
        Math.round(cb * 0.6 + 13),
      ];
    }
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getSplitPowerRect(layout: GlassLayoutConfig) {
  return {
    x: layout.panelX,
    y: Math.min(TARGET_HEIGHT - 126, layout.panelY + layout.panelHeight + 22),
    width: layout.panelWidth,
    height: 76,
    radius: Math.max(14, Math.round(layout.panelRadius * 0.72)),
  };
}

function getDockRects(layout: GlassLayoutConfig) {
  const dockW = 92;
  const gap = 22;
  const panelW = Math.max(360, layout.panelWidth - dockW - gap);
  return {
    dock: {
      x: layout.panelX,
      y: layout.panelY,
      width: dockW,
      height: layout.panelHeight,
      radius: 46,
    },
    panel: {
      x: layout.panelX + dockW + gap,
      y: layout.panelY,
      width: panelW,
      height: layout.panelHeight,
      radius: layout.panelRadius,
    },
  };
}

function getLiquidOrbRect(layout: GlassLayoutConfig) {
  const orbSize = Math.min(112, layout.panelHeight);
  return {
    cx: layout.panelX + layout.panelWidth + 24 + Math.round(orbSize / 2),
    cy: layout.panelY + Math.round(layout.panelHeight / 2),
    x: layout.panelX + layout.panelWidth + 24,
    y: layout.panelY + Math.round((layout.panelHeight - orbSize) / 2),
    size: orbSize,
    radius: Math.round(orbSize / 2),
  };
}

export function getMenuAreaForThemeTxt(layout: GlassLayoutConfig) {
  if (layout.archetype === 'floating-dock') {
    const { panel } = getDockRects(layout);
    return {
      left: panel.x + 28,
      top: panel.y + 132,
      width: panel.width - 56,
      height: panel.height - 230,
      headerX: panel.x + 36,
      headerY: panel.y + 38,
      headerW: panel.width - 72,
    };
  }
  if (layout.archetype === 'minimal-bottom' || layout.archetype === 'liquid-pill' || layout.archetype === 'top-island') {
    return {
      left: layout.panelX + 36,
      top: layout.panelY + 26,
      width: layout.panelWidth - 72,
      height: Math.max(64, layout.panelHeight - 52),
      headerX: layout.panelX + 36,
      headerY: layout.panelY - 38,
      headerW: Math.min(540, layout.panelWidth - 72),
    };
  }
  if (layout.archetype === 'mist-frost') {
    return {
      left: layout.panelX + 46,
      top: layout.panelY + 340,
      width: layout.panelWidth - 92,
      height: layout.panelHeight - 430,
      headerX: layout.panelX + 46,
      headerY: layout.panelY + 42,
      headerW: layout.panelWidth - 92,
    };
  }
  return {
    left: layout.panelX + 30,
    top: layout.panelY + 136,
    width: layout.panelWidth - 60,
    height: Math.max(180, layout.panelHeight - 236),
    headerX: layout.panelX + 40,
    headerY: layout.panelY + 44,
    headerW: layout.panelWidth - 80,
  };
}

export async function normalizeWallpaperTo1080p(
  sourcePath: string,
  destPath: string,
  fit: 'cover' | 'contain' | 'fill' = 'cover'
): Promise<{ width: number; height: number }> {
  const meta = await sharp(sourcePath).metadata();
  if (
    fit === 'cover' &&
    meta.width === TARGET_WIDTH &&
    meta.height === TARGET_HEIGHT &&
    meta.format === 'png'
  ) {
    await fs.copyFile(sourcePath, destPath);
    return { width: TARGET_WIDTH, height: TARGET_HEIGHT };
  }
  await sharp(sourcePath)
    .resize(TARGET_WIDTH, TARGET_HEIGHT, {
      fit,
      position: 'attention',
      background: { r: 12, g: 11, b: 16, alpha: 1 },
    })
    .png({ compressionLevel: 6 })
    .toFile(destPath);
  return { width: TARGET_WIDTH, height: TARGET_HEIGHT };
}

export async function generateGlassBackgroundForPreset(
  baseWallpaper1080Path: string,
  outputPath: string,
  palette: SampledPalette,
  layout: GlassLayoutConfig
): Promise<void> {
  const bgFit = layout.bgFit ?? 'cover';
  const bgBrightness = Math.max(0.4, Math.min(1.4, layout.bgBrightness ?? 1));
  const bgSaturation = Math.max(0, Math.min(1.6, layout.bgSaturation ?? 1));
  const bgContrast = Math.max(0.6, Math.min(1.5, layout.bgContrast ?? 1));
  const bgDim = Math.max(0, Math.min(0.85, layout.bgDim ?? 0));
  const bgBlur = Math.max(0, Math.min(28, layout.bgBlur ?? 0));
  const bgVignette = Math.max(0, Math.min(0.9, layout.bgVignette ?? 0));

  let basePipe = sharp(baseWallpaper1080Path)
    .resize(TARGET_WIDTH, TARGET_HEIGHT, {
      fit: bgFit,
      background: { r: 12, g: 11, b: 16, alpha: 1 },
    })
    .modulate({ brightness: bgBrightness, saturation: bgSaturation });

  if (Math.abs(bgContrast - 1) > 0.01) {
    basePipe = basePipe.linear(bgContrast, 128 * (1 - bgContrast));
  }
  if (bgBlur >= 0.4) {
    basePipe = basePipe.blur(bgBlur);
  }

  let baseBuffer = await basePipe.png().toBuffer();

  if (bgDim > 0.005 || bgVignette > 0.005) {
    const atmosphereSvg = Buffer.from(`
      <svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="vig" cx="50%" cy="48%" r="72%">
            <stop offset="42%" stop-color="rgba(5,4,9,0)" />
            <stop offset="100%" stop-color="rgba(5,4,9,${bgVignette.toFixed(3)})" />
          </radialGradient>
        </defs>
        ${bgDim > 0.005 ? `<rect width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" fill="rgba(6,5,10,${bgDim.toFixed(3)})" />` : ''}
        ${bgVignette > 0.005 ? `<rect width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" fill="url(#vig)" />` : ''}
      </svg>
    `);
    baseBuffer = await sharp(baseBuffer).composite([{ input: atmosphereSvg }]).png().toBuffer();
  }

  const clampedBlur = Math.max(4, Math.min(48, layout.blurRadius));
  const isMist = layout.tintMode === 'mist';
  const blurredBuffer = await sharp(baseBuffer)
    .blur(clampedBlur)
    .modulate({
      brightness: isMist ? 1.06 : 0.82,
      saturation: isMist ? 0.96 : 0.9,
    })
    .png()
    .toBuffer();

  const { rgb: [ar, ag, ab] } = resolveActiveAccent(palette, layout);
  const baseRgb = getTintBaseRgb(layout.tintMode, palette);
  const tintA = Math.max(0.24, Math.min(0.92, layout.tintOpacity));
  const borderA = Math.max(0.08, Math.min(0.55, layout.borderOpacity));
  const sheenA = Math.max(0.04, Math.min(0.38, layout.highlightIntensity));
  const glow = Math.max(0.15, Math.min(1, layout.glowIntensity));

  const rects: Array<{ x: number; y: number; width: number; height: number; radius: number }> = [];
  if (layout.archetype === 'floating-dock') {
    const { dock, panel } = getDockRects(layout);
    rects.push(dock, panel);
  } else if (layout.archetype === 'split-glass') {
    rects.push({
      x: layout.panelX,
      y: layout.panelY,
      width: layout.panelWidth,
      height: layout.panelHeight,
      radius: layout.panelRadius,
    });
    if (layout.showPowerBar) rects.push(getSplitPowerRect(layout));
  } else if (layout.archetype === 'liquid-pill') {
    rects.push({
      x: layout.panelX,
      y: layout.panelY,
      width: layout.panelWidth,
      height: layout.panelHeight,
      radius: layout.panelRadius,
    });
    if (layout.showPowerBar) {
      const orb = getLiquidOrbRect(layout);
      rects.push({ x: orb.x, y: orb.y, width: orb.size, height: orb.size, radius: orb.radius });
    }
  } else {
    rects.push({
      x: layout.panelX,
      y: layout.panelY,
      width: layout.panelWidth,
      height: layout.panelHeight,
      radius: layout.panelRadius,
    });
  }

  const maskSvg = Buffer.from(`
    <svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      ${rects
        .map(
          (r) =>
            `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" rx="${r.radius}" ry="${r.radius}" fill="#ffffff" />`
        )
        .join('\n')}
    </svg>
  `);

  const maskedBlur = await sharp(blurredBuffer)
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const shadowSvg = Buffer.from(`
    <svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="dropShadow" x="-18%" y="-18%" width="136%" height="146%">
          <feDropShadow dx="0" dy="24" stdDeviation="28" flood-color="#050408" flood-opacity="${isMist ? '0.28' : '0.62'}" />
        </filter>
        <filter id="ambientBloom" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="56" />
        </filter>
      </defs>
      ${
        !isMist
          ? `<ellipse cx="${rects[0].x + rects[0].width * 0.5}" cy="${rects[0].y + 54}" rx="230" ry="130" fill="rgb(${ar},${ag},${ab})" opacity="${(glow * 0.16).toFixed(3)}" filter="url(#ambientBloom)" />`
          : ''
      }
      ${rects
        .map(
          (r) =>
            `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" rx="${r.radius}" ry="${r.radius}" fill="rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})" opacity="${isMist ? '0.16' : '0.26'}" filter="url(#dropShadow)" />`
        )
        .join('\n')}
    </svg>
  `);

  const glassSvg = Buffer.from(`
    <svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="surfaceTint" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="rgba(${Math.min(255, baseRgb[0] + 18)},${Math.min(255, baseRgb[1] + 16)},${Math.min(255, baseRgb[2] + 22)},${Math.max(0.18, tintA - 0.08).toFixed(3)})" />
          <stop offset="55%" stop-color="rgba(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]},${tintA.toFixed(3)})" />
          <stop offset="100%" stop-color="rgba(${Math.max(6, baseRgb[0] - 8)},${Math.max(6, baseRgb[1] - 8)},${Math.max(8, baseRgb[2] - 8)},${Math.min(0.95, tintA + 0.08).toFixed(3)})" />
        </linearGradient>
        <radialGradient id="topSheen" cx="85%" cy="0%" r="90%">
          <stop offset="0%" stop-color="rgba(255,255,255,${sheenA.toFixed(3)})" />
          <stop offset="55%" stop-color="rgba(255,255,255,0)" />
        </radialGradient>
        <radialGradient id="notchGlow" cx="50%" cy="0%" r="54%">
          <stop offset="0%" stop-color="rgba(${ar},${ag},${ab},${(0.46 * glow).toFixed(3)})" />
          <stop offset="48%" stop-color="rgba(${ar},${ag},${ab},${(0.12 * glow).toFixed(3)})" />
          <stop offset="100%" stop-color="rgba(${ar},${ag},${ab},0)" />
        </radialGradient>
        <linearGradient id="rimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="rgba(255,255,255,${Math.min(0.62, borderA + 0.16).toFixed(3)})" />
          <stop offset="48%" stop-color="rgba(255,255,255,${(borderA * 0.6).toFixed(3)})" />
          <stop offset="100%" stop-color="rgba(${ar},${ag},${ab},${(borderA * 0.45).toFixed(3)})" />
        </linearGradient>
      </defs>

      ${rects
        .map(
          (r, i) => `
          <defs>
            <clipPath id="clip-${i}">
              <rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" rx="${r.radius}" ry="${r.radius}" />
            </clipPath>
          </defs>
          <g clip-path="url(#clip-${i})">
            <rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="url(#surfaceTint)" />
            <rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="url(#topSheen)" />
            ${
              layout.showTopNotch && i === 0
                ? `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${Math.min(260, r.height)}" fill="url(#notchGlow)" />
                   <rect x="${r.x + Math.round(r.width * 0.36)}" y="${r.y}" width="${Math.round(r.width * 0.28)}" height="6" rx="3" fill="rgb(${ar},${ag},${ab})" />`
                : ''
            }
          </g>
          <rect x="${r.x + 0.75}" y="${r.y + 0.75}" width="${r.width - 1.5}" height="${r.height - 1.5}" rx="${r.radius - 0.5}" ry="${r.radius - 0.5}" fill="none" stroke="url(#rimGrad)" stroke-width="1.35" />
          <line x1="${r.x + r.radius}" y1="${r.y + 1.5}" x2="${r.x + r.width - r.radius}" y2="${r.y + 1.5}" stroke="rgba(255,255,255,${Math.min(0.6, sheenA + 0.14).toFixed(3)})" stroke-width="1" />
        `
        )
        .join('\n')}
    </svg>
  `);

  await sharp(baseBuffer)
    .composite([{ input: shadowSvg }, { input: maskedBlur }, { input: glassSvg }])
    .png({ compressionLevel: 6 })
    .toFile(outputPath);
}

export async function generateGlassBackground(
  baseWallpaper1080Path: string,
  outputPath: string,
  palette: SampledPalette,
  layout: GlassLayoutConfig
): Promise<void> {
  return generateGlassBackgroundForPreset(baseWallpaper1080Path, outputPath, palette, layout);
}

async function writeNineSlice(
  dir: string,
  prefix: string,
  width: number,
  height: number,
  corner: number,
  svgContent: string
): Promise<void> {
  const full = await sharp(Buffer.from(svgContent))
    .resize(width, height)
    .png()
    .toBuffer();

  const cw = width - corner * 2;
  const ch = height - corner * 2;
  const regions: Array<[string, number, number, number, number]> = [
    ['nw', 0, 0, corner, corner],
    ['n', corner, 0, cw, corner],
    ['ne', width - corner, 0, corner, corner],
    ['w', 0, corner, corner, ch],
    ['c', corner, corner, cw, ch],
    ['e', width - corner, corner, corner, ch],
    ['sw', 0, height - corner, corner, corner],
    ['s', corner, height - corner, cw, corner],
    ['se', width - corner, height - corner, corner, corner],
  ];

  await Promise.all(
    regions.map(([suffix, left, top, w, h]) =>
      sharp(full)
        .extract({ left, top, width: w, height: h })
        .png()
        .toFile(path.join(dir, `${prefix}_${suffix}.png`))
    )
  );
}

export async function generateGlassAndSelectionAssets(
  glassDir: string,
  selectionDir: string,
  palette: SampledPalette,
  layout: GlassLayoutConfig = DEFAULT_LAYOUT
): Promise<void> {
  await fs.mkdir(glassDir, { recursive: true });
  await fs.mkdir(selectionDir, { recursive: true });

  const { rgb: [ar, ag, ab] } = resolveActiveAccent(palette, layout);
  const [cr, cg, cb] = palette.charcoal.rgb;
  const glow = Math.max(0.15, Math.min(1, layout.glowIntensity));
  const rx = layout.pillStyle === 'capsule' ? 28 : layout.pillStyle === 'sharp' ? 4 : 14;

  await writeNineSlice(
    selectionDir,
    'select',
    180,
    58,
    24,
    `<svg width="180" height="58" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="pillBloom" cx="16%" cy="50%" r="58%">
          <stop offset="0%" stop-color="rgba(${ar},${ag},${ab},${(0.42 * glow).toFixed(3)})" />
          <stop offset="55%" stop-color="rgba(${ar},${ag},${ab},${(0.12 * glow).toFixed(3)})" />
          <stop offset="100%" stop-color="rgba(${ar},${ag},${ab},0)" />
        </radialGradient>
        <linearGradient id="pillStroke" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="rgba(${Math.min(255, ar + 40)},${Math.min(255, ag + 40)},${Math.min(255, ab + 40)},${(0.9 * glow).toFixed(3)})" />
          <stop offset="38%" stop-color="rgba(${ar},${ag},${ab},${(0.38 * glow).toFixed(3)})" />
          <stop offset="100%" stop-color="rgba(255,255,255,0.18)" />
        </linearGradient>
      </defs>
      <rect x="10" y="2" width="168" height="54" rx="${rx}" ry="${rx}" fill="rgba(255,255,255,0.04)" />
      <rect x="10" y="2" width="168" height="54" rx="${rx}" ry="${rx}" fill="url(#pillBloom)" stroke="url(#pillStroke)" stroke-width="1.35" />
      ${
        layout.showLeftIndicator
          ? `<rect x="2" y="17" width="3.5" height="24" rx="1.75" fill="rgb(${ar},${ag},${ab})" />`
          : ''
      }
    </svg>`
  );

  await writeNineSlice(
    glassDir,
    'menu_box',
    96,
    96,
    18,
    `<svg width="96" height="96" xmlns="http://www.w3.org/2000/svg">
      <rect x="0.75" y="0.75" width="94.5" height="94.5" rx="17" ry="17" fill="rgba(${cr},${cg},${cb},0.02)" stroke="rgba(255,255,255,0.03)" stroke-width="1" />
    </svg>`
  );

  await writeNineSlice(
    glassDir,
    'scrollbar_thumb',
    24,
    48,
    6,
    `<svg width="24" height="48" xmlns="http://www.w3.org/2000/svg">
      <rect x="8" y="2" width="8" height="44" rx="4" fill="rgba(${ar},${ag},${ab},${(0.65 * glow).toFixed(3)})" />
    </svg>`
  );

  await writeNineSlice(
    glassDir,
    'progress_frame',
    96,
    24,
    8,
    `<svg width="96" height="24" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="9" width="94" height="6" rx="3" fill="rgba(255,255,255,0.1)" />
    </svg>`
  );

  await writeNineSlice(
    glassDir,
    'progress_bar',
    96,
    24,
    8,
    `<svg width="96" height="24" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="pgFill" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="rgba(${ar},${ag},${ab},0.95)" />
          <stop offset="100%" stop-color="rgba(255,255,255,0.9)" />
        </linearGradient>
      </defs>
      <rect x="2" y="9" width="92" height="6" rx="3" fill="url(#pgFill)" />
    </svg>`
  );

  await sharp(
    Buffer.from(
      `<svg width="640" height="2" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0.5" width="640" height="1" fill="rgba(255,255,255,0.1)" /></svg>`
    )
  )
    .png()
    .toFile(path.join(glassDir, 'separator.png'));
}

const OUTLINE_ICON_SVGS: Record<string, (accent: string, fg: string) => string> = {
  brand: (_a, fg) =>
    `<path d="M14 10l10 28 10-28-10 8-10-8z" fill="${fg}" opacity="0.96"/>
     <circle cx="24" cy="14" r="3.2" fill="${fg}" opacity="0.96"/>`,
  arch: (_a, fg) =>
    `<path d="M24 9c-2 4.8-5.3 11.4-12.5 27.5 4.2-2.4 7.7-4 10.6-4.7-.2-.8-.3-1.7-.3-2.6 0-3.2 1.2-5.4 2.2-5.4s2.2 2.2 2.2 5.4c0 .9-.1 1.8-.3 2.6 2.9.7 6.4 2.3 10.6 4.7C29.3 20.4 26 13.8 24 9z" fill="none" stroke="${fg}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`,
  ubuntu: (_a, fg) =>
    `<circle cx="24" cy="24" r="10.5" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <circle cx="24" cy="10" r="2.8" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <circle cx="12" cy="31" r="2.8" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <circle cx="36" cy="31" r="2.8" fill="none" stroke="${fg}" stroke-width="2.2"/>`,
  windows: (_a, fg) =>
    `<rect x="10" y="11" width="12" height="11" rx="2.5" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <rect x="26" y="11" width="12" height="11" rx="2.5" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <rect x="10" y="26" width="12" height="11" rx="2.5" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <rect x="26" y="26" width="12" height="11" rx="2.5" fill="none" stroke="${fg}" stroke-width="2.2"/>`,
  linux: (_a, fg) =>
    `<rect x="10" y="11" width="28" height="22" rx="6" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <path d="M18 19l4 4-4 4M25 27h6" fill="none" stroke="${fg}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
     <path d="M19 37h10" stroke="${fg}" stroke-width="2.2" stroke-linecap="round"/>`,
  'gnu-linux': (_a, fg) =>
    `<rect x="10" y="11" width="28" height="26" rx="7" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <path d="M18 20l4 4-4 4M25 28h6" fill="none" stroke="${fg}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  reboot: (a, fg) =>
    `<path d="M35.5 24a11.5 11.5 0 1 1-3.4-8.1" fill="none" stroke="${fg}" stroke-width="2.2" stroke-linecap="round"/>
     <path d="M36 9.5v6.5h-6.5" fill="none" stroke="${a}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  poweroff: (a, fg) =>
    `<path d="M24 10v12" stroke="${a}" stroke-width="2.4" stroke-linecap="round"/>
     <path d="M16.2 14.8a11.8 11.8 0 1 0 15.6 0" fill="none" stroke="${fg}" stroke-width="2.2" stroke-linecap="round"/>`,
  settings: (_a, fg) =>
    `<circle cx="24" cy="24" r="4.5" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <path d="M20.8 10.6h6.4l1 3.4a10.4 10.4 0 0 1 3 1.7l3.4-.9 3.2 5.5-2.5 2.5a10.4 10.4 0 0 1 0 3.4l2.5 2.5-3.2 5.5-3.4-.9a10.4 10.4 0 0 1-3 1.7l-1 3.4h-6.4l-1-3.4a10.4 10.4 0 0 1-3-1.7l-3.4.9-3.2-5.5 2.5-2.5a10.4 10.4 0 0 1 0-3.4l-2.5-2.5 3.2-5.5 3.4.9a10.4 10.4 0 0 1 3-1.7l1-3.4z" fill="none" stroke="${fg}" stroke-width="2" stroke-linejoin="round"/>`,
  folder: (_a, fg) =>
    `<path d="M10 17a5 5 0 0 1 5-5h6l3 3h9a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5V17z" fill="none" stroke="${fg}" stroke-width="2.2" stroke-linejoin="round"/>`,
  analytics: (_a, fg) =>
    `<circle cx="24" cy="24" r="13" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <path d="M19 29v-5m5 5v-10m5 10v-7" stroke="${fg}" stroke-width="2.2" stroke-linecap="round"/>`,
  unknown: (_a, fg) =>
    `<circle cx="24" cy="24" r="12" fill="none" stroke="${fg}" stroke-width="2.2"/>
     <circle cx="24" cy="24" r="3" fill="${fg}"/>`,
};

export async function generateMissingIcons(
  iconsDir: string,
  palette: SampledPalette,
  layout: GlassLayoutConfig = DEFAULT_LAYOUT,
  overwriteOutline = false
): Promise<string[]> {
  await fs.mkdir(iconsDir, { recursive: true });
  const existingFiles = await fs.readdir(iconsDir);
  const existingLower = new Set(existingFiles.map((f) => f.toLowerCase()));
  const { hex: accentHex } = resolveActiveAccent(palette, layout);
  const fg = '#F4F3F7';
  const created: string[] = [];

  for (const [name, render] of Object.entries(OUTLINE_ICON_SVGS)) {
    const filename = `${name}.png`;
    if (!overwriteOutline && existingLower.has(filename)) continue;
    const svg = `<svg width="48" height="48" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">${render(
      accentHex,
      fg
    )}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(iconsDir, filename));
    created.push(filename);
  }
  return created;
}

interface TextItem {
  text: string;
  x: number;
  y: number;
  size: number;
  color: string;
}

async function renderTextOverlayWithFont(
  items: TextItem[],
  fontFilePath: string | null,
  outputPath: string
): Promise<boolean> {
  if (fontFilePath) {
    try {
      const safe = (s: string) => (s.startsWith('@') ? ` ${s}` : s);
      const args: string[] = [
        '-size',
        `${TARGET_WIDTH}x${TARGET_HEIGHT}`,
        'xc:none',
        '-font',
        fontFilePath,
        '-antialias',
      ];
      for (const item of items) {
        args.push(
          '-pointsize',
          String(Math.round(item.size)),
          '-fill',
          item.color,
          '-annotate',
          `+${Math.round(item.x)}+${Math.round(item.y)}`,
          safe(item.text)
        );
      }
      args.push(outputPath);
      await execFileAsync('convert', args, { timeout: 15000 });
      return true;
    } catch {
      // Fallback below
    }
  }

  const svg = `
    <svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      ${items
        .map(
          (t) =>
            `<text x="${Math.round(t.x)}" y="${Math.round(t.y)}" font-family="DejaVu Sans, sans-serif" font-size="${Math.round(
              t.size
            )}" fill="${t.color}">${escapeXml(t.text)}</text>`
        )
        .join('\n')}
    </svg>
  `;
  await sharp(Buffer.from(svg)).png().toFile(outputPath);
  return false;
}

function buildActivePillSvg(
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  accentRgb: [number, number, number],
  glow: number,
  showLeftIndicator: boolean,
  indicatorX?: number
): string {
  const [ar, ag, ab] = accentRgb;
  const indX = indicatorX ?? x - 16;
  return `
    <defs>
      <filter id="indGlow-${x}-${y}" x="-220%" y="-60%" width="540%" height="220%">
        <feGaussianBlur stdDeviation="5" result="b" />
        <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      <radialGradient id="pillGlow-${x}-${y}" cx="14%" cy="50%" r="58%">
        <stop offset="0%" stop-color="rgba(${ar},${ag},${ab},${(0.42 * glow).toFixed(3)})" />
        <stop offset="52%" stop-color="rgba(${ar},${ag},${ab},${(0.11 * glow).toFixed(3)})" />
        <stop offset="100%" stop-color="rgba(${ar},${ag},${ab},0)" />
      </radialGradient>
      <linearGradient id="pillRim-${x}-${y}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="rgba(${Math.min(255, ar + 45)},${Math.min(255, ag + 45)},${Math.min(255, ab + 45)},${(0.92 * glow).toFixed(3)})" />
        <stop offset="40%" stop-color="rgba(${ar},${ag},${ab},${(0.42 * glow).toFixed(3)})" />
        <stop offset="100%" stop-color="rgba(255,255,255,0.18)" />
      </linearGradient>
    </defs>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" ry="${radius}" fill="rgba(255,255,255,0.035)" />
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" ry="${radius}" fill="url(#pillGlow-${x}-${y})" stroke="url(#pillRim-${x}-${y})" stroke-width="1.35" />
    ${
      showLeftIndicator
        ? `<rect x="${indX}" y="${y + Math.round(h * 0.25)}" width="4" height="${Math.round(h * 0.5)}" rx="2" fill="rgb(${ar},${ag},${ab})" filter="url(#indGlow-${x}-${y})" />`
        : ''
    }
  `;
}

export async function renderSinglePresetPreview(opts: {
  presetId: string;
  archetype: PresetArchetype;
  baseWallpaper1080Path: string;
  iconsDir: string;
  outputPath: string;
  fontFilePath: string | null;
  palette: SampledPalette;
  presetLayout: GlassLayoutConfig;
  keepTempGlassBgPath?: string;
}): Promise<{ usedRealFont: boolean }> {
  const {
    archetype,
    baseWallpaper1080Path,
    iconsDir,
    outputPath,
    fontFilePath,
    palette,
    presetLayout,
    keepTempGlassBgPath,
  } = opts;

  const tmpBg = keepTempGlassBgPath ?? `${outputPath}.bg.tmp.png`;
  if (!keepTempGlassBgPath) {
    await generateGlassBackgroundForPreset(baseWallpaper1080Path, tmpBg, palette, presetLayout);
  }

  const { rgb: accentRgb, hex: accentHex } = resolveActiveAccent(palette, presetLayout);
  const glow = Math.max(0.15, Math.min(1, presetLayout.glowIntensity));
  const rxPill = (h: number) => (presetLayout.pillStyle === 'capsule' ? Math.round(h / 2) : 14);
  const isMist = presetLayout.tintMode === 'mist';
  const fgMain = isMist ? '#FFFFFF' : '#F5F4F8';
  const fgSub = isMist ? '#ECEAF2' : '#C6C0D2';

  const svgParts: string[] = [];
  const textItems: TextItem[] = [];
  const iconPlacements: Array<{ file: string; x: number; y: number; size: number }> = [];

  const px = presetLayout.panelX;
  const py = presetLayout.panelY;
  const pw = presetLayout.panelWidth;
  const ph = presetLayout.panelHeight;

  if (archetype === 'top-notch-glow') {
    // Reference #2 (image_2e30454f.png): circular < > header buttons + glowing top notch + circular active indicator
    svgParts.push(`
      <circle cx="${px + 66}" cy="${py + 88}" r="28" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.12)" stroke-width="1.2" />
      <path d="M${px + 71} ${py + 78} L${px + 61} ${py + 88} L${px + 71} ${py + 98}" fill="none" stroke="#F4F3F7" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${px + pw - 66}" cy="${py + 88}" r="28" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.12)" stroke-width="1.2" />
      <path d="M${px + pw - 71} ${py + 78} L${px + pw - 61} ${py + 88} L${px + pw - 71} ${py + 98}" fill="none" stroke="#F4F3F7" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
    `);
    textItems.push({ text: presetLayout.menuTitle, x: px + Math.round(pw * 0.5) - 68, y: py + 97, size: 28, color: '#FFFFFF' });

    const rows = [
      { label: 'Arch Linux', sub: 'Default', icon: 'arch.png' },
      { label: 'Windows Boot Manager', sub: 'UEFI', icon: 'windows.png' },
      { label: 'Ubuntu', sub: 'Linux', icon: 'ubuntu.png' },
      { label: 'Advanced Options', sub: 'Recovery', icon: 'settings.png' },
      { label: 'Reboot', sub: 'Restart', icon: 'reboot.png' },
      { label: 'Power Off', sub: 'Halt', icon: 'poweroff.png' },
    ];
    rows.forEach((r, idx) => {
      const y = py + 178 + idx * 78;
      if (idx === 0) {
        svgParts.push(`
          <defs><filter id="orbG" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="12" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
          <circle cx="${px + 86}" cy="${y + 22}" r="28" fill="${accentHex}" filter="url(#orbG)" />
          <rect x="${px + 44}" y="${y - 12}" width="${pw - 88}" height="68" rx="34" fill="rgba(255,255,255,0.03)" stroke="rgba(${accentRgb.join(',')},0.34)" stroke-width="1.2" />
        `);
      }
      iconPlacements.push({ file: r.icon, x: px + 70, y: y + 6, size: 32 });
      textItems.push({
        text: r.label,
        x: px + 132,
        y: y + 30,
        size: 22,
        color: idx === 0 ? '#FFFFFF' : '#C8C3D4',
      });
      textItems.push({
        text: r.sub,
        x: px + pw - 148,
        y: y + 29,
        size: 16,
        color: idx === 0 ? '#E4CCFF' : '#7D768E',
      });
    });
  } else if (archetype === 'macos-frosted') {
    // Reference #3 (image_27873152.png): traffic-light dots + crisp left edge accent tick + chevron + footer profile card
    if (presetLayout.showTrafficDots) {
      svgParts.push(`
        <circle cx="${px + 34}" cy="${py + 34}" r="6.5" fill="#FF5F56" />
        <circle cx="${px + 56}" cy="${py + 34}" r="6.5" fill="#FFBD2E" />
        <circle cx="${px + 78}" cy="${py + 34}" r="6.5" fill="#27C93F" />
      `);
    }
    textItems.push({ text: presetLayout.menuTitle, x: px + 34, y: py + 98, size: 30, color: '#FFFFFF' });
    if (presetLayout.showDividers) {
      svgParts.push(`<line x1="${px + 28}" y1="${py + 126}" x2="${px + pw - 28}" y2="${py + 126}" stroke="rgba(255,255,255,0.16)" stroke-width="1" />`);
    }
    textItems.push({ text: 'MENU', x: px + 34, y: py + 168, size: 14, color: '#B4AEC2' });

    const groupA = [
      { label: 'Arch Linux', icon: 'arch.png', dot: false },
      { label: 'Windows Boot Manager', icon: 'windows.png', dot: false },
      { label: 'Ubuntu', icon: 'ubuntu.png', dot: false },
      { label: 'Snapshots', icon: 'folder.png', dot: true },
    ];
    groupA.forEach((it, idx) => {
      const y = py + 218 + idx * 66;
      if (idx === 0) {
        svgParts.push(
          `<rect x="${px + 1}" y="${y - 18}" width="5" height="36" rx="2.5" fill="${accentHex}" />
           <path d="M${px + pw - 42} ${y - 7} L${px + pw - 34} ${y} L${px + pw - 42} ${y + 7}" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`
        );
      }
      if (it.dot && presetLayout.showBadges) {
        svgParts.push(`<circle cx="${px + pw - 38}" cy="${y}" r="7" fill="${accentHex}" />`);
      }
      iconPlacements.push({ file: it.icon, x: px + 34, y: y - 15, size: 30 });
      textItems.push({ text: it.label, x: px + 80, y: y + 7, size: 20, color: idx === 0 ? '#FFFFFF' : '#C9C4D4' });
    });

    if (presetLayout.showDividers) {
      svgParts.push(`<line x1="${px + 28}" y1="${py + 506}" x2="${px + pw - 28}" y2="${py + 506}" stroke="rgba(255,255,255,0.16)" stroke-width="1" />`);
    }
    const groupB = [
      { label: 'UEFI Firmware', icon: 'settings.png' },
      { label: 'Reboot', icon: 'reboot.png' },
      { label: 'Power Off', icon: 'poweroff.png' },
    ];
    groupB.forEach((it, idx) => {
      const y = py + 558 + idx * 64;
      iconPlacements.push({ file: it.icon, x: px + 34, y: y - 15, size: 28 });
      textItems.push({ text: it.label, x: px + 80, y: y + 7, size: 20, color: '#C9C4D4' });
    });

    if (presetLayout.showDividers) {
      svgParts.push(`<line x1="${px + 28}" y1="${py + ph - 118}" x2="${px + pw - 28}" y2="${py + ph - 118}" stroke="rgba(255,255,255,0.16)" stroke-width="1" />`);
    }
    svgParts.push(`<circle cx="${px + 58}" cy="${py + ph - 60}" r="28" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" stroke-width="1.3" />`);
    iconPlacements.push({ file: 'brand.png', x: px + 44, y: py + ph - 74, size: 28 });
    textItems.push({ text: 'Lucy Workstation', x: px + 104, y: py + ph - 62, size: 19, color: '#FFFFFF' });
    textItems.push({ text: 'GRUB2 · 1920×1080', x: px + 104, y: py + ph - 38, size: 14, color: '#A49EB2' });
  } else if (archetype === 'liquid-pill') {
    // Reference #4 (image_bbef71e0.png): single smoked full-capsule bar + detached circular power orb
    const entries = [
      { label: 'Arch Linux', icon: 'arch.png', w: 268 },
      { label: 'Windows', icon: 'windows.png', w: 222 },
      { label: 'Ubuntu', icon: 'ubuntu.png', w: 204 },
      { label: 'Options', icon: 'settings.png', w: 206 },
      { label: 'Reboot', icon: 'reboot.png', w: 194 },
    ];
    let ex = px + 26;
    const eh = Math.max(66, ph - 28);
    const ey = py + Math.round((ph - eh) / 2);
    svgParts.push(buildActivePillSvg(ex, ey, entries[0].w, eh, rxPill(eh), accentRgb, glow, false));
    entries.forEach((en, idx) => {
      if (ex + en.w <= px + pw - 16) {
        iconPlacements.push({ file: en.icon, x: ex + 24, y: ey + Math.round((eh - 30) / 2), size: 30 });
        textItems.push({ text: en.label, x: ex + 68, y: ey + Math.round(eh / 2) + 7, size: 20, color: idx === 0 ? '#FFFFFF' : '#C9C4D4' });
      }
      ex += en.w + 18;
    });
    if (presetLayout.showPowerBar) {
      const orb = getLiquidOrbRect(presetLayout);
      iconPlacements.push({ file: 'poweroff.png', x: orb.cx - 18, y: orb.cy - 18, size: 36 });
    }
  } else if (archetype === 'mist-frost') {
    // Reference #5 (image_40cc5bdb.png): airy frosted squircle + arc countdown dial + paired white icon-chip capsules
    textItems.push({ text: presetLayout.menuTitle, x: px + 48, y: py + 76, size: 32, color: '#FFFFFF' });
    textItems.push({ text: presetLayout.menuSubtitle, x: px + 48, y: py + 110, size: 17, color: 'rgba(255,255,255,0.82)' });
    // Minimal toggle pill top-right
    svgParts.push(`
      <rect x="${px + pw - 114}" y="${py + 52}" width="64" height="34" rx="17" fill="rgba(255,255,255,0.28)" stroke="rgba(255,255,255,0.45)" stroke-width="1" />
      <circle cx="${px + pw - 67}" cy="${py + 69}" r="13" fill="#FFFFFF" />
    `);
    // Arc timeout dial center
    const cx = px + Math.round(pw / 2);
    const cy = py + 314;
    if (presetLayout.showArcDial) {
      svgParts.push(`
        <path d="M ${cx - 168} ${cy + 16} A 168 168 0 0 1 ${cx + 168} ${cy + 16}" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="5" stroke-linecap="round" />
        <path d="M ${cx - 168} ${cy + 16} A 168 168 0 0 1 ${cx + 12} ${cy - 151}" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" />
        <circle cx="${cx + 12}" cy="${cy - 151}" r="11" fill="${accentHex}" stroke="#FFFFFF" stroke-width="3" />
        <circle cx="${cx}" cy="${cy - 14}" r="66" fill="rgba(255,255,255,0.26)" stroke="rgba(255,255,255,0.52)" stroke-width="1.5" />
      `);
      textItems.push({ text: '5s', x: cx - 26, y: cy + 3, size: 42, color: '#FFFFFF' });
      textItems.push({ text: 'Arch Linux (Default)', x: cx - 104, y: cy + 96, size: 19, color: '#FFFFFF' });
    }
    // Paired capsule buttons at bottom with white circular icon chips
    const btnW = Math.round((pw - 118) / 2);
    const by = py + ph - 122;
    svgParts.push(`
      <rect x="${px + 46}" y="${by}" width="${btnW}" height="76" rx="38" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.42)" stroke-width="1.3" />
      <circle cx="${px + 86}" cy="${by + 38}" r="24" fill="#FFFFFF" />
      <rect x="${px + 72 + btnW}" y="${by}" width="${btnW}" height="76" rx="38" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.42)" stroke-width="1.3" />
      <circle cx="${px + 112 + btnW}" cy="${by + 38}" r="24" fill="#FFFFFF" />
    `);
    textItems.push({ text: 'Reboot', x: px + 124, y: by + 46, size: 21, color: '#FFFFFF' });
    textItems.push({ text: 'Power Off', x: px + 150 + btnW, y: by + 46, size: 21, color: '#FFFFFF' });
  } else if (archetype === 'obsidian-rail' || archetype === 'center-card') {
    iconPlacements.push({ file: 'brand.png', x: px + 40, y: py + 36, size: 32 });
    textItems.push({ text: presetLayout.menuTitle, x: px + 84, y: py + 62, size: 26, color: fgMain });

    const rowH = 60;
    const rowX = px + 30;
    const rowW = pw - 60;
    const gap1 = py + 128;

    svgParts.push(
      buildActivePillSvg(
        rowX,
        gap1,
        rowW,
        rowH,
        rxPill(rowH),
        accentRgb,
        glow,
        presetLayout.showLeftIndicator,
        px + 12
      )
    );

    const groupA = [
      { label: 'Arch Linux', icon: 'arch.png', badge: '' },
      { label: 'Windows Boot Manager', icon: 'windows.png', badge: '' },
    ];
    const groupB = [
      { label: 'Ubuntu', icon: 'ubuntu.png', badge: presetLayout.showBadges ? '3' : '' },
      { label: 'UEFI Firmware', icon: 'gnu-linux.png', badge: '' },
      { label: 'Snapshots', icon: 'folder.png', badge: '' },
      { label: 'Advanced Options', icon: 'analytics.png', badge: '' },
    ];

    let cy = gap1;
    groupA.forEach((item, idx) => {
      iconPlacements.push({ file: item.icon, x: rowX + 20, y: cy + 14, size: 32 });
      textItems.push({ text: item.label, x: rowX + 66, y: cy + 39, size: 21, color: idx === 0 ? '#FFFFFF' : fgSub });
      cy += rowH + 14;
    });
    if (presetLayout.showDividers) {
      svgParts.push(`<line x1="${px + 38}" y1="${cy + 14}" x2="${px + pw - 38}" y2="${cy + 14}" stroke="rgba(255,255,255,0.1)" stroke-width="1" />`);
    }
    cy += 38;
    groupB.forEach((item) => {
      if (cy + rowH < py + ph - 190) {
        iconPlacements.push({ file: item.icon, x: rowX + 20, y: cy + 14, size: 32 });
        textItems.push({ text: item.label, x: rowX + 66, y: cy + 39, size: 21, color: fgSub });
        if (item.badge) {
          svgParts.push(`<rect x="${rowX + rowW - 56}" y="${cy + 16}" width="36" height="28" rx="14" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.18)" stroke-width="1" />`);
          textItems.push({ text: item.badge, x: rowX + rowW - 43, y: cy + 36, size: 15, color: fgMain });
        }
        cy += rowH + 12;
      }
    });
    if (presetLayout.showPowerBar) {
      const powerTop = py + ph - 160;
      if (presetLayout.showDividers) {
        svgParts.push(`<line x1="${px + 38}" y1="${powerTop - 16}" x2="${px + pw - 38}" y2="${powerTop - 16}" stroke="rgba(255,255,255,0.1)" stroke-width="1" />`);
      }
      iconPlacements.push({ file: 'reboot.png', x: rowX + 20, y: powerTop + 14, size: 32 });
      textItems.push({ text: 'Reboot', x: rowX + 66, y: powerTop + 39, size: 20, color: fgMain });
      iconPlacements.push({ file: 'poweroff.png', x: rowX + 20, y: powerTop + 80, size: 32 });
      textItems.push({ text: 'Power Off', x: rowX + 66, y: powerTop + 105, size: 20, color: fgMain });
    }
  } else if (archetype === 'floating-dock') {
    const { dock, panel } = getDockRects(presetLayout);
    iconPlacements.push({ file: 'brand.png', x: dock.x + 30, y: dock.y + 34, size: 32 });
    const dockIcons = ['arch.png', 'windows.png', 'ubuntu.png', 'gnu-linux.png', 'folder.png', 'analytics.png'];
    const rowStep = 74;
    const startY = dock.y + 128;

    svgParts.push(
      buildActivePillSvg(dock.x + 14, startY - 2, 64, 64, 32, accentRgb, glow, presetLayout.showLeftIndicator, dock.x - 12)
    );
    dockIcons.forEach((icon, i) => {
      const y = startY + i * rowStep;
      if (y + 52 < dock.y + dock.height - 150) {
        iconPlacements.push({ file: icon, x: dock.x + 30, y: y + 14, size: 32 });
      }
    });
    if (presetLayout.showPowerBar) {
      iconPlacements.push({ file: 'reboot.png', x: dock.x + 30, y: dock.y + dock.height - 134, size: 30 });
      iconPlacements.push({ file: 'poweroff.png', x: dock.x + 30, y: dock.y + dock.height - 72, size: 30 });
    }

    textItems.push({ text: presetLayout.menuTitle, x: panel.x + 38, y: panel.y + 56, size: 28, color: fgMain });
    textItems.push({ text: presetLayout.menuSubtitle, x: panel.x + 38, y: panel.y + 88, size: 16, color: fgSub });
    const rowH = 60;
    svgParts.push(buildActivePillSvg(panel.x + 28, startY, panel.width - 56, rowH, rxPill(rowH), accentRgb, glow, false));
    ['Arch Linux', 'Windows Boot Manager', 'Ubuntu', 'UEFI Firmware', 'Snapshots', 'Advanced Options'].forEach((lbl, i) => {
      const y = startY + i * rowStep;
      if (y + rowH < panel.y + panel.height - 150) {
        textItems.push({ text: lbl, x: panel.x + 56, y: y + 38, size: 21, color: i === 0 ? '#FFFFFF' : fgSub });
      }
    });
    if (presetLayout.showPowerBar) {
      textItems.push({ text: 'Reboot', x: panel.x + 56, y: panel.y + panel.height - 110, size: 20, color: fgMain });
      textItems.push({ text: 'Power Off', x: panel.x + 56, y: panel.y + panel.height - 48, size: 20, color: fgMain });
    }
  } else if (archetype === 'split-glass') {
    const power = getSplitPowerRect(presetLayout);
    textItems.push({ text: presetLayout.menuTitle, x: px + 48, y: py + 66, size: 30, color: fgMain });
    textItems.push({ text: presetLayout.menuSubtitle, x: px + 48, y: py + 100, size: 17, color: fgSub });
    if (presetLayout.showDividers) {
      svgParts.push(`<line x1="${px + 46}" y1="${py + 124}" x2="${px + pw - 46}" y2="${py + 124}" stroke="rgba(${accentRgb.join(',')},0.55)" stroke-width="1.5" />`);
    }
    svgParts.push(buildActivePillSvg(px + 34, py + 154, pw - 68, 68, rxPill(68), accentRgb, glow, presetLayout.showLeftIndicator, px + 14));
    [
      { label: 'Arch Linux', icon: 'arch.png' },
      { label: 'Windows Boot Manager', icon: 'windows.png' },
      { label: 'Ubuntu', icon: 'ubuntu.png' },
      { label: 'Advanced Options', icon: 'settings.png' },
    ].forEach((it, idx) => {
      const y = py + 154 + idx * 88;
      iconPlacements.push({ file: it.icon, x: px + 58, y: y + 16, size: 34 });
      textItems.push({ text: it.label, x: px + 112, y: y + 42, size: 23, color: idx === 0 ? '#FFFFFF' : fgSub });
    });
    if (presetLayout.showPowerBar) {
      svgParts.push(`<line x1="${power.x + Math.round(power.width / 2)}" y1="${power.y + 18}" x2="${power.x + Math.round(power.width / 2)}" y2="${power.y + power.height - 18}" stroke="rgba(255,255,255,0.14)" stroke-width="1" />`);
      iconPlacements.push({ file: 'reboot.png', x: power.x + 56, y: power.y + 21, size: 32 });
      textItems.push({ text: 'Reboot', x: power.x + 106, y: power.y + 45, size: 21, color: fgMain });
      iconPlacements.push({ file: 'poweroff.png', x: power.x + Math.round(power.width / 2) + 46, y: power.y + 21, size: 32 });
      textItems.push({ text: 'Power Off', x: power.x + Math.round(power.width / 2) + 96, y: power.y + 45, size: 21, color: fgMain });
    }
  } else {
    // minimal-bottom & top-island horizontal strips
    const isTop = archetype === 'top-island';
    const entries = [
      { label: 'Arch Linux', icon: 'arch.png', w: 238 },
      { label: 'Windows', icon: 'windows.png', w: 212 },
      { label: 'Ubuntu', icon: 'ubuntu.png', w: 196 },
      { label: 'Options', icon: 'settings.png', w: 192 },
      { label: 'Reboot', icon: 'reboot.png', w: 184 },
      { label: 'Power Off', icon: 'poweroff.png', w: 210 },
    ];
    let ex = px + 34;
    const eh = isTop ? 72 : 70;
    const ey = isTop ? py + Math.round((ph - eh) / 2) : py + ph - eh - 28;
    if (!isTop) {
      textItems.push({ text: presetLayout.menuTitle, x: px + 42, y: py + 48, size: 22, color: fgMain });
    }
    svgParts.push(buildActivePillSvg(ex, ey, entries[0].w, eh, rxPill(eh), accentRgb, glow, presetLayout.showLeftIndicator, ex - 14));
    entries.forEach((en, idx) => {
      if (ex + en.w <= px + pw - 18) {
        iconPlacements.push({ file: en.icon, x: ex + 22, y: ey + Math.round((eh - 30) / 2), size: 30 });
        textItems.push({ text: en.label, x: ex + 64, y: ey + Math.round(eh / 2) + 7, size: 20, color: idx === 0 ? '#FFFFFF' : fgSub });
      }
      ex += en.w + 16;
    });
  }

  textItems.push({
    text: 'Layout Simulation · 1920×1080',
    x: TARGET_WIDTH - 296,
    y: TARGET_HEIGHT - 28,
    size: 13,
    color: 'rgba(241,239,245,0.6)',
  });

  const chromeSvg = Buffer.from(
    `<svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">${svgParts.join('\n')}</svg>`
  );

  const tmpTextPath = `${outputPath}.txt.tmp.png`;
  const usedRealFont = await renderTextOverlayWithFont(textItems, fontFilePath, tmpTextPath);

  const composites: OverlayOptions[] = [{ input: chromeSvg }];
  for (const ic of iconPlacements) {
    try {
      const buf = await sharp(path.join(iconsDir, ic.file))
        .resize(ic.size, ic.size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer();
      composites.push({ input: buf, left: Math.round(ic.x), top: Math.round(ic.y) });
    } catch {
      // Optional icon skipped
    }
  }
  composites.push({ input: tmpTextPath });

  await sharp(tmpBg).composite(composites).png({ compressionLevel: 6 }).toFile(outputPath);

  await fs.unlink(tmpTextPath).catch(() => {});
  if (!keepTempGlassBgPath) {
    await fs.unlink(tmpBg).catch(() => {});
  }
  return { usedRealFont };
}

export async function generateAllPreviews(opts: {
  glassBgPath: string;
  originalWallpaperPath: string;
  iconsDir: string;
  previewDir: string;
  fontFilePath: string | null;
  fontFamilyName: string;
  palette: SampledPalette;
  layout: GlassLayoutConfig;
}): Promise<{ usedRealFontInPreview: boolean }> {
  const {
    glassBgPath,
    originalWallpaperPath,
    iconsDir,
    previewDir,
    fontFilePath,
    fontFamilyName,
    palette,
    layout,
  } = opts;

  const presetsDir = path.join(previewDir, 'presets');
  await fs.mkdir(presetsDir, { recursive: true });

  const originalPreviewPath = path.join(previewDir, 'wallpaper-original.png');
  await fs.copyFile(originalWallpaperPath, originalPreviewPath);

  // Render the 6 signature reference presets at full 1920x1080 (+ active preset if outside the 6!)
  const signatureIds = new Set([
    'obsidian-rail',
    'floating-dock',
    'top-notch-glow',
    'macos-frosted',
    'liquid-pill',
    'mist-frost',
  ]);
  const toRender = PRESET_LIBRARY.filter((p) => signatureIds.has(p.id) || p.id === layout.presetId);

  let usedRealFontInPreview = false;
  for (const preset of toRender) {
    const out = path.join(presetsDir, `${preset.id}.png`);
    const isActive = preset.id === layout.presetId;
    const presetLayout: GlassLayoutConfig = isActive
      ? { ...layout }
      : {
          ...DEFAULT_LAYOUT,
          ...getPresetDefaults(preset.id),
          selectedFontId: layout.selectedFontId,
          iconStyle: layout.iconStyle,
        };

    const res = await renderSinglePresetPreview({
      presetId: preset.id,
      archetype: presetLayout.archetype,
      baseWallpaper1080Path: originalWallpaperPath,
      iconsDir,
      outputPath: out,
      fontFilePath,
      palette,
      presetLayout,
      keepTempGlassBgPath: isActive ? glassBgPath : undefined,
    });
    if (isActive) {
      usedRealFontInPreview = res.usedRealFont;
    }
  }

  const activeOutPath = path.join(presetsDir, `${layout.presetId}.png`);
  const bootMenuPath = path.join(previewDir, 'boot-menu-preview.png');
  await fs.copyFile(activeOutPath, bootMenuPath);

  // Glass UI Detail macro study (1920x1080)
  const { hex: activeAccentHex } = resolveActiveAccent(palette, layout);
  const cropLeft = Math.max(0, layout.panelX - 44);
  const cropTop = Math.max(0, layout.panelY - 36);
  const cropWidth = Math.min(TARGET_WIDTH - cropLeft, layout.panelWidth + (layout.archetype === 'liquid-pill' ? 190 : 88));
  const cropHeight = Math.min(
    TARGET_HEIGHT - cropTop,
    layout.panelHeight + (layout.archetype === 'split-glass' && layout.showPowerBar ? 154 : 72)
  );
  const zoomed = await sharp(bootMenuPath)
    .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
    .resize(1060, 960, { fit: 'contain', background: { r: 11, g: 10, b: 15, alpha: 1 } })
    .png()
    .toBuffer();

  const detailSvg = Buffer.from(`
    <svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" fill="#0C0B10" />
      <text x="1190" y="132" font-family="DejaVu Sans, sans-serif" font-size="34" font-weight="600" fill="#F5F4F8">Glass UI Detail</text>
      <text x="1190" y="170" font-family="DejaVu Sans, sans-serif" font-size="18" fill="#A6A0B5">Preset: ${escapeXml(layout.presetId)} · Font: ${escapeXml(fontFamilyName)}</text>
      <line x1="1190" y1="202" x2="1840" y2="202" stroke="rgba(255,255,255,0.1)" stroke-width="1" />
      <text x="1190" y="258" font-family="DejaVu Sans Mono, monospace" font-size="13" fill="#7C758C">ARCHETYPE &amp; GEOMETRY</text>
      <text x="1190" y="294" font-family="DejaVu Sans, sans-serif" font-size="22" fill="#F5F4F8">${escapeXml(layout.archetype)} · ${layout.panelWidth}×${layout.panelHeight}</text>
      <text x="1190" y="328" font-family="DejaVu Sans Mono, monospace" font-size="15" fill="#A6A0B5">Origin (${layout.panelX}, ${layout.panelY}) · Radius ${layout.panelRadius}px</text>
      <text x="1190" y="396" font-family="DejaVu Sans Mono, monospace" font-size="13" fill="#7C758C">SURFACE &amp; GLOW</text>
      <text x="1190" y="432" font-family="DejaVu Sans, sans-serif" font-size="20" fill="#F5F4F8">Mode: ${layout.tintMode} · Blur ${layout.blurRadius}px · Tint ${Math.round(layout.tintOpacity * 100)}%</text>
      <text x="1190" y="468" font-family="DejaVu Sans, sans-serif" font-size="20" fill="#F5F4F8">Glow ${Math.round(layout.glowIntensity * 100)}% · Accent ${activeAccentHex}</text>
      <rect x="1190" y="540" width="52" height="52" rx="14" fill="${activeAccentHex}" stroke="rgba(255,255,255,0.22)" stroke-width="1" />
      <text x="1260" y="562" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="600" fill="#F5F4F8">Active Accent</text>
      <text x="1260" y="586" font-family="DejaVu Sans Mono, monospace" font-size="15" fill="#A6A0B5">${activeAccentHex}</text>
      ${palette.swatches
        .slice(0, 4)
        .map(
          (sw, i) => `
          <rect x="1190" y="${634 + i * 62}" width="42" height="42" rx="10" fill="${sw.hex}" stroke="rgba(255,255,255,0.16)" stroke-width="1" />
          <text x="1248" y="${660 + i * 62}" font-family="DejaVu Sans, sans-serif" font-size="17" fill="#F1EFF5">${escapeXml(sw.name)}</text>
          <text x="1810" y="${660 + i * 62}" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="16" fill="#A6A0B5">${sw.hex}</text>
        `
        )
        .join('')}
    </svg>
  `);

  await sharp(detailSvg)
    .composite([{ input: zoomed, left: 60, top: 60 }])
    .png({ compressionLevel: 6 })
    .toFile(path.join(previewDir, 'glass-ui-detail.png'));

  // Overview showcase combining active preset + original wallpaper + 4 signature reference renders
  const smallActive = await sharp(bootMenuPath).resize(1060, 596, { fit: 'cover' }).png().toBuffer();
  const smallOrig = await sharp(originalPreviewPath).resize(680, 382, { fit: 'cover' }).png().toBuffer();
  const sigFour = ['obsidian-rail', 'top-notch-glow', 'macos-frosted', 'mist-frost'];
  const thumbBufs = await Promise.all(
    sigFour.map((id) =>
      sharp(path.join(presetsDir, `${id}.png`)).resize(412, 232, { fit: 'cover' }).png().toBuffer()
    )
  );

  const overviewSvg = Buffer.from(`
    <svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" fill="#0C0B10" />
      <text x="72" y="76" font-family="DejaVu Sans, sans-serif" font-size="36" font-weight="700" fill="#F5F4F8">GRUB Studio — 56-Preset Showcase</text>
      <text x="72" y="112" font-family="DejaVu Sans, sans-serif" font-size="18" fill="#A6A0B5">Active: ${escapeXml(layout.presetId)} · Font: ${escapeXml(fontFamilyName)} · Accent: ${activeAccentHex}</text>
      <line x1="72" y1="136" x2="1848" y2="136" stroke="rgba(255,255,255,0.1)" stroke-width="1" />
      <text x="72" y="168" font-family="DejaVu Sans Mono, monospace" font-size="13" fill="#7C758C">ACTIVE PRESET (1920×1080 SIMULATION)</text>
      <text x="1168" y="168" font-family="DejaVu Sans Mono, monospace" font-size="13" fill="#7C758C">ORIGINAL WALLPAPER</text>
      <text x="72" y="810" font-family="DejaVu Sans Mono, monospace" font-size="13" fill="#7C758C">REFERENCE SIGNATURE STYLES</text>
      ${sigFour
        .map(
          (id, i) =>
            `<text x="${72 + i * 444}" y="1062" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="600" fill="#F1EFF5">${escapeXml(
              PRESET_LIBRARY.find((p) => p.id === id)?.name ?? id
            )}</text>`
        )
        .join('')}
    </svg>
  `);

  await sharp(overviewSvg)
    .composite([
      { input: smallActive, left: 72, top: 184 },
      { input: smallOrig, left: 1168, top: 184 },
      ...thumbBufs.map((buf, i) => ({ input: buf, left: 72 + i * 444, top: 822 })),
    ])
    .png({ compressionLevel: 6 })
    .toFile(path.join(previewDir, 'theme-overview.png'));

  return { usedRealFontInPreview };
}
