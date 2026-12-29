import type { GlassLayoutConfig, PresetArchetype, PresetInfo } from '../types/theme.ts';

export function getArchetypeDefaults(archetype: PresetArchetype): Partial<GlassLayoutConfig> {
  switch (archetype) {
    case 'obsidian-rail':
      return {
        archetype,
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
        pillStyle: 'capsule',
        showLeftIndicator: true,
        showDividers: true,
        showPowerBar: true,
        showTrafficDots: false,
        showTopNotch: false,
        showArcDial: false,
      };
    case 'floating-dock':
      return {
        archetype,
        panelX: 84,
        panelY: 112,
        panelWidth: 560,
        panelHeight: 856,
        panelRadius: 42,
        blurRadius: 24,
        tintOpacity: 0.7,
        borderOpacity: 0.16,
        highlightIntensity: 0.14,
        glowIntensity: 0.78,
        pillStyle: 'capsule',
        showLeftIndicator: true,
        showDividers: true,
        showPowerBar: true,
        showTrafficDots: false,
        showTopNotch: false,
        showArcDial: false,
      };
    case 'top-notch-glow':
      return {
        archetype,
        panelX: 660,
        panelY: 180,
        panelWidth: 600,
        panelHeight: 720,
        panelRadius: 48,
        blurRadius: 26,
        tintOpacity: 0.8,
        borderOpacity: 0.14,
        highlightIntensity: 0.12,
        glowIntensity: 0.9,
        pillStyle: 'capsule',
        showLeftIndicator: false,
        showDividers: false,
        showPowerBar: true,
        showTrafficDots: false,
        showTopNotch: true,
        showArcDial: false,
      };
    case 'macos-frosted':
      return {
        archetype,
        panelX: 112,
        panelY: 96,
        panelWidth: 440,
        panelHeight: 888,
        panelRadius: 22,
        blurRadius: 26,
        tintOpacity: 0.54,
        borderOpacity: 0.24,
        highlightIntensity: 0.22,
        glowIntensity: 0.76,
        pillStyle: 'rounded',
        showLeftIndicator: true,
        showDividers: true,
        showPowerBar: true,
        showTrafficDots: true,
        showTopNotch: false,
        showArcDial: false,
      };
    case 'liquid-pill':
      return {
        archetype,
        panelX: 290,
        panelY: 790,
        panelWidth: 1220,
        panelHeight: 112,
        panelRadius: 56,
        blurRadius: 28,
        tintOpacity: 0.64,
        borderOpacity: 0.26,
        highlightIntensity: 0.28,
        glowIntensity: 0.66,
        pillStyle: 'capsule',
        showLeftIndicator: false,
        showDividers: false,
        showPowerBar: true,
        showTrafficDots: false,
        showTopNotch: false,
        showArcDial: false,
      };
    case 'mist-frost':
      return {
        archetype,
        panelX: 660,
        panelY: 200,
        panelWidth: 600,
        panelHeight: 680,
        panelRadius: 48,
        blurRadius: 34,
        tintOpacity: 0.34,
        borderOpacity: 0.34,
        highlightIntensity: 0.28,
        glowIntensity: 0.56,
        pillStyle: 'capsule',
        showLeftIndicator: false,
        showDividers: false,
        showPowerBar: true,
        showTrafficDots: false,
        showTopNotch: false,
        showArcDial: true,
      };
    case 'split-glass':
      return {
        archetype,
        panelX: 108,
        panelY: 152,
        panelWidth: 680,
        panelHeight: 676,
        panelRadius: 28,
        blurRadius: 22,
        tintOpacity: 0.62,
        borderOpacity: 0.22,
        highlightIntensity: 0.18,
        glowIntensity: 0.6,
        pillStyle: 'rounded',
        showLeftIndicator: true,
        showDividers: true,
        showPowerBar: true,
        showTrafficDots: false,
        showTopNotch: false,
        showArcDial: false,
      };
    case 'minimal-bottom':
      return {
        archetype,
        panelX: 140,
        panelY: 800,
        panelWidth: 1640,
        panelHeight: 196,
        panelRadius: 30,
        blurRadius: 24,
        tintOpacity: 0.7,
        borderOpacity: 0.16,
        highlightIntensity: 0.16,
        glowIntensity: 0.68,
        pillStyle: 'capsule',
        showLeftIndicator: true,
        showDividers: false,
        showPowerBar: true,
        showTrafficDots: false,
        showTopNotch: false,
        showArcDial: false,
      };
    case 'center-card':
      return {
        archetype,
        panelX: 640,
        panelY: 152,
        panelWidth: 640,
        panelHeight: 776,
        panelRadius: 34,
        blurRadius: 26,
        tintOpacity: 0.72,
        borderOpacity: 0.18,
        highlightIntensity: 0.16,
        glowIntensity: 0.74,
        pillStyle: 'capsule',
        showLeftIndicator: true,
        showDividers: true,
        showPowerBar: true,
        showTrafficDots: false,
        showTopNotch: false,
        showArcDial: false,
      };
    case 'top-island':
      return {
        archetype,
        panelX: 300,
        panelY: 64,
        panelWidth: 1320,
        panelHeight: 118,
        panelRadius: 59,
        blurRadius: 28,
        tintOpacity: 0.76,
        borderOpacity: 0.18,
        highlightIntensity: 0.2,
        glowIntensity: 0.72,
        pillStyle: 'capsule',
        showLeftIndicator: false,
        showDividers: false,
        showPowerBar: true,
        showTrafficDots: false,
        showTopNotch: true,
        showArcDial: false,
      };
  }
}

function makePreset(
  id: string,
  name: string,
  tagline: string,
  description: string,
  category: PresetInfo['category'],
  archetype: PresetArchetype,
  accentHex: string,
  tintMode: PresetInfo['tintMode'],
  position: PresetInfo['position'],
  extra?: Partial<PresetInfo> & { overrides?: Partial<GlassLayoutConfig> }
): PresetInfo {
  const { overrides, ...rest } = extra ?? {};
  return {
    id,
    name,
    tagline,
    description,
    category,
    archetype,
    accentHex,
    tintMode,
    position,
    defaultOverrides: {
      ...getArchetypeDefaults(archetype),
      accentHexOverride: accentHex,
      tintMode,
      ...(position === 'right' &&
      (archetype === 'obsidian-rail' ||
        archetype === 'macos-frosted' ||
        archetype === 'floating-dock' ||
        archetype === 'split-glass')
        ? {
            panelX:
              archetype === 'macos-frosted'
                ? 1368
                : archetype === 'split-glass'
                ? 1132
                : archetype === 'floating-dock'
                ? 1276
                : 1328,
          }
        : {}),
      ...overrides,
    },
    ...rest,
  };
}

/**
 * 56 curated GRUB UI presets:
 * - 6 exact reference signatures adapted from all 5 attached screenshots
 * - 50 Pinterest-inspired dark glass, vision frost, liquid pill, squircle, HUD, editorial & palette styles
 */
export const PRESET_LIBRARY: PresetInfo[] = [
  // ── 1. Your 5 Attached Reference Signatures (6 pre-rendered at 1080p) ──
  makePreset(
    'obsidian-rail',
    'Obsidian Rail',
    'Reference #1 · Expanded sidebar',
    'Matte-obsidian rounded sidebar with glowing orchid active capsule, vertical left bar, hairline dividers, and outline icons.',
    'References',
    'obsidian-rail',
    '#B06BFF',
    'obsidian',
    'left',
    {
      previewPath: 'preview/presets/obsidian-rail.png',
      referenceImage: './assets/aistudio/image_ec0df3b0.png',
    }
  ),
  makePreset(
    'floating-dock',
    'Floating Dock',
    'Reference #1 · Compact dock',
    'Narrow full-pill vertical icon dock with glowing circular active ring alongside a sleek floating entry card.',
    'References',
    'floating-dock',
    '#B06BFF',
    'obsidian',
    'left',
    {
      previewPath: 'preview/presets/floating-dock.png',
      referenceImage: './assets/aistudio/image_ec0df3b0.png',
    }
  ),
  makePreset(
    'top-notch-glow',
    'Top Notch Glow',
    'Reference #2 · Violet aura',
    'Super-rounded dark squircle crowned with a glowing top-edge notch beam radiating softly down into the boot menu.',
    'References',
    'top-notch-glow',
    '#8B5CF6',
    'obsidian',
    'center',
    {
      previewPath: 'preview/presets/top-notch-glow.png',
      referenceImage: './assets/aistudio/image_2e30454f.png',
    }
  ),
  makePreset(
    'macos-frosted',
    'macOS Frosted',
    'Reference #3 · Smoked sheet',
    'Tall translucent smoked glass panel with traffic-light dots, crisp left accent tick, right chevrons, and bottom host card.',
    'References',
    'macos-frosted',
    '#EF4444',
    'smoke',
    'left',
    {
      previewPath: 'preview/presets/macos-frosted.png',
      referenceImage: './assets/aistudio/image_27873152.png',
    }
  ),
  makePreset(
    'liquid-pill',
    'Liquid Pill Bar',
    'Reference #4 · Capsule + orb',
    'Ultra-minimal horizontal smoked-glass capsule with luminous rim sheen and a detached circular power orb beside it.',
    'References',
    'liquid-pill',
    '#E5E7EB',
    'obsidian',
    'bottom',
    {
      previewPath: 'preview/presets/liquid-pill.png',
      referenceImage: './assets/aistudio/image_bbef71e0.png',
    }
  ),
  makePreset(
    'mist-frost',
    'Mist Frost Card',
    'Reference #5 · Airy light glass',
    'Soft mist-frosted squircle with luminous halo, arc boot-timeout dial, and paired capsule icon-chip power buttons.',
    'References',
    'mist-frost',
    '#F5F3F7',
    'mist',
    'center',
    {
      previewPath: 'preview/presets/mist-frost.png',
      referenceImage: './assets/aistudio/image_40cc5bdb.png',
    }
  ),

  // ── 2. Dark Glass Rails (8) ──
  makePreset('obsidian-rail-right', 'Obsidian Rail Right', 'Mirrored right sidebar', 'Shifts the signature glowing capsule rail to the right so left-side Lucy artwork leads.', 'Dark Glass Rails', 'obsidian-rail', '#B06BFF', 'obsidian', 'right'),
  makePreset('velvet-plum-rail', 'Velvet Plum Rail', 'Deep plum tint', 'Translucent muted plum rail blended naturally with dark violet wallpaper shadows.', 'Dark Glass Rails', 'obsidian-rail', '#D884F5', 'plum', 'left'),
  makePreset('rose-quartz-rail', 'Rose Quartz Rail', 'Soft blush rim', 'Hairline frosted charcoal rail accented with a subtle muted rose-pink active pill.', 'Dark Glass Rails', 'obsidian-rail', '#E68CB0', 'obsidian', 'left'),
  makePreset('graphite-clean-rail', 'Graphite Clean', 'No glow · pure hairline', 'Restrained monochrome dark-glass rail with crisp white hairline rim and zero color bleed.', 'Dark Glass Rails', 'obsidian-rail', '#E4E4E7', 'mono', 'left', { overrides: { glowIntensity: 0.4 } }),
  makePreset('macos-right-smoke', 'Smoke Sheet Right', 'Right macOS glass', 'Tall smoked vertical glass menu pinned right with subtle crimson edge marker.', 'Dark Glass Rails', 'macos-frosted', '#F43F5E', 'smoke', 'right'),
  makePreset('macos-orchid-sheet', 'Orchid Frosted Sheet', 'Traffic dots + violet', 'Combines the macOS smoked sheet layout with an orchid-purple active edge tick.', 'Dark Glass Rails', 'macos-frosted', '#A855F7', 'smoke', 'left'),
  makePreset('split-plum-glass', 'Split Plum Glass', 'Panel + power bar', 'Classic two-part frosted layout with separated bottom Reboot and Power Off strip.', 'Dark Glass Rails', 'split-glass', '#C084FC', 'plum', 'left'),
  makePreset('split-obsidian-right', 'Split Glass Right', 'Right-anchored split', 'Wide frosted panel and bottom power bar positioned cleanly along the right margin.', 'Dark Glass Rails', 'split-glass', '#D896B8', 'obsidian', 'right'),

  // ── 3. Vision & Mist Frost (8) ──
  makePreset('pearl-mist-dial', 'Pearl Mist Dial', 'Bright airy frost', 'Luminous white-tinted frosted glass squircle inspired by spatial OS widgets.', 'Vision & Mist Frost', 'mist-frost', '#FFFFFF', 'mist', 'center', { overrides: { tintOpacity: 0.3, blurRadius: 36 } }),
  makePreset('lavender-mist-card', 'Lavender Mist', 'Soft violet haze', 'Airy frosted card with delicate lavender rim glow and countdown arc dial.', 'Vision & Mist Frost', 'mist-frost', '#C4B5FD', 'mist', 'center', { overrides: { tintOpacity: 0.34 } }),
  makePreset('rose-frost-widget', 'Rose Frost Widget', 'Warm blush mist', 'Translucent frosted squircle matching warm rose and twilight pink highlights.', 'Vision & Mist Frost', 'mist-frost', '#F5A3C7', 'mist', 'center'),
  makePreset('smoke-halo-dial', 'Smoke Halo Dial', 'Dark visionOS glass', 'Dark smoky dial card fusing the Mist Frost layout with matte obsidian opacity.', 'Vision & Mist Frost', 'mist-frost', '#B06BFF', 'smoke', 'center', { overrides: { tintOpacity: 0.56 } }),
  makePreset('quartz-frost-left', 'Quartz Frost Left', 'Left spatial card', 'Spatial mist-glass squircle anchored left so Lucy remains the right-side centerpiece.', 'Vision & Mist Frost', 'mist-frost', '#E9D5FF', 'mist', 'left', { overrides: { panelX: 112 } }),
  makePreset('silver-veil-card', 'Silver Veil', 'Ultra-soft blur', 'Minimal silver-tinted mist modal with crisp rounded white icon chips.', 'Vision & Mist Frost', 'mist-frost', '#D4D4DC', 'mist', 'center', { overrides: { blurRadius: 40, tintOpacity: 0.28 } }),
  makePreset('plum-haze-sheet', 'Plum Haze Sheet', 'Frosted plum veil', 'Muted plum frosted surface styled with clean translucent macOS glass borders.', 'Vision & Mist Frost', 'macos-frosted', '#C084FC', 'plum', 'left', { overrides: { tintOpacity: 0.42, blurRadius: 32 } }),
  makePreset('opal-whisper', 'Opal Whisper', 'High-key glass rail', 'Light airy frost applied to the full vertical Obsidian Rail geometry.', 'Vision & Mist Frost', 'obsidian-rail', '#F5F3F7', 'mist', 'left', { overrides: { tintOpacity: 0.36, blurRadius: 34 } }),

  // ── 4. Floating Pills & Docks (8) ──
  makePreset('orchid-dock-left', 'Orchid Pill Dock', 'Glowing icon dock', 'Full-capsule vertical dock with vivid violet active icon halo and companion card.', 'Floating Pills & Docks', 'floating-dock', '#A855F7', 'obsidian', 'left'),
  makePreset('rose-dock-right', 'Rose Pill Dock', 'Right icon rail', 'Floating vertical icon dock and label panel mirrored onto the right edge.', 'Floating Pills & Docks', 'floating-dock', '#EC7EA8', 'obsidian', 'right'),
  makePreset('mono-liquid-pill', 'Chrome Liquid Pill', 'Smoked pill bar', 'High-contrast smoked pill dock with metallic specular edge reflection.', 'Floating Pills & Docks', 'liquid-pill', '#F4F4F5', 'smoke', 'bottom', { overrides: { highlightIntensity: 0.32 } }),
  makePreset('plum-liquid-pill', 'Plum Liquid Pill', 'Violet capsule bar', 'Bottom floating capsule bar infused with a muted plum active pill glow.', 'Floating Pills & Docks', 'liquid-pill', '#B06BFF', 'plum', 'bottom'),
  makePreset('rose-liquid-pill', 'Blush Liquid Pill', 'Warm rose sheen', 'Sleek horizontal floating capsule echoing pink-lavender artwork tones.', 'Floating Pills & Docks', 'liquid-pill', '#E88FB4', 'obsidian', 'bottom'),
  makePreset('top-dynamic-island', 'Dynamic Island', 'Top floating notch', 'Pill-shaped obsidian bar suspended from the top center leaving artwork open.', 'Floating Pills & Docks', 'top-island', '#B06BFF', 'obsidian', 'top'),
  makePreset('top-island-mono', 'Silver Top Island', 'Minimal top bar', 'Restrained monochrome top capsule with fine white specular top rim.', 'Floating Pills & Docks', 'top-island', '#E5E7EB', 'smoke', 'top'),
  makePreset('minimal-orchid-strip', 'Orchid Bottom Strip', 'Wide lower bar', 'Edge-to-edge lower frosted strip showcasing maximum vertical Lucy wallpaper.', 'Floating Pills & Docks', 'minimal-bottom', '#A855F7', 'obsidian', 'bottom'),

  // ── 5. Squircle Modals (8) ──
  makePreset('notch-plum-center', 'Notch Plum Modal', 'Top beam squircle', 'Deep plum-obsidian squircle with bright top light strip and circular active glow.', 'Squircle Modals', 'top-notch-glow', '#B06BFF', 'plum', 'center'),
  makePreset('notch-rose-center', 'Notch Rose Modal', 'Rose top aura', 'Super-rounded dark card crowned by a soft rose-pink top edge beam.', 'Squircle Modals', 'top-notch-glow', '#EC7EA8', 'obsidian', 'center'),
  makePreset('notch-lilac-left', 'Notch Lilac Left', 'Left spotlight card', 'Moves the signature glowing top-notch squircle to the left third of the screen.', 'Squircle Modals', 'top-notch-glow', '#A78BFA', 'obsidian', 'left', { overrides: { panelX: 112 } }),
  makePreset('notch-amber-dusk', 'Notch Ember Dusk', 'Warm peach beam', 'Refined warm amber-peach top glow bar over deep matte charcoal glass.', 'Squircle Modals', 'top-notch-glow', '#F2A679', 'obsidian', 'center'),
  makePreset('center-obsidian-modal', 'Center Obsidian', 'Balanced dialog', 'Centered frosted obsidian panel with grouped OS entries and left violet bar.', 'Squircle Modals', 'center-card', '#B06BFF', 'obsidian', 'center'),
  makePreset('center-rose-modal', 'Center Rose Glass', 'Soft rose modal', 'Symmetrical dark-glass center card with warm rose active capsule rim.', 'Squircle Modals', 'center-card', '#E68CB0', 'plum', 'center'),
  makePreset('center-smoke-modal', 'Center Smoke', 'Pure neutral dialog', 'Minimal neutral smoked center card with zero decorative clutter.', 'Squircle Modals', 'center-card', '#E4E4E7', 'smoke', 'center'),
  makePreset('center-soft-lilac', 'Lilac Halo Modal', 'Gentle violet rim', 'Soft lavender glow accent paired with generous 44px squircle corners.', 'Squircle Modals', 'center-card', '#C4B5FD', 'obsidian', 'center', { overrides: { panelRadius: 44 } }),

  // ── 6. Minimal HUD (6) ──
  makePreset('hud-stealth-mono', 'Stealth Mono HUD', 'Zero-color matte', 'Ultra-crisp monochrome matte charcoal layout with sharp 16px corners.', 'Minimal HUD', 'obsidian-rail', '#D4D4DC', 'mono', 'left', { overrides: { panelRadius: 16, pillStyle: 'rounded', glowIntensity: 0.38 } }),
  makePreset('hud-slate-rail', 'Slate Precision', 'Tight technical rail', 'Compact slate glass rail featuring crisp dividers and monospace-ready proportions.', 'Minimal HUD', 'split-glass', '#CBD5E1', 'smoke', 'left', { overrides: { panelRadius: 14, pillStyle: 'rounded', tintOpacity: 0.68 } }),
  makePreset('hud-ember-line', 'Ember Hairline', 'Subtle warm marker', 'Dark matte vertical sheet using a crisp warm ember active tick.', 'Minimal HUD', 'macos-frosted', '#F59E0B', 'obsidian', 'left', { overrides: { showTrafficDots: false, panelRadius: 14 } }),
  makePreset('hud-crimson-deck', 'Crimson Deck', 'Redline indicator', 'Minimal black glass panel with sharp crimson left indicator inspired by pro decks.', 'Minimal HUD', 'obsidian-rail', '#F43F5E', 'mono', 'left', { overrides: { panelRadius: 14, pillStyle: 'rounded' } }),
  makePreset('hud-lower-command', 'Command Bar HUD', 'Low profile strip', 'Compact dark obsidian lower command strip inspired by quick-launcher bars.', 'Minimal HUD', 'liquid-pill', '#A78BFA', 'mono', 'bottom', { overrides: { tintOpacity: 0.82 } }),
  makePreset('hud-top-telemetry', 'Top Reticle Bar', 'Minimal header bar', 'Crisp horizontal top bar leaving the full lower artwork completely clean.', 'Minimal HUD', 'top-island', '#E4E4E7', 'mono', 'top', { overrides: { showTopNotch: false, panelRadius: 20 } }),

  // ── 7. Editorial & Cinema (6) ──
  makePreset('cinema-bottom-plum', 'Cinema Lower Third', 'Widescreen showcase', 'Refined low-profile frosted bar spanning the bottom frame like a film title card.', 'Editorial & Cinema', 'minimal-bottom', '#C084FC', 'plum', 'bottom', { overrides: { panelHeight: 168, panelY: 836 } }),
  makePreset('cinema-bottom-rose', 'Cinema Blush Bar', 'Soft warm strip', 'Minimal wide lower strip tuned to sunset pink and plum shadows.', 'Editorial & Cinema', 'minimal-bottom', '#E68CB0', 'obsidian', 'bottom', { overrides: { panelHeight: 172, panelY: 832 } }),
  makePreset('cinema-bottom-mist', 'Gallery Mat Bar', 'Airy frost strip', 'Light frosted horizontal bar resting cleanly along the lower viewport edge.', 'Editorial & Cinema', 'minimal-bottom', '#F5F3F7', 'mist', 'bottom', { overrides: { tintOpacity: 0.34, blurRadius: 34 } }),
  makePreset('editorial-manifesto', 'Editorial Rail', 'Quiet hairline list', 'Generous spacing, zero badges, and hairline dividers echoing art-book layouts.', 'Editorial & Cinema', 'macos-frosted', '#E4E4E7', 'smoke', 'left', { overrides: { showTrafficDots: false, showBadges: false, tintOpacity: 0.48 } }),
  makePreset('poster-right-dock', 'Poster Right Dock', 'Asymmetric composition', 'Floating right dock framing a full-bleed left portrait or character illustration.', 'Editorial & Cinema', 'floating-dock', '#D896B8', 'smoke', 'right', { overrides: { showBadges: false } }),
  makePreset('theater-top-notch', 'Theater Spotlight', 'Top light vignette', 'Centered cinema glass panel illuminated by a soft lavender top notch glow.', 'Editorial & Cinema', 'top-notch-glow', '#D4BBFF', 'smoke', 'center', { overrides: { tintOpacity: 0.68 } }),

  // ── 8. Signature Palettes (6) ──
  makePreset('pal-lucy-plum', 'Lucy Plum Match', 'Sampled twilight plum', 'Classic Obsidian Rail tuned specifically around deep twilight plum and soft lavender.', 'Signature Palettes', 'obsidian-rail', '#C084FC', 'plum', 'left'),
  makePreset('pal-neon-orchid', 'Electric Orchid', 'Vivid violet halo', 'High-clarity dark matte glass paired with crisp orchid-violet active bloom.', 'Signature Palettes', 'top-notch-glow', '#A855F7', 'obsidian', 'center', { overrides: { glowIntensity: 0.96 } }),
  makePreset('pal-muted-rose', 'Muted Rose Dusk', 'Restrained blush', 'Dusty rose accent harmonized with translucent dark charcoal glass.', 'Signature Palettes', 'split-glass', '#E292B6', 'plum', 'left'),
  makePreset('pal-sage-mist', 'Misty Sage', 'Calm botanical tint', 'Subtle muted sage-neutral accent over cool smoked glass.', 'Signature Palettes', 'mist-frost', '#A7C4B5', 'smoke', 'center', { overrides: { tintOpacity: 0.48 } }),
  makePreset('pal-amber-gold', 'Champagne Dusk', 'Warm gold hairline', 'Quiet champagne-gold accent gleam against deep velvet obsidian.', 'Signature Palettes', 'liquid-pill', '#E5C07B', 'obsidian', 'bottom'),
  makePreset('pal-pure-obsidian', 'Pure Obsidian', 'Timeless monochrome', 'Zero-saturation black glass with crisp white edge lighting for any wallpaper.', 'Signature Palettes', 'obsidian-rail', '#FFFFFF', 'mono', 'left', { overrides: { glowIntensity: 0.46 } }),
];

export const PRESET_CATEGORIES: Array<'All' | PresetInfo['category']> = [
  'All',
  'References',
  'Dark Glass Rails',
  'Vision & Mist Frost',
  'Floating Pills & Docks',
  'Squircle Modals',
  'Minimal HUD',
  'Editorial & Cinema',
  'Signature Palettes',
];

export function findPresetById(id: string): PresetInfo | undefined {
  return PRESET_LIBRARY.find((p) => p.id === id);
}
