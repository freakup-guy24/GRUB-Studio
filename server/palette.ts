import sharp from 'sharp';
import type { PaletteColor, SampledPalette } from '../src/types/theme.ts';

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360 / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, hn) * 255),
    Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  ];
}

function relativeLuminance(r: number, g: number, b: number): number {
  const chan = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

export function contrastRatio(
  a: [number, number, number],
  b: [number, number, number]
): number {
  const la = relativeLuminance(a[0], a[1], a[2]);
  const lb = relativeLuminance(b[0], b[1], b[2]);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

function blendOver(
  fg: [number, number, number],
  alpha: number,
  bg: [number, number, number]
): [number, number, number] {
  return [
    Math.round(fg[0] * alpha + bg[0] * (1 - alpha)),
    Math.round(fg[1] * alpha + bg[1] * (1 - alpha)),
    Math.round(fg[2] * alpha + bg[2] * (1 - alpha)),
  ];
}

function makeColor(
  role: string,
  name: string,
  rgb: [number, number, number],
  alpha: number,
  usage: string,
  contrastBg?: [number, number, number]
): PaletteColor {
  const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
  const rgba = `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${Number(alpha.toFixed(2))})`;
  return {
    role,
    name,
    hex,
    rgba,
    rgb: [Math.round(rgb[0]), Math.round(rgb[1]), Math.round(rgb[2])],
    usage,
    contrastVsText: contrastBg
      ? `${contrastRatio(rgb, contrastBg).toFixed(1)}:1`
      : undefined,
  };
}

interface ColorBucket {
  count: number;
  rSum: number;
  gSum: number;
  bSum: number;
}

export async function samplePaletteFromWallpaper(
  imagePath: string
): Promise<SampledPalette> {
  const { data, info } = await sharp(imagePath)
    .resize(240, 135, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const buckets = new Map<string, ColorBucket>();
  const totalPixels = info.width * info.height;

  for (let i = 0; i < data.length; i += 3) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const qr = Math.round(r / 16) * 16;
    const qg = Math.round(g / 16) * 16;
    const qb = Math.round(b / 16) * 16;
    const key = `${qr},${qg},${qb}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count++;
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
    } else {
      buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
    }
  }

  const clusters = Array.from(buckets.values())
    .map((b) => {
      const rgb: [number, number, number] = [
        b.rSum / b.count,
        b.gSum / b.count,
        b.bSum / b.count,
      ];
      const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
      return {
        rgb,
        h,
        s,
        l,
        ratio: b.count / totalPixels,
        count: b.count,
      };
    })
    .sort((a, b) => b.count - a.count);

  const avgR = clusters.reduce((acc, c) => acc + c.rgb[0] * c.ratio, 0);
  const avgG = clusters.reduce((acc, c) => acc + c.rgb[1] * c.ratio, 0);
  const avgB = clusters.reduce((acc, c) => acc + c.rgb[2] * c.ratio, 0);
  const [avgH] = rgbToHsl(avgR, avgG, avgB);

  // Dark translucent charcoal derived from actual shadow pixels
  const darkClusters = clusters.filter((c) => c.l < 0.24 && c.l > 0.02);
  const dominantDark = darkClusters[0] ?? clusters[0];
  const [darkH, darkS] = dominantDark
    ? [dominantDark.h, Math.min(0.24, dominantDark.s * 0.65)]
    : [avgH, 0.14];
  const charcoalRgb = hslToRgb(darkH, darkS, 0.09);

  // Midtone muted ambient tone (plum / lavender / rose / warm slate from artwork)
  const midClusters = clusters.filter((c) => c.l >= 0.14 && c.l <= 0.56);
  const bestMid =
    midClusters.find((c) => c.s >= 0.12 && (c.h >= 245 || c.h <= 45)) ??
    midClusters[0] ??
    clusters[Math.min(1, clusters.length - 1)];
  const mutedPlumRgb = bestMid
    ? hslToRgb(bestMid.h, Math.min(0.32, Math.max(0.12, bestMid.s * 0.72)), 0.22)
    : hslToRgb(290, 0.2, 0.22);

  // Primary wallpaper-matched accent — explicitly avoid defaulting to harsh cyan/blue
  // unless the artwork strictly contains only blue hues.
  const chromaticNonCyan = clusters.filter(
    (c) =>
      c.s >= 0.16 &&
      c.l >= 0.26 &&
      c.l <= 0.84 &&
      c.ratio >= 0.002 &&
      !(c.h >= 165 && c.h <= 228)
  );
  const chromaticAny = clusters.filter(
    (c) => c.s >= 0.14 && c.l >= 0.24 && c.l <= 0.85 && c.ratio >= 0.002
  );
  const accentSource = (chromaticNonCyan.length > 0 ? chromaticNonCyan : chromaticAny)
    .map((c) => ({
      ...c,
      score:
        c.s * 1.4 * Math.pow(c.ratio, 0.35) * (1 - Math.abs(c.l - 0.62) * 0.7),
    }))
    .sort((a, b) => b.score - a.score)[0];

  const accentRgb: [number, number, number] = accentSource
    ? hslToRgb(
        accentSource.h,
        Math.min(0.58, Math.max(0.24, accentSource.s * 0.88)),
        Math.min(0.76, Math.max(0.58, accentSource.l))
      )
    : hslToRgb(avgH, 0.28, 0.72);

  const [accH, accS] = rgbToHsl(accentRgb[0], accentRgb[1], accentRgb[2]);
  const accentSoftRgb = hslToRgb(accH, Math.max(0.16, accS * 0.52), 0.82);

  // Subtle neutral highlight matching artwork temperature
  const highlightRgb = hslToRgb(accH, Math.min(0.18, accS * 0.3), 0.94);

  // Effective frosted surface for WCAG text contrast calculation
  const panelSurface = blendOver(charcoalRgb, 0.66, [
    Math.round(avgR),
    Math.round(avgG),
    Math.round(avgB),
  ]);

  const textPrimaryRgb: [number, number, number] = hslToRgb(
    accH,
    0.08,
    0.95
  );
  const textSecondaryRgb: [number, number, number] = hslToRgb(
    accH,
    0.1,
    0.78
  );
  const textMutedRgb: [number, number, number] = hslToRgb(accH, 0.09, 0.62);

  const selectionRgb = blendOver(accentRgb, 0.42, mutedPlumRgb);
  const borderRgb = hslToRgb(accH, Math.min(0.24, accS * 0.42), 0.88);

  const dominant = makeColor(
    'dominant',
    'Wallpaper Base',
    dominantDark ? dominantDark.rgb : charcoalRgb,
    1,
    'Primary ambient shadow sample extracted directly from the original Lucy wallpaper.'
  );
  const charcoal = makeColor(
    'charcoal',
    'Translucent Charcoal',
    charcoalRgb,
    0.58,
    'Frosted glass main menu panel tint for crisp contrast over detailed artwork.',
    textPrimaryRgb
  );
  const mutedPlum = makeColor(
    'mutedPlum',
    'Muted Surface Tint',
    mutedPlumRgb,
    0.34,
    'Secondary ambient wash blending panel edges harmoniously into the wallpaper.',
    textPrimaryRgb
  );
  const accentPrimary = makeColor(
    'accentPrimary',
    'Wallpaper Accent',
    accentRgb,
    1,
    'Restrained focal highlight for selected indicator, progress bar, and header rule.',
    panelSurface
  );
  const accentSoft = makeColor(
    'accentSoft',
    'Soft Tint Highlight',
    accentSoftRgb,
    0.85,
    'Subtitle accent and subtle reflection tone sampled from wallpaper mid-highlights.',
    panelSurface
  );
  const highlight = makeColor(
    'highlight',
    'Specular Edge',
    highlightRgb,
    0.32,
    'Fine 1px upper glass edge reflection and hairline divider illumination.'
  );
  const borderGlass = makeColor(
    'borderGlass',
    'Glass Border',
    borderRgb,
    0.26,
    'Perimeter glass rim separating panel geometry without harsh neon outlines.'
  );
  const textPrimary = makeColor(
    'textPrimary',
    'Menu Primary Text',
    textPrimaryRgb,
    1,
    'Active boot menu labels, header title, and focused entry text.',
    panelSurface
  );
  const textSecondary = makeColor(
    'textSecondary',
    'Menu Secondary Text',
    textSecondaryRgb,
    0.9,
    'Inactive boot entries and descriptive menu subtitle.',
    panelSurface
  );
  const textMuted = makeColor(
    'textMuted',
    'Subtle Metadata',
    textMutedRgb,
    0.76,
    'Keybinding hints, separators, and secondary notes.',
    panelSurface
  );
  const selectionFill = makeColor(
    'selectionFill',
    'Selection Fill',
    selectionRgb,
    0.38,
    'Translucent frosted bar behind the currently highlighted GRUB boot entry.',
    textPrimaryRgb
  );
  const selectionBorder = makeColor(
    'selectionBorder',
    'Selection Rim',
    accentSoftRgb,
    0.45,
    'Delicate inner border outlining the active selection highlight.'
  );

  const hueDescribe = (hue: number) => {
    if (hue >= 325 || hue < 20) return 'muted rose-pink';
    if (hue >= 20 && hue < 50) return 'warm amber-peach';
    if (hue >= 50 && hue < 155) return 'restrained sage-neutral';
    if (hue >= 155 && hue < 210) return 'cool slate-mist';
    if (hue >= 210 && hue < 265) return 'twilight indigo-slate';
    return 'muted plum-lavender';
  };

  const paletteSummary = `Sampled ${hueDescribe(accH)} accent (${accentPrimary.hex}) paired with translucent charcoal (${charcoal.hex}) and muted surface tint (${mutedPlum.hex}) directly from the original wallpaper.`;

  return {
    dominant,
    charcoal,
    mutedPlum,
    accentPrimary,
    accentSoft,
    highlight,
    borderGlass,
    textPrimary,
    textSecondary,
    textMuted,
    selectionFill,
    selectionBorder,
    swatches: [
      charcoal,
      mutedPlum,
      accentPrimary,
      accentSoft,
      selectionFill,
      textPrimary,
      textSecondary,
      borderGlass,
    ],
    paletteSummary,
  };
}
