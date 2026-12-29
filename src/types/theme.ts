export type AssetCategory =
  | 'wallpaper'
  | 'glass_reference'
  | 'font_source'
  | 'font_license'
  | 'grub_theme'
  | 'icon'
  | 'selection'
  | 'script'
  | 'documentation'
  | 'image_other'
  | 'other';

export type PresetArchetype =
  | 'obsidian-rail'
  | 'floating-dock'
  | 'top-notch-glow'
  | 'macos-frosted'
  | 'liquid-pill'
  | 'mist-frost'
  | 'split-glass'
  | 'minimal-bottom'
  | 'center-card'
  | 'top-island';

export type UiPresetId = string;

export type PresetCategory =
  | 'References'
  | 'Dark Glass Rails'
  | 'Vision & Mist Frost'
  | 'Floating Pills & Docks'
  | 'Squircle Modals'
  | 'Minimal HUD'
  | 'Editorial & Cinema'
  | 'Signature Palettes';

export interface PresetInfo {
  id: UiPresetId;
  name: string;
  tagline: string;
  description: string;
  category: PresetCategory;
  archetype: PresetArchetype;
  accentHex: string;
  tintMode: 'obsidian' | 'smoke' | 'mist' | 'plum' | 'mono';
  position: 'left' | 'right' | 'center' | 'bottom' | 'top';
  previewPath?: string;
  referenceImage?: string;
  defaultOverrides?: Partial<GlassLayoutConfig>;
}

export interface FontOption {
  id: string;
  name: string;
  filename: string;
  source: 'assets.zip' | 'fonts.zip' | 'upload' | 'system';
  relPath?: string;
}

export interface InventoryItem {
  id: string;
  originalPath: string;
  filename: string;
  extension: string;
  sizeBytes: number;
  mimeType: string;
  category: AssetCategory;
  width?: number;
  height?: number;
  intendedUse: string;
  destinationPath: string;
  preserved: boolean;
  isPrimaryWallpaper?: boolean;
  isPrimaryGlassRef?: boolean;
}

export interface PaletteColor {
  role: string;
  name: string;
  hex: string;
  rgba: string;
  rgb: [number, number, number];
  usage: string;
  contrastVsText?: string;
}

export interface SampledPalette {
  dominant: PaletteColor;
  charcoal: PaletteColor;
  mutedPlum: PaletteColor;
  accentPrimary: PaletteColor;
  accentSoft: PaletteColor;
  highlight: PaletteColor;
  borderGlass: PaletteColor;
  textPrimary: PaletteColor;
  textSecondary: PaletteColor;
  textMuted: PaletteColor;
  selectionFill: PaletteColor;
  selectionBorder: PaletteColor;
  swatches: PaletteColor[];
  paletteSummary: string;
}

export interface GlassLayoutConfig {
  presetId: UiPresetId;
  archetype: PresetArchetype;
  tintMode: 'obsidian' | 'smoke' | 'mist' | 'plum' | 'mono';
  selectedFontId: string | null;
  accentHexOverride: string | null;
  textHexOverride: string | null;
  panelX: number;
  panelY: number;
  panelWidth: number;
  panelHeight: number;
  panelRadius: number;
  blurRadius: number;
  tintOpacity: number;
  borderOpacity: number;
  highlightIntensity: number;
  glowIntensity: number;
  // Background image tweaks
  bgFit: 'cover' | 'contain' | 'fill';
  bgBrightness: number;
  bgSaturation: number;
  bgContrast: number;
  bgDim: number;
  bgBlur: number;
  bgVignette: number;
  // Menu & typography tweaks
  itemFontSize: number;
  selectedFontSize: number;
  itemHeight: number;
  itemSpacing: number;
  itemPadding: number;
  iconSize: number;
  bootTimeoutSec: number;
  showScrollbar: boolean;
  showProgressBar: boolean;
  showTimeoutLabel: boolean;
  showFooterHint: boolean;
  // Chrome details
  showPowerBar: boolean;
  showLeftIndicator: boolean;
  showDividers: boolean;
  showBadges: boolean;
  showTrafficDots: boolean;
  showTopNotch: boolean;
  showArcDial: boolean;
  pillStyle: 'capsule' | 'rounded' | 'sharp';
  iconStyle: 'outline' | 'original';
  // Text labels
  menuTitle: string;
  menuSubtitle: string;
  footerHint: string;
  targetResolution: '1920x1080' | '2560x1440' | '1280x720' | '3840x2160';
  themeSlug: string;
}

export interface ValidationCheck {
  id: string;
  category: 'verified' | 'warning' | 'environment' | 'grub_required';
  label: string;
  detail: string;
  status: 'pass' | 'warn' | 'fail' | 'manual';
}

export interface RepoFileEntry {
  path: string;
  sizeBytes: number;
  kind: 'text' | 'image' | 'font' | 'binary';
  isExecutable?: boolean;
}

export interface BuildSessionSummary {
  sessionId: string;
  sessionKey?: string;
  sourceKind: 'template' | 'upload-image' | 'upload-zip' | 'google-drive';
  activeTemplateWallpaperId: string | null;
  driveFileName: string;
  driveFileId: string;
  fontsZipName: string | null;
  fontsZipFileCount: number;
  availableFonts: FontOption[];
  presets: PresetInfo[];
  archiveSizeBytes: number;
  extractedFileCount: number;
  builtAt: string;
  primaryWallpaper: InventoryItem | null;
  glassReference: InventoryItem | null;
  fontFiles: InventoryItem[];
  fontFamilyName: string;
  fontLicenseFiles: InventoryItem[];
  hasGrubMkfont: boolean;
  pf2GeneratedCount: number;
  pf2Sizes: number[];
  palette: SampledPalette;
  layout: GlassLayoutConfig;
  inventory: InventoryItem[];
  repoFiles: RepoFileEntry[];
  previews: {
    bootMenu: string;
    glassDetail: string;
    themeOverview: string;
    wallpaperOriginal: string;
    glassBackground: string;
    glassReference: string | null;
  };
  archives: {
    fullRepoName: string;
    fullRepoSizeBytes: number;
    releaseName: string;
    releaseSizeBytes: number;
  };
  validation: ValidationCheck[];
  dryRunOutput: string;
  environmentNotes: string[];
}

export interface DriveFileCandidate {
  id: string;
  name: string;
  size?: string;
  mimeType: string;
  modifiedTime?: string;
  parents?: string[];
  webViewLink?: string;
}
