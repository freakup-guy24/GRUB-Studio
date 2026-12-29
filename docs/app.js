(function () {
  'use strict';

  const TARGET_W = 1920;
  const TARGET_H = 1080;
  const WALLPAPERS = window.GRUB_STUDIO_WALLPAPERS || [];
  const PRESETS = window.GRUB_STUDIO_PRESETS || [];
  const CATEGORIES = window.GRUB_STUDIO_CATEGORIES || ['All'];

  const FONT_STACKS = {
    circuit: '"Chakra Petch", "Plus Jakarta Sans", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
    sans: '"Plus Jakarta Sans", system-ui, sans-serif',
  };

  const SAMPLE_ENTRIES = [
    { label: 'Arch Linux', sub: 'linux-zen 6.12', icon: 'arch' },
    { label: 'Windows 11', sub: 'Boot Manager', icon: 'windows' },
    { label: 'Ubuntu LTS', sub: 'kernel 6.8', icon: 'ubuntu', badge: '2' },
    { label: 'UEFI Firmware', sub: 'BIOS Setup', icon: 'uefi' },
    { label: 'Memory Test', sub: 'Memtest86+', icon: 'memtest' },
  ];

  const DEFAULT_CONFIG = {
    presetId: 'obsidian-rail',
    archetype: 'obsidian-rail',
    tintMode: 'obsidian',
    fontKey: 'circuit',
    accentHexOverride: '#B06BFF',
    textHexOverride: '#F5F5F8',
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
    bgContrast: 1,
    bgSaturation: 1,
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
    menuTitle: 'GRUB Studio',
    menuSubtitle: 'System Select',
    footerHint: 'Up / Down: Select    Enter: Boot    E: Edit Parameters    C: GRUB Console',
    targetResolution: '1920x1080',
    themeSlug: 'grub-studio-theme',
  };

  const state = {
    view: 'home',
    activeTab: 'studio',
    activeWallpaperId: WALLPAPERS[0]?.id || null,
    activeWallpaperUrl: WALLPAPERS[0]?.url || '',
    activeWallpaperName: WALLPAPERS[0]?.fileName || 'obsidian-silk.jpg',
    wallpaperImg: null,
    wallpaperBlob: null,
    customFonts: [], // { key, label, fileName, cssFamily, buffer }
    extraZipFiles: [], // { path, data }
    palette: {
      charcoal: [16, 15, 22],
      mutedPlum: [52, 34, 68],
      dominant: [44, 38, 56],
      accent: [176, 107, 255],
      textPrimary: [245, 245, 248],
      swatches: ['#100F16', '#342244', '#B06BFF', '#E292B6', '#F5F5F8'],
    },
    config: Object.assign({}, DEFAULT_CONFIG),
    showMockMenu: true,
    presetCategory: 'All',
    presetSearch: '',
    activeFilePath: 'theme/theme.txt',
    renderQueued: false,
    toastTimer: null,
  };

  // ── Utility helpers ──
  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  function hexToRgb(hex) {
    const clean = String(hex || '').replace('#', '').trim();
    const full =
      clean.length === 3
        ? clean.split('').map((c) => c + c).join('')
        : clean.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16);
    if (!Number.isFinite(n)) return [176, 107, 255];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHex(rgb) {
    return (
      '#' +
      rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase()
    );
  }

  function rgba(rgb, a) {
    return `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${a})`;
  }

  function sanitizeSlug(raw) {
    return (
      String(raw || '')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'grub-studio-theme'
    );
  }

  function sanitizeGrubText(raw) {
    return String(raw || '').replace(/["\\\r\n]/g, ' ').trim();
  }

  function isSafeZipPath(p) {
    const norm = String(p || '').replace(/\\/g, '/').trim();
    if (!norm || norm.startsWith('/') || /^[a-zA-Z]:/.test(norm)) return false;
    if (norm.includes('__MACOSX/')) return false;
    return norm.split('/').every((seg) => seg !== '..' && seg !== '.' && !seg.includes('\0'));
  }

  function getActiveFontFamily() {
    const custom = state.customFonts.find((f) => f.key === state.config.fontKey);
    if (custom) return custom.cssFamily;
    return FONT_STACKS[state.config.fontKey] || FONT_STACKS.circuit;
  }

  function getActiveFontName() {
    const custom = state.customFonts.find((f) => f.key === state.config.fontKey);
    if (custom) return custom.label;
    if (state.config.fontKey === 'mono') return 'JetBrains Mono';
    if (state.config.fontKey === 'sans') return 'Plus Jakarta Sans';
    return 'Chakra Petch';
  }

  function getTintBaseRgb(tintMode) {
    if (tintMode === 'mist') return [228, 226, 234];
    if (tintMode === 'smoke') return [28, 28, 34];
    if (tintMode === 'plum') {
      const p = state.palette.mutedPlum;
      return [Math.round(p[0] * 0.72 + 12), Math.round(p[1] * 0.62 + 8), Math.round(p[2] * 0.78 + 16)];
    }
    if (tintMode === 'mono') return [13, 13, 16];
    const c = state.palette.charcoal;
    return [Math.round(c[0] * 0.6 + 10), Math.round(c[1] * 0.6 + 9), Math.round(c[2] * 0.6 + 13)];
  }

  function pillRadius(h, style) {
    if (style === 'sharp') return 4;
    if (style === 'rounded') return 12;
    return Math.round(h / 2);
  }

  // ── Palette Sampling ──
  function samplePalette(img) {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    let dSum = [0, 0, 0], dCnt = 0;
    let pSum = [0, 0, 0], pCnt = 0;
    let aSum = [0, 0, 0], aCnt = 0;
    let best = [176, 107, 255], bestScore = -1;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      aSum[0] += r; aSum[1] += g; aSum[2] += b; aCnt++;
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;

      if (lum < 0.26) { dSum[0] += r; dSum[1] += g; dSum[2] += b; dCnt++; }
      if (lum > 0.1 && lum < 0.6 && sat > 0.14) { pSum[0] += r; pSum[1] += g; pSum[2] += b; pCnt++; }
      const score = sat * (1 - Math.abs(lum - 0.56));
      if (score > bestScore && sat > 0.2 && lum > 0.22 && lum < 0.85) {
        bestScore = score;
        best = [r, g, b];
      }
    }

    state.palette.charcoal = dCnt > 8
      ? [Math.max(10, Math.min(28, dSum[0] / dCnt)), Math.max(10, Math.min(26, dSum[1] / dCnt)), Math.max(12, Math.min(34, dSum[2] / dCnt))]
      : [16, 15, 22];
    state.palette.mutedPlum = pCnt > 8
      ? [Math.max(28, Math.min(96, (pSum[0] / pCnt) * 0.72)), Math.max(22, Math.min(72, (pSum[1] / pCnt) * 0.66)), Math.max(34, Math.min(112, (pSum[2] / pCnt) * 0.8))]
      : [52, 34, 68];
    state.palette.dominant = aCnt > 0 ? [aSum[0] / aCnt, aSum[1] / aCnt, aSum[2] / aCnt] : [44, 38, 56];
    state.palette.accent = best;
    state.palette.swatches = [
      rgbToHex(state.palette.charcoal),
      rgbToHex(state.palette.mutedPlum),
      rgbToHex(state.palette.dominant),
      rgbToHex(best),
      '#F5F5F8',
    ];
    renderSwatches();
  }

  function renderSwatches() {
    const row = $('palette-swatches');
    if (!row) return;
    row.innerHTML = '';
    state.palette.swatches.forEach((hex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch';
      btn.style.backgroundColor = hex;
      btn.title = `Use ${hex} as accent glow`;
      btn.addEventListener('click', () => {
        state.config.accentHexOverride = hex;
        $('ctrl-accent').value = hex;
        document.documentElement.style.setProperty('--accent', hex);
        scheduleRender();
        showToast(`Accent set to ${hex}`);
      });
      row.appendChild(btn);
    });
  }

  // ── Image & Font loading ──
  function loadImageFromUrl(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load wallpaper image.'));
      img.src = url;
    });
  }

  async function selectTemplateWallpaper(id, openStudioAfter) {
    const tpl = WALLPAPERS.find((w) => w.id === id);
    if (!tpl) return;
    try {
      const img = await loadImageFromUrl(tpl.url);
      state.activeWallpaperId = tpl.id;
      state.activeWallpaperUrl = tpl.url;
      state.activeWallpaperName = tpl.fileName;
      state.wallpaperImg = img;
      state.wallpaperBlob = null;
      fetch(tpl.url).then((r) => r.blob()).then((b) => { state.wallpaperBlob = b; }).catch(() => {});
      samplePalette(img);
      state.config.tintMode = tpl.suggestedTint;
      state.config.accentHexOverride = tpl.suggestedAccent;
      document.documentElement.style.setProperty('--accent', tpl.suggestedAccent);
      syncControlsFromConfig();
      renderWallpaperGrids();
      renderPresetGrid();
      if (openStudioAfter) openStudio('studio');
      scheduleRender();
      showToast(`Loaded ${tpl.name}`);
    } catch (err) {
      showToast(err.message || 'Failed to load wallpaper.');
    }
  }

  async function handleImageUpload(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImageFromUrl(url);
      state.activeWallpaperId = null;
      state.activeWallpaperUrl = url;
      state.activeWallpaperName = file.name;
      state.wallpaperImg = img;
      state.wallpaperBlob = file;
      samplePalette(img);
      state.config.accentHexOverride = rgbToHex(state.palette.accent);
      syncControlsFromConfig();
      renderWallpaperGrids();
      renderPresetGrid();
      openStudio('studio');
      scheduleRender();
      showToast(`Loaded ${file.name}`);
    } catch (err) {
      URL.revokeObjectURL(url);
      showToast('Could not read that image file.');
    }
  }

  async function registerFontBuffer(fileName, buffer) {
    const label = fileName.replace(/\.(ttf|otf|woff2?|pf2)$/i, '').replace(/[-_]+/g, ' ').trim();
    const key = 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 999);
    let cssFamily = FONT_STACKS.circuit;
    if (typeof FontFace !== 'undefined' && /\.(ttf|otf|woff2?)$/i.test(fileName)) {
      const fam = 'GrubCustom_' + key;
      try {
        const face = new FontFace(fam, buffer.slice(0));
        await face.load();
        document.fonts.add(face);
        cssFamily = `"${fam}", "Chakra Petch", sans-serif`;
        document.documentElement.style.setProperty('--font-display', cssFamily);
      } catch (e) {
        console.warn('FontFace load skipped:', e);
      }
    }
    const entry = { key, label, fileName, cssFamily, buffer };
    state.customFonts.push(entry);
    const sel = $('ctrl-font');
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = `${label} (Uploaded)`;
    sel.appendChild(opt);
    state.config.fontKey = key;
    sel.value = key;
    scheduleRender();
    showToast(`Font loaded: ${label}`);
  }

  async function handleFontUpload(file) {
    const buf = await file.arrayBuffer();
    await registerFontBuffer(file.name, buf);
  }

  async function handleZipUpload(file) {
    if (typeof window.JSZip === 'undefined') {
      showToast('ZIP library is still loading. Try again in a moment.');
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      const zip = await window.JSZip.loadAsync(buf);
      let loadedWall = false;
      let loadedFonts = 0;
      state.extraZipFiles = [];

      for (const [entryPath, obj] of Object.entries(zip.files)) {
        if (obj.dir || !isSafeZipPath(entryPath)) continue;
        const name = entryPath.split('/').pop() || entryPath;
        const lower = name.toLowerCase();
        if (/\.(png|jpe?g|webp|gif|bmp)$/i.test(lower)) {
          if (!loadedWall || /wall|bg|back|lucy|1920|hero|main/.test(lower)) {
            const blob = await obj.async('blob');
            const url = URL.createObjectURL(blob);
            const img = await loadImageFromUrl(url);
            state.activeWallpaperId = null;
            state.activeWallpaperUrl = url;
            state.activeWallpaperName = name;
            state.wallpaperImg = img;
            state.wallpaperBlob = blob;
            samplePalette(img);
            loadedWall = true;
          } else {
            state.extraZipFiles.push({ path: entryPath, data: await obj.async('arraybuffer') });
          }
        } else if (/\.(ttf|otf|woff2?|pf2)$/i.test(lower)) {
          await registerFontBuffer(name, await obj.async('arraybuffer'));
          loadedFonts++;
        } else {
          state.extraZipFiles.push({ path: entryPath, data: await obj.async('arraybuffer') });
        }
      }

      if (!loadedWall && !state.wallpaperImg) {
        await selectTemplateWallpaper(WALLPAPERS[0].id, false);
      }
      renderWallpaperGrids();
      renderPresetGrid();
      openStudio('studio');
      scheduleRender();
      showToast(`Imported ${file.name} (${loadedFonts} font${loadedFonts === 1 ? '' : 's'})`);
    } catch (err) {
      showToast('Failed to read ZIP archive.');
    }
  }

  // ── Canvas Rendering Engine (all 10 archetypes) ──
  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawIcon(ctx, kind, cx, cy, sz, color) {
    const s = sz * 0.42;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1.6, sz * 0.075);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (kind === 'arch') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s * 0.9, cy + s * 0.9);
      ctx.lineTo(cx + s * 0.25, cy + s * 0.58);
      ctx.quadraticCurveTo(cx, cy + s * 0.15, cx - s * 0.25, cy + s * 0.58);
      ctx.lineTo(cx - s * 0.9, cy + s * 0.9);
      ctx.closePath();
      ctx.stroke();
    } else if (kind === 'windows') {
      const g = s * 0.18, cell = s * 0.72;
      ctx.strokeRect(cx - cell - g / 2, cy - cell - g / 2, cell, cell);
      ctx.strokeRect(cx + g / 2, cy - cell - g / 2, cell, cell);
      ctx.strokeRect(cx - cell - g / 2, cy + g / 2, cell, cell);
      ctx.strokeRect(cx + g / 2, cy + g / 2, cell, cell);
    } else if (kind === 'ubuntu') {
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy - s * 0.72, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'uefi') {
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * s * 0.56, cy + Math.sin(a) * s * 0.56);
        ctx.lineTo(cx + Math.cos(a) * s * 0.88, cy + Math.sin(a) * s * 0.88);
        ctx.stroke();
      }
    } else if (kind === 'memtest') {
      ctx.strokeRect(cx - s * 0.85, cy - s * 0.5, s * 1.7, s);
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.4, cy - s * 0.5);
      ctx.lineTo(cx - s * 0.4, cy + s * 0.5);
      ctx.moveTo(cx + s * 0.4, cy - s * 0.5);
      ctx.lineTo(cx + s * 0.4, cy + s * 0.5);
      ctx.stroke();
    } else if (kind === 'reboot') {
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.72, Math.PI * 0.25, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.55, cy - s * 0.55);
      ctx.lineTo(cx + s * 0.82, cy - s * 0.18);
      ctx.lineTo(cx + s * 0.35, cy - s * 0.16);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.72, -Math.PI * 0.32, Math.PI * 1.32);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.85);
      ctx.lineTo(cx, cy - s * 0.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function buildGradedCanvas() {
    const c = document.createElement('canvas');
    c.width = TARGET_W;
    c.height = TARGET_H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#09080c';
    ctx.fillRect(0, 0, TARGET_W, TARGET_H);
    if (!state.wallpaperImg) return c;

    const cfg = state.config;
    const filters = [];
    if (Math.abs(cfg.bgBrightness - 1) > 0.01) filters.push(`brightness(${cfg.bgBrightness})`);
    if (Math.abs(cfg.bgContrast - 1) > 0.01) filters.push(`contrast(${cfg.bgContrast})`);
    if (Math.abs(cfg.bgSaturation - 1) > 0.01) filters.push(`saturate(${cfg.bgSaturation})`);
    if (cfg.bgBlur > 0.2) filters.push(`blur(${Math.round(cfg.bgBlur)}px)`);
    ctx.filter = filters.length ? filters.join(' ') : 'none';

    const iw = state.wallpaperImg.naturalWidth || TARGET_W;
    const ih = state.wallpaperImg.naturalHeight || TARGET_H;
    if (cfg.bgFit === 'fill') {
      ctx.drawImage(state.wallpaperImg, 0, 0, TARGET_W, TARGET_H);
    } else {
      const scale = cfg.bgFit === 'contain' ? Math.min(TARGET_W / iw, TARGET_H / ih) : Math.max(TARGET_W / iw, TARGET_H / ih);
      const dw = iw * scale, dh = ih * scale;
      ctx.drawImage(state.wallpaperImg, (TARGET_W - dw) / 2, (TARGET_H - dh) / 2, dw, dh);
    }
    ctx.filter = 'none';

    if (cfg.bgDim > 0.005) {
      ctx.fillStyle = `rgba(6, 5, 10, ${Math.min(0.85, cfg.bgDim)})`;
      ctx.fillRect(0, 0, TARGET_W, TARGET_H);
    }
    if (cfg.bgVignette > 0.01) {
      const g = ctx.createRadialGradient(TARGET_W * 0.5, TARGET_H * 0.48, TARGET_W * 0.16, TARGET_W * 0.5, TARGET_H * 0.5, TARGET_W * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(4,3,8,${Math.min(0.88, cfg.bgVignette * 1.1)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, TARGET_W, TARGET_H);
    }
    return c;
  }

  function buildBlurredCanvas(src, radius) {
    const b = document.createElement('canvas');
    b.width = TARGET_W;
    b.height = TARGET_H;
    const ctx = b.getContext('2d');
    const r = Math.max(0, Math.min(54, radius));
    ctx.filter = r > 0.5 ? `blur(${r}px)` : 'none';
    ctx.drawImage(src, -r * 0.5, -r * 0.5, TARGET_W + r, TARGET_H + r);
    ctx.filter = 'none';
    return b;
  }

  function drawGlassBox(ctx, blurred, x, y, w, h, r, cfg, accentRgb) {
    const base = getTintBaseRgb(cfg.tintMode);
    const isMist = cfg.tintMode === 'mist';
    const alpha = isMist ? Math.min(0.56, cfg.tintOpacity * 0.65) : cfg.tintOpacity;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 42;
    ctx.shadowOffsetY = 18;
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = rgba(base, 0.25);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, x, y, w, h, r);
    ctx.clip();
    ctx.drawImage(blurred, 0, 0);

    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    if (isMist) {
      grad.addColorStop(0, rgba([248, 248, 252], alpha * 0.78));
      grad.addColorStop(0.6, rgba(base, alpha * 0.52));
      grad.addColorStop(1, rgba([185, 185, 200], alpha * 0.68));
    } else {
      grad.addColorStop(0, rgba(base, Math.min(0.96, alpha * 0.96)));
      grad.addColorStop(1, rgba([Math.max(4, base[0] - 8), Math.max(4, base[1] - 8), Math.max(6, base[2] - 8)], Math.min(0.98, alpha + 0.08)));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    if (cfg.highlightIntensity > 0.01) {
      const sheen = ctx.createLinearGradient(x + w * 0.15, y, x + w * 0.75, y + h * 0.52);
      sheen.addColorStop(0, `rgba(255,255,255,${cfg.highlightIntensity * (isMist ? 1.35 : 0.9)})`);
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(x, y, w, h);
    }

    if (cfg.showTopNotch) {
      const beam = ctx.createRadialGradient(x + w / 2, y, 8, x + w / 2, y + 18, Math.max(w * 0.42, 180));
      beam.addColorStop(0, rgba(accentRgb, 0.55 * cfg.glowIntensity));
      beam.addColorStop(0.4, rgba(accentRgb, 0.16 * cfg.glowIntensity));
      beam.addColorStop(1, rgba(accentRgb, 0));
      ctx.fillStyle = beam;
      ctx.fillRect(x, y, w, 240);
      const nw = Math.min(180, w * 0.34);
      ctx.fillStyle = rgbToHex(accentRgb);
      roundRect(ctx, x + (w - nw) / 2, y, nw, 6, 3);
      ctx.fill();
    }
    ctx.restore();

    if (cfg.borderOpacity > 0.01) {
      ctx.save();
      roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
      const bGrad = ctx.createLinearGradient(x, y, x, y + h);
      bGrad.addColorStop(0, `rgba(255,255,255,${Math.min(0.85, cfg.borderOpacity * 1.45)})`);
      bGrad.addColorStop(0.5, `rgba(255,255,255,${cfg.borderOpacity * 0.48})`);
      bGrad.addColorStop(1, `rgba(255,255,255,${cfg.borderOpacity * 0.9})`);
      ctx.strokeStyle = bGrad;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawMenuContent(ctx, x, y, w, h, cfg, accentRgb, fontFamily) {
    const isMist = cfg.tintMode === 'mist';
    const primary = isMist ? '#16161C' : (cfg.textHexOverride || '#F5F5F8');
    const secondary = isMist ? 'rgba(26,26,34,0.78)' : '#CCCCD6';
    const muted = isMist ? 'rgba(32,32,42,0.58)' : '#9494A2';
    const accentHex = rgbToHex(accentRgb);
    const padX = Math.max(24, Math.min(44, Math.round(w * 0.06)));
    let curY = y + 28;

    if (cfg.showTrafficDots) {
      ['#FF5F57', '#FEBC2E', '#28C840'].forEach((col, i) => {
        ctx.beginPath();
        ctx.fillStyle = col;
        ctx.arc(x + padX + i * 20, curY + 4, 6.5, 0, Math.PI * 2);
        ctx.fill();
      });
      curY += 26;
    }

    const headTop = curY + (cfg.showTopNotch ? 12 : 0);
    ctx.fillStyle = primary;
    ctx.font = `700 ${Math.min(36, Math.max(22, cfg.selectedFontSize + 6))}px ${fontFamily}`;
    ctx.textBaseline = 'top';
    ctx.fillText(cfg.menuTitle || 'GRUB Studio', x + padX, headTop);

    ctx.fillStyle = muted;
    ctx.font = `400 17px ${fontFamily}`;
    ctx.fillText(cfg.menuSubtitle || 'System Select', x + padX, headTop + 40);

    if (cfg.showArcDial) {
      const cx = x + w - padX - 34, cy = headTop + 30;
      ctx.save();
      ctx.strokeStyle = isMist ? 'rgba(22,22,28,0.18)' : 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = accentHex;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.45);
      ctx.stroke();
      ctx.fillStyle = primary;
      ctx.font = `600 15px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${cfg.bootTimeoutSec}s`, cx, cy);
      ctx.restore();
    }

    const divY = headTop + 76;
    if (cfg.showDividers) {
      ctx.strokeStyle = isMist ? 'rgba(20,20,28,0.12)' : 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + padX, divY);
      ctx.lineTo(x + w - padX, divY);
      ctx.stroke();
    }

    if (cfg.archetype === 'minimal-bottom' || cfg.archetype === 'top-island') {
      const count = 4;
      const listY = divY + 14;
      const slotW = (w - padX * 2) / count;
      const rowH = Math.max(44, Math.min(cfg.itemHeight + 6, h - (listY - y) - 22));
      for (let i = 0; i < count; i++) {
        const entry = SAMPLE_ENTRIES[i];
        const rx = x + padX + i * slotW, rw = slotW - 12;
        if (i === 0) {
          ctx.save();
          ctx.fillStyle = rgba(accentRgb, 0.22);
          ctx.strokeStyle = rgba(accentRgb, 0.72);
          ctx.lineWidth = 1.5;
          roundRect(ctx, rx, listY, rw, rowH, pillRadius(rowH, cfg.pillStyle));
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        drawIcon(ctx, entry.icon, rx + 26, listY + rowH / 2, 24, i === 0 ? primary : secondary);
        ctx.fillStyle = i === 0 ? primary : secondary;
        ctx.font = `600 ${Math.min(20, cfg.itemFontSize)}px ${fontFamily}`;
        ctx.textBaseline = 'middle';
        ctx.fillText(entry.label, rx + 50, listY + rowH / 2);
      }
      return;
    }

    const listTop = divY + 22;
    const reserve = (cfg.showPowerBar && cfg.archetype !== 'split-glass' ? 92 : 28) + (cfg.showProgressBar ? 28 : 0) + (cfg.showTimeoutLabel ? 26 : 0);
    const maxY = y + h - reserve;

    SAMPLE_ENTRIES.forEach((entry, idx) => {
      const rowH = cfg.itemHeight;
      const ry = listTop + idx * (rowH + cfg.itemSpacing);
      if (ry + rowH > maxY) return;
      const sel = idx === 0;
      const rx = x + padX;
      const rw = w - padX * 2 - (cfg.showScrollbar ? 16 : 0);

      if (sel) {
        ctx.save();
        if (cfg.glowIntensity > 0.05) {
          ctx.shadowColor = rgba(accentRgb, 0.45 * cfg.glowIntensity);
          ctx.shadowBlur = 24;
        }
        roundRect(ctx, rx, ry, rw, rowH, pillRadius(rowH, cfg.pillStyle));
        ctx.fillStyle = rgba(accentRgb, isMist ? 0.24 : 0.16);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = rgba(accentRgb, 0.74);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
        if (cfg.showLeftIndicator) {
          ctx.fillStyle = accentHex;
          roundRect(ctx, rx - 12, ry + rowH * 0.2, 4, rowH * 0.6, 2);
          ctx.fill();
        }
      }

      drawIcon(ctx, entry.icon, rx + cfg.itemPadding + cfg.iconSize / 2 + 4, ry + rowH / 2, cfg.iconSize, sel ? primary : secondary);
      const tx = rx + cfg.itemPadding + cfg.iconSize + 20;
      ctx.fillStyle = sel ? primary : secondary;
      ctx.font = `${sel ? 600 : 500} ${sel ? cfg.selectedFontSize : cfg.itemFontSize}px ${fontFamily}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(entry.label, tx, entry.sub && rowH >= 56 ? ry + rowH / 2 - 8 : ry + rowH / 2);
      if (entry.sub && rowH >= 56) {
        ctx.fillStyle = muted;
        ctx.font = `400 13px ${fontFamily}`;
        ctx.fillText(entry.sub, tx, ry + rowH / 2 + 13);
      }

      if (cfg.showBadges && entry.badge) {
        const bx = rx + rw - 34, by = ry + rowH / 2;
        ctx.fillStyle = rgba(accentRgb, 0.22);
        ctx.strokeStyle = rgba(accentRgb, 0.55);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = primary;
        ctx.font = `600 12px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(entry.badge, bx, by + 0.5);
        ctx.textAlign = 'left';
      }
    });

    if (cfg.showScrollbar) {
      const sbX = x + w - padX - 4;
      const sbH = Math.max(40, maxY - listTop - 16);
      ctx.fillStyle = isMist ? 'rgba(20,20,28,0.1)' : 'rgba(255,255,255,0.08)';
      roundRect(ctx, sbX, listTop, 5, sbH, 2.5);
      ctx.fill();
      ctx.fillStyle = rgba(accentRgb, 0.72);
      roundRect(ctx, sbX, listTop, 5, Math.max(36, sbH * 0.36), 2.5);
      ctx.fill();
    }

    let footY = y + h - 24;
    if (cfg.showPowerBar && cfg.archetype !== 'split-glass') {
      const barY = y + h - 68;
      if (cfg.showDividers) {
        ctx.strokeStyle = isMist ? 'rgba(20,20,28,0.12)' : 'rgba(255,255,255,0.1)';
        ctx.beginPath();
        ctx.moveTo(x + padX, barY - 14);
        ctx.lineTo(x + w - padX, barY - 14);
        ctx.stroke();
      }
      drawIcon(ctx, 'reboot', x + padX + 14, barY + 16, 22, secondary);
      ctx.fillStyle = secondary;
      ctx.font = `500 16px ${fontFamily}`;
      ctx.textBaseline = 'middle';
      ctx.fillText('Reboot', x + padX + 36, barY + 16);
      const px2 = x + Math.round(w * 0.5);
      drawIcon(ctx, 'power', px2 + 14, barY + 16, 22, secondary);
      ctx.fillText('Power Off', px2 + 36, barY + 16);
      footY = barY - 28;
    }

    if (cfg.showProgressBar) {
      const pw = w - padX * 2;
      ctx.fillStyle = isMist ? 'rgba(20,20,28,0.12)' : 'rgba(255,255,255,0.1)';
      roundRect(ctx, x + padX, footY - 8, pw, 8, 4);
      ctx.fill();
      ctx.fillStyle = accentHex;
      roundRect(ctx, x + padX, footY - 8, Math.round(pw * 0.68), 8, 4);
      ctx.fill();
      footY -= 20;
    }

    if (cfg.showTimeoutLabel) {
      ctx.fillStyle = muted;
      ctx.font = `400 15px ${fontFamily}`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(`Booting default entry in ${cfg.bootTimeoutSec} seconds`, x + padX, footY);
    }
  }

  function renderToCanvas(canvas, includeMenu) {
    const cfg = state.config;
    const accentRgb = hexToRgb(cfg.accentHexOverride);
    const fontFamily = getActiveFontFamily();
    const graded = buildGradedCanvas();
    const blurred = buildBlurredCanvas(graded, cfg.blurRadius);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(graded, 0, 0);

    const { panelX: px, panelY: py, panelWidth: pw, panelHeight: ph, panelRadius: pr } = cfg;

    if (cfg.archetype === 'floating-dock') {
      const dockW = 86;
      const mainX = px + dockW + 22;
      const mainW = Math.max(300, pw - dockW - 22);
      drawGlassBox(ctx, blurred, px, py, dockW, ph, Math.min(43, pr), cfg, accentRgb);
      drawGlassBox(ctx, blurred, mainX, py, mainW, ph, pr, cfg, accentRgb);
      if (includeMenu) {
        SAMPLE_ENTRIES.forEach((e, idx) => {
          const cy = py + 152 + idx * (cfg.itemHeight + cfg.itemSpacing) + cfg.itemHeight / 2;
          if (cy < py + ph - 90) {
            if (idx === 0) {
              ctx.save();
              ctx.fillStyle = rgba(accentRgb, 0.24);
              ctx.strokeStyle = rgba(accentRgb, 0.72);
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(px + dockW / 2, cy, 24, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }
            drawIcon(ctx, e.icon, px + dockW / 2, cy, 26, idx === 0 ? '#FFFFFF' : '#CCCCD6');
          }
        });
        drawMenuContent(ctx, mainX, py, mainW, ph, cfg, accentRgb, fontFamily);
      }
    } else if (cfg.archetype === 'liquid-pill') {
      const pillH = Math.min(ph, 118);
      const pillW = Math.max(520, pw - 110);
      drawGlassBox(ctx, blurred, px, py, pillW, pillH, pillH / 2, cfg, accentRgb);
      drawGlassBox(ctx, blurred, px + pillW + 22, py, pillH, pillH, pillH / 2, cfg, accentRgb);
      if (includeMenu) {
        drawIcon(ctx, 'power', px + pillW + 22 + pillH / 2, py + pillH / 2, 30, '#FFFFFF');
        const slotW = (pillW - 44) / 4;
        for (let i = 0; i < 4; i++) {
          const e = SAMPLE_ENTRIES[i];
          const sx = px + 22 + i * slotW, sy = py + 20, sh = pillH - 40;
          if (i === 0) {
            ctx.fillStyle = rgba(accentRgb, 0.22);
            ctx.strokeStyle = rgba(accentRgb, 0.65);
            ctx.lineWidth = 1.5;
            roundRect(ctx, sx, sy, slotW - 10, sh, pillRadius(sh, cfg.pillStyle));
            ctx.fill();
            ctx.stroke();
          }
          drawIcon(ctx, e.icon, sx + 34, sy + sh / 2, 26, i === 0 ? '#FFFFFF' : '#CCCCD6');
          ctx.fillStyle = i === 0 ? '#FFFFFF' : '#CCCCD6';
          ctx.font = `600 19px ${fontFamily}`;
          ctx.textBaseline = 'middle';
          ctx.fillText(e.label, sx + 60, sy + sh / 2);
        }
      }
    } else {
      drawGlassBox(ctx, blurred, px, py, pw, ph, pr, cfg, accentRgb);
      if (cfg.archetype === 'split-glass' && cfg.showPowerBar) {
        const sy = Math.min(TARGET_H - 110, py + ph + 20);
        drawGlassBox(ctx, blurred, px, sy, pw, 72, Math.max(14, Math.round(pr * 0.7)), cfg, accentRgb);
        if (includeMenu) {
          drawIcon(ctx, 'reboot', px + 44, sy + 36, 26, '#CCCCD6');
          ctx.fillStyle = '#CCCCD6';
          ctx.font = `500 18px ${fontFamily}`;
          ctx.textBaseline = 'middle';
          ctx.fillText('Reboot', px + 72, sy + 36);
          drawIcon(ctx, 'power', px + pw / 2 + 28, sy + 36, 26, '#CCCCD6');
          ctx.fillText('Power Off', px + pw / 2 + 56, sy + 36);
        }
      }
      if (includeMenu) {
        drawMenuContent(ctx, px, py, pw, ph, cfg, accentRgb, fontFamily);
      }
    }

    if (includeMenu && cfg.showFooterHint && cfg.footerHint.trim()) {
      ctx.fillStyle = cfg.tintMode === 'mist' ? 'rgba(255,255,255,0.85)' : 'rgba(220,220,232,0.62)';
      ctx.font = `500 18px ${fontFamily}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.footerHint, 96, TARGET_H - 36);
    }

    // Update toolbar labels
    const preset = PRESETS.find((p) => p.id === cfg.presetId);
    $('meta-preset-name').textContent = preset ? preset.name : cfg.presetId;
    $('meta-archetype').textContent = cfg.archetype;
    $('meta-font-label').textContent = getActiveFontName();
  }

  function scheduleRender() {
    if (state.renderQueued) return;
    state.renderQueued = true;
    requestAnimationFrame(() => {
      state.renderQueued = false;
      const canvas = $('preview-canvas');
      if (canvas) renderToCanvas(canvas, state.showMockMenu);
      if (state.activeTab === 'files') renderFileViewer();
    });
  }

  // ── Generated Files ──
  function generateFilesMap() {
    const cfg = state.config;
    const slug = sanitizeSlug(cfg.themeSlug);
    const fontName = sanitizeGrubText(getActiveFontName());
    const title = sanitizeGrubText(cfg.menuTitle) || 'GRUB Studio';
    const subtitle = sanitizeGrubText(cfg.menuSubtitle) || 'System Select';
    const footer = sanitizeGrubText(cfg.footerHint);
    const dockOff = cfg.archetype === 'floating-dock' ? 112 : 0;
    const mx = Math.round(cfg.panelX + dockOff + 28);
    const mw = Math.max(240, Math.round(cfg.panelWidth - dockOff - 56));
    const my = Math.round(cfg.panelY + (cfg.showTrafficDots ? 164 : cfg.showTopNotch ? 156 : 140));
    const mh = Math.max(160, Math.round(cfg.panelHeight - 250));

    const themeTxt = `# GRUB Studio — Glassmorphism GRUB2 Theme
# Author: ASTRIX - ELARA
# Preset: ${cfg.presetId} (${cfg.archetype} / ${cfg.tintMode})
# Target Resolution: ${cfg.targetResolution} · Timeout: ${cfg.bootTimeoutSec}s

title-text: ""
desktop-image: "background/grub_glass_background.png"
desktop-color: "${rgbToHex(state.palette.charcoal)}"

terminal-font: "${fontName} Regular 20"
terminal-left: "8%"
terminal-top: "12%"
terminal-width: "84%"
terminal-height: "76%"
terminal-border: "0"

+ label {
  left = ${mx}
  top = ${cfg.panelY + 36}
  width = ${mw}
  height = 42
  text = "${title}"
  font = "${fontName} Regular 32"
  color = "${cfg.textHexOverride}"
  align = "left"
}

+ label {
  left = ${mx}
  top = ${cfg.panelY + 78}
  width = ${mw}
  height = 28
  text = "${subtitle}"
  font = "${fontName} Regular 20"
  color = "#CCCCD6"
  align = "left"
}

+ boot_menu {
  left = ${mx}
  top = ${my}
  width = ${mw}
  height = ${mh}
  item_font = "${fontName} Regular ${cfg.itemFontSize}"
  item_color = "#CCCCD6"
  selected_item_font = "${fontName} Regular ${cfg.selectedFontSize}"
  selected_item_color = "${cfg.textHexOverride}"
  icon_width = ${cfg.iconSize}
  icon_height = ${cfg.iconSize}
  item_height = ${cfg.itemHeight}
  item_padding = ${cfg.itemPadding}
  item_spacing = ${cfg.itemSpacing}
  selected_item_pixmap_style = "selection/select_*.png"
  scrollbar = ${cfg.showScrollbar ? 'true' : 'false'}
  scrollbar_width = 10
}
${cfg.showFooterHint ? `
+ label {
  left = 96
  top = 1032
  width = 1080
  height = 26
  text = "${footer}"
  font = "${fontName} Regular 20"
  color = "#9494A2"
  align = "left"
}` : ''}
`;

    const installSh = `#!/usr/bin/env bash
set -euo pipefail
THEME_NAME="${slug}"
TARGET_DIR="/boot/grub/themes/\${THEME_NAME}"
GRUB_DEFAULT="/etc/default/grub"

if [[ "\${1:-}" == "--dry-run" ]]; then
  echo "[DRY RUN] Would install ./theme -> \${TARGET_DIR}"
  echo "[DRY RUN] Would set GRUB_GFXMODE=${cfg.targetResolution}"
  echo "[DRY RUN] Would set GRUB_TIMEOUT=${cfg.bootTimeoutSec}"
  exit 0
fi

[[ $EUID -eq 0 ]] || { echo "Run as root: sudo ./install.sh"; exit 1; }
mkdir -p "\${TARGET_DIR}"
cp -r ./theme/. "\${TARGET_DIR}/"
cp "\${GRUB_DEFAULT}" "\${GRUB_DEFAULT}.grub-studio.bak"
sed -i '/^GRUB_THEME=/d' "\${GRUB_DEFAULT}"
echo "GRUB_THEME=\\"\${TARGET_DIR}/theme.txt\\"" >> "\${GRUB_DEFAULT}"
command -v update-grub >/dev/null && update-grub || grub-mkconfig -o /boot/grub/grub.cfg
echo "Installed \${THEME_NAME}."
`;

    const uninstallSh = `#!/usr/bin/env bash
set -euo pipefail
THEME_NAME="${slug}"
[[ $EUID -eq 0 ]] || { echo "Run as root: sudo ./uninstall.sh"; exit 1; }
rm -rf "/boot/grub/themes/\${THEME_NAME}"
sed -i '/^GRUB_THEME=/d' /etc/default/grub
command -v update-grub >/dev/null && update-grub || grub-mkconfig -o /boot/grub/grub.cfg
echo "Uninstalled \${THEME_NAME}."
`;

    const convertSh = `#!/usr/bin/env bash
set -euo pipefail
mkdir -p ./theme/fonts/generated
command -v grub-mkfont >/dev/null || { echo "Install grub-common / grub / grub2-tools"; exit 1; }
for f in ./theme/fonts/source/*.ttf ./theme/fonts/source/*.otf; do
  [[ -f "$f" ]] || continue
  base="$(basename "$f")"; name="\${base%.*}"
  for sz in 20 22 24 26 28 32; do
    grub-mkfont -s "$sz" -o "./theme/fonts/generated/\${name}-\${sz}.pf2" "$f"
  done
done
`;

    const readme = `# ${title} — GRUB2 Theme

Built with **GRUB Studio** by **ASTRIX - ELARA**.
- Preset: \`${cfg.presetId}\` (${cfg.archetype} / ${cfg.tintMode})
- Resolution: \`${cfg.targetResolution}\`
- Accent: \`${cfg.accentHexOverride}\`

## Install
\`\`\`bash
chmod +x install.sh uninstall.sh scripts/convert-fonts.sh
./scripts/convert-fonts.sh
sudo ./install.sh
\`\`\`
`;

    return {
      'theme/theme.txt': themeTxt,
      'install.sh': installSh,
      'uninstall.sh': uninstallSh,
      'scripts/convert-fonts.sh': convertSh,
      'README.md': readme,
      LICENSE: 'MIT License\n\nCopyright (c) 2026 ASTRIX - ELARA\n',
    };
  }

  function renderFileViewer() {
    const map = generateFilesMap();
    const list = $('file-list');
    const preview = $('file-preview');
    if (!list || !preview) return;
    list.innerHTML = '';
    Object.keys(map).forEach((path) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'file-item' + (state.activeFilePath === path ? ' active' : '');
      btn.textContent = path;
      btn.addEventListener('click', () => {
        state.activeFilePath = path;
        renderFileViewer();
      });
      list.appendChild(btn);
    });
    preview.textContent = map[state.activeFilePath] || '';
  }

  // ── Downloads ──
  function canvasToBlob(canvas) {
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function downloadPreviewPng() {
    const slug = sanitizeSlug(state.config.themeSlug);
    const blob = await canvasToBlob($('preview-canvas'));
    if (blob) triggerDownload(blob, `${slug}-preview.png`);
    showToast('Saved 1920×1080 preview PNG');
  }

  async function downloadZip(kind) {
    if (typeof window.JSZip === 'undefined') {
      showToast('ZIP library is still loading. Try again.');
      return;
    }
    const slug = sanitizeSlug(state.config.themeSlug);
    showToast('Packaging theme ZIP…');
    const zip = new window.JSZip();
    const textFiles = generateFilesMap();
    Object.entries(textFiles).forEach(([p, content]) => zip.file(`${slug}/${p}`, content));

    // Render clean background & mockup PNG
    const cleanCanvas = document.createElement('canvas');
    cleanCanvas.width = TARGET_W;
    cleanCanvas.height = TARGET_H;
    renderToCanvas(cleanCanvas, false);
    const bgBlob = await canvasToBlob(cleanCanvas);
    if (bgBlob) zip.file(`${slug}/theme/background/grub_glass_background.png`, bgBlob);

    // 9-slice selection tiles
    const accent = state.config.accentHexOverride;
    const selC = document.createElement('canvas');
    selC.width = 48; selC.height = 48;
    const sctx = selC.getContext('2d');
    sctx.fillStyle = rgba(hexToRgb(accent), 0.16);
    sctx.fillRect(0, 0, 48, 48);
    const selCBlob = await canvasToBlob(selC);
    zip.file(`${slug}/theme/selection/select_c.png`, selCBlob);
    const selE = document.createElement('canvas');
    selE.width = 16; selE.height = 16;
    const ectx = selE.getContext('2d');
    ectx.fillStyle = rgba(hexToRgb(accent), 0.65);
    roundRect(ectx, 0, 0, 16, 16, 6);
    ectx.fill();
    const selEBlob = await canvasToBlob(selE);
    ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'].forEach((d) => {
      zip.file(`${slug}/theme/selection/select_${d}.png`, selEBlob);
    });

    // Bundled custom fonts
    state.customFonts.forEach((f) => {
      zip.file(`${slug}/theme/fonts/source/${f.fileName}`, f.buffer);
    });

    if (kind === 'full') {
      const mockBlob = await canvasToBlob($('preview-canvas'));
      if (mockBlob) zip.file(`${slug}/preview/boot-menu-preview.png`, mockBlob);
      if (state.wallpaperBlob) zip.file(`${slug}/originals/${state.activeWallpaperName}`, state.wallpaperBlob);
      state.extraZipFiles.forEach((f) => zip.file(`${slug}/originals/${f.path}`, f.data));
    }

    const out = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    triggerDownload(out, kind === 'full' ? `${slug}-full-repo.zip` : `${slug}-v1.0.0.zip`);
    showToast(`Downloaded ${kind === 'full' ? 'full repo' : 'release'} ZIP!`);
  }

  // ── UI Rendering ──
  function renderWallpaperGrids() {
    ['home-wallpaper-grid', 'studio-wallpaper-grid'].forEach((gridId) => {
      const grid = $(gridId);
      if (!grid) return;
      grid.innerHTML = '';
      WALLPAPERS.forEach((tpl) => {
        const card = document.createElement('article');
        card.className = 'wall-card' + (state.activeWallpaperId === tpl.id ? ' active' : '');
        card.innerHTML = `
          <div class="wall-thumb"><img src="${tpl.url}" alt="${tpl.name}" loading="lazy" /></div>
          <div class="wall-info">
            <div>
              <h3>${tpl.name}</h3>
              <p>${tpl.category}</p>
            </div>
            <div class="wall-btns">
              <a class="btn btn-ghost btn-sm" href="${tpl.url}" download="${tpl.fileName}" title="Download ${tpl.name}">↓</a>
              <button type="button" class="btn btn-primary btn-sm">Use</button>
            </div>
          </div>
        `;
        card.querySelector('button').addEventListener('click', () => {
          selectTemplateWallpaper(tpl.id, true);
        });
        grid.appendChild(card);
      });
    });
  }

  function renderPresetCategories() {
    const row = $('preset-categories');
    if (!row) return;
    row.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (state.presetCategory === cat ? ' active' : '');
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        state.presetCategory = cat;
        renderPresetCategories();
        renderPresetGrid();
      });
      row.appendChild(btn);
    });
  }

  function renderPresetGrid() {
    const grid = $('preset-grid');
    if (!grid) return;
    const q = state.presetSearch.trim().toLowerCase();
    const list = PRESETS.filter((p) => {
      if (state.presetCategory !== 'All' && p.category !== state.presetCategory) return false;
      if (q && !(`${p.name} ${p.tagline} ${p.category} ${p.archetype}`.toLowerCase().includes(q))) return false;
      return true;
    });
    grid.innerHTML = '';
    list.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-card' + (state.config.presetId === p.id ? ' active' : '');
      const boxStyle = getMiniBoxStyle(p);
      btn.innerHTML = `
        <div class="preset-mock" style="background-image:url('${state.activeWallpaperUrl}')">
          <div class="preset-mock-glass" style="${boxStyle}"></div>
        </div>
        <div class="preset-meta">
          <div class="preset-row">
            <h3>${p.name}</h3>
            <span class="accent-dot" style="background:${p.accentHex}"></span>
          </div>
          <p>${p.tagline} · ${p.archetype}</p>
        </div>
      `;
      btn.addEventListener('click', () => {
        applyPreset(p.id);
        openStudio('studio');
      });
      grid.appendChild(btn);
    });
  }

  function getMiniBoxStyle(p) {
    const bg = p.tintMode === 'mist' ? 'rgba(235,235,244,0.45)' : 'rgba(16,15,24,0.72)';
    const border = p.accentHex;
    const common = `background:${bg};border-color:${border};`;
    if (p.archetype === 'minimal-bottom' || p.archetype === 'liquid-pill') return `${common}left:8%;right:8%;bottom:10%;height:24%;border-radius:99px;`;
    if (p.archetype === 'top-island') return `${common}left:14%;right:14%;top:10%;height:22%;border-radius:99px;`;
    if (p.position === 'right') return `${common}right:8%;top:10%;bottom:10%;width:30%;`;
    if (p.position === 'center') return `${common}left:30%;right:30%;top:14%;bottom:14%;border-radius:12px;`;
    return `${common}left:8%;top:10%;bottom:10%;width:30%;`;
  }

  function populatePresetSelect() {
    const sel = $('ctrl-preset');
    if (!sel) return;
    sel.innerHTML = '';
    PRESETS.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.name} (${p.category})`;
      sel.appendChild(opt);
    });
  }

  function applyPreset(id) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    Object.assign(state.config, p.defaults, { presetId: p.id });
    document.documentElement.style.setProperty('--accent', p.accentHex);
    syncControlsFromConfig();
    renderPresetGrid();
    scheduleRender();
    showToast(`Applied ${p.name}`);
  }

  function syncControlsFromConfig() {
    const c = state.config;
    $('ctrl-preset').value = c.presetId;
    $('ctrl-tint').value = c.tintMode;
    $('ctrl-font').value = c.fontKey;
    $('ctrl-title').value = c.menuTitle;
    $('ctrl-subtitle').value = c.menuSubtitle;
    $('ctrl-footer').value = c.footerHint;
    $('ctrl-accent').value = c.accentHexOverride;
    $('ctrl-text').value = c.textHexOverride;
    $('ctrl-blur').value = c.blurRadius; $('val-blur').textContent = `${c.blurRadius}px`;
    $('ctrl-tint-opacity').value = c.tintOpacity; $('val-tint-opacity').textContent = `${Math.round(c.tintOpacity * 100)}%`;
    $('ctrl-border').value = c.borderOpacity; $('val-border').textContent = `${Math.round(c.borderOpacity * 100)}%`;
    $('ctrl-sheen').value = c.highlightIntensity; $('val-sheen').textContent = `${Math.round(c.highlightIntensity * 100)}%`;
    $('ctrl-glow').value = c.glowIntensity; $('val-glow').textContent = `${Math.round(c.glowIntensity * 100)}%`;
    $('ctrl-bg-fit').value = c.bgFit;
    $('ctrl-bg-brightness').value = c.bgBrightness; $('val-bg-brightness').textContent = `${Math.round(c.bgBrightness * 100)}%`;
    $('ctrl-bg-contrast').value = c.bgContrast; $('val-bg-contrast').textContent = `${Math.round(c.bgContrast * 100)}%`;
    $('ctrl-bg-sat').value = c.bgSaturation; $('val-bg-sat').textContent = `${Math.round(c.bgSaturation * 100)}%`;
    $('ctrl-bg-dim').value = c.bgDim; $('val-bg-dim').textContent = `${Math.round(c.bgDim * 100)}%`;
    $('ctrl-bg-blur').value = c.bgBlur; $('val-bg-blur').textContent = `${c.bgBlur}px`;
    $('ctrl-bg-vignette').value = c.bgVignette; $('val-bg-vignette').textContent = `${Math.round(c.bgVignette * 100)}%`;
    $('ctrl-x').value = c.panelX; $('val-x').textContent = `${c.panelX}px`;
    $('ctrl-y').value = c.panelY; $('val-y').textContent = `${c.panelY}px`;
    $('ctrl-w').value = c.panelWidth; $('val-w').textContent = `${c.panelWidth}px`;
    $('ctrl-h').value = c.panelHeight; $('val-h').textContent = `${c.panelHeight}px`;
    $('ctrl-radius').value = c.panelRadius; $('val-radius').textContent = `${c.panelRadius}px`;
    $('ctrl-item-h').value = c.itemHeight; $('val-item-h').textContent = `${c.itemHeight}px`;
    $('ctrl-font-sz').value = c.itemFontSize; $('val-font-sz').textContent = `${c.itemFontSize}px`;
    $('ctrl-timeout').value = c.bootTimeoutSec; $('val-timeout').textContent = `${c.bootTimeoutSec}s`;
    $('ctrl-pill').value = c.pillStyle;
    $('ctrl-slug').value = c.themeSlug;
    $('ctrl-res').value = c.targetResolution;
    $('chk-power').checked = c.showPowerBar;
    $('chk-indicator').checked = c.showLeftIndicator;
    $('chk-dividers').checked = c.showDividers;
    $('chk-badges').checked = c.showBadges;
    $('chk-dots').checked = c.showTrafficDots;
    $('chk-notch').checked = c.showTopNotch;
    $('chk-dial').checked = c.showArcDial;
    $('chk-scroll').checked = c.showScrollbar;
    $('chk-progress').checked = c.showProgressBar;
    $('chk-timeout-label').checked = c.showTimeoutLabel;
    $('chk-footer').checked = c.showFooterHint;
  }

  function openHome() {
    state.view = 'home';
    $('view-home').hidden = false;
    $('view-studio').hidden = true;
    $('studio-tabs').hidden = true;
    $('btn-top-download').hidden = true;
  }

  function openStudio(tabName) {
    state.view = 'studio';
    $('view-home').hidden = true;
    $('view-studio').hidden = false;
    $('studio-tabs').hidden = false;
    $('btn-top-download').hidden = false;
    switchTab(tabName || 'studio');
    scheduleRender();
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tab}`);
    });
    if (tab === 'presets') renderPresetGrid();
    if (tab === 'wallpapers') renderWallpaperGrids();
    if (tab === 'files') renderFileViewer();
    if (tab === 'studio') scheduleRender();
  }

  // ── Bind Controls ──
  function bindRange(id, key, fmtId, fmt) {
    $(id).addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      state.config[key] = val;
      if (fmtId) $(fmtId).textContent = fmt(val);
      scheduleRender();
    });
  }

  function bindCheck(id, key) {
    $(id).addEventListener('change', (e) => {
      state.config[key] = !!e.target.checked;
      scheduleRender();
    });
  }

  function init() {
    populatePresetSelect();
    renderWallpaperGrids();
    renderPresetCategories();
    renderPresetGrid();
    renderSwatches();
    syncControlsFromConfig();

    // Navigation
    $('btn-home').addEventListener('click', openHome);
    $('btn-open-studio').addEventListener('click', () => openStudio('studio'));
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Uploads
    $('btn-home-upload-bg').addEventListener('click', () => $('input-upload-image').click());
    $('btn-wall-upload-img').addEventListener('click', () => $('input-upload-image').click());
    $('btn-home-upload-zip').addEventListener('click', () => $('input-upload-zip').click());
    $('btn-wall-upload-zip').addEventListener('click', () => $('input-upload-zip').click());
    $('btn-home-upload-font').addEventListener('click', () => $('input-upload-font').click());
    $('btn-top-font').addEventListener('click', () => $('input-upload-font').click());
    $('btn-sidebar-upload-font').addEventListener('click', () => $('input-upload-font').click());

    $('input-upload-image').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) handleImageUpload(f);
      e.target.value = '';
    });
    $('input-upload-zip').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) handleZipUpload(f);
      e.target.value = '';
    });
    $('input-upload-font').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) handleFontUpload(f);
      e.target.value = '';
    });

    // Exports & actions
    $('btn-toggle-menu').addEventListener('click', () => {
      state.showMockMenu = !state.showMockMenu;
      $('btn-toggle-menu').textContent = `Menu Overlay: ${state.showMockMenu ? 'ON' : 'OFF'}`;
      scheduleRender();
    });
    $('btn-download-png').addEventListener('click', downloadPreviewPng);
    $('btn-export-release').addEventListener('click', () => downloadZip('release'));
    $('btn-export-full').addEventListener('click', () => downloadZip('full'));
    $('btn-top-download').addEventListener('click', () => downloadZip('release'));
    $('btn-files-download').addEventListener('click', () => downloadZip('release'));
    $('btn-copy-file').addEventListener('click', async () => {
      const map = generateFilesMap();
      const text = map[state.activeFilePath] || '';
      await navigator.clipboard?.writeText(text).catch(() => {});
      showToast(`Copied ${state.activeFilePath}`);
    });
    $('btn-reset').addEventListener('click', () => applyPreset(state.config.presetId));

    // Form bindings
    $('ctrl-preset').addEventListener('change', (e) => applyPreset(e.target.value));
    $('ctrl-tint').addEventListener('change', (e) => { state.config.tintMode = e.target.value; scheduleRender(); });
    $('ctrl-font').addEventListener('change', (e) => { state.config.fontKey = e.target.value; scheduleRender(); });
    $('ctrl-title').addEventListener('input', (e) => { state.config.menuTitle = e.target.value; scheduleRender(); });
    $('ctrl-subtitle').addEventListener('input', (e) => { state.config.menuSubtitle = e.target.value; scheduleRender(); });
    $('ctrl-footer').addEventListener('input', (e) => { state.config.footerHint = e.target.value; scheduleRender(); });
    $('ctrl-accent').addEventListener('input', (e) => {
      state.config.accentHexOverride = e.target.value;
      document.documentElement.style.setProperty('--accent', e.target.value);
      scheduleRender();
    });
    $('ctrl-text').addEventListener('input', (e) => { state.config.textHexOverride = e.target.value; scheduleRender(); });
    $('ctrl-bg-fit').addEventListener('change', (e) => { state.config.bgFit = e.target.value; scheduleRender(); });
    $('ctrl-pill').addEventListener('change', (e) => { state.config.pillStyle = e.target.value; scheduleRender(); });
    $('ctrl-slug').addEventListener('input', (e) => { state.config.themeSlug = e.target.value; });
    $('ctrl-res').addEventListener('change', (e) => { state.config.targetResolution = e.target.value; });
    $('preset-search').addEventListener('input', (e) => { state.presetSearch = e.target.value; renderPresetGrid(); });

    bindRange('ctrl-blur', 'blurRadius', 'val-blur', (v) => `${v}px`);
    bindRange('ctrl-tint-opacity', 'tintOpacity', 'val-tint-opacity', (v) => `${Math.round(v * 100)}%`);
    bindRange('ctrl-border', 'borderOpacity', 'val-border', (v) => `${Math.round(v * 100)}%`);
    bindRange('ctrl-sheen', 'highlightIntensity', 'val-sheen', (v) => `${Math.round(v * 100)}%`);
    bindRange('ctrl-glow', 'glowIntensity', 'val-glow', (v) => `${Math.round(v * 100)}%`);
    bindRange('ctrl-bg-brightness', 'bgBrightness', 'val-bg-brightness', (v) => `${Math.round(v * 100)}%`);
    bindRange('ctrl-bg-contrast', 'bgContrast', 'val-bg-contrast', (v) => `${Math.round(v * 100)}%`);
    bindRange('ctrl-bg-sat', 'bgSaturation', 'val-bg-sat', (v) => `${Math.round(v * 100)}%`);
    bindRange('ctrl-bg-dim', 'bgDim', 'val-bg-dim', (v) => `${Math.round(v * 100)}%`);
    bindRange('ctrl-bg-blur', 'bgBlur', 'val-bg-blur', (v) => `${v}px`);
    bindRange('ctrl-bg-vignette', 'bgVignette', 'val-bg-vignette', (v) => `${Math.round(v * 100)}%`);
    bindRange('ctrl-x', 'panelX', 'val-x', (v) => `${v}px`);
    bindRange('ctrl-y', 'panelY', 'val-y', (v) => `${v}px`);
    bindRange('ctrl-w', 'panelWidth', 'val-w', (v) => `${v}px`);
    bindRange('ctrl-h', 'panelHeight', 'val-h', (v) => `${v}px`);
    bindRange('ctrl-radius', 'panelRadius', 'val-radius', (v) => `${v}px`);
    bindRange('ctrl-item-h', 'itemHeight', 'val-item-h', (v) => `${v}px`);
    bindRange('ctrl-font-sz', 'itemFontSize', 'val-font-sz', (v) => `${v}px`);
    bindRange('ctrl-timeout', 'bootTimeoutSec', 'val-timeout', (v) => `${v}s`);

    bindCheck('chk-power', 'showPowerBar');
    bindCheck('chk-indicator', 'showLeftIndicator');
    bindCheck('chk-dividers', 'showDividers');
    bindCheck('chk-badges', 'showBadges');
    bindCheck('chk-dots', 'showTrafficDots');
    bindCheck('chk-notch', 'showTopNotch');
    bindCheck('chk-dial', 'showArcDial');
    bindCheck('chk-scroll', 'showScrollbar');
    bindCheck('chk-progress', 'showProgressBar');
    bindCheck('chk-timeout-label', 'showTimeoutLabel');
    bindCheck('chk-footer', 'showFooterHint');

    // Interactive direct canvas grab, drag & corner/edge resize
    (function setupCanvasDrag() {
      const canvas = $('preview-canvas');
      if (!canvas) return;
      let mode = null;
      let sx = 0, sy = 0, ox = 0, oy = 0, ow = 0, oh = 0;

      function pt(e) {
        const rect = canvas.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / rect.width) * TARGET_W,
          y: ((e.clientY - rect.top) / rect.height) * TARGET_H,
        };
      }

      function hitMode(x, y) {
        const c = state.config;
        const pad = 28;
        const left = c.panelX, top = c.panelY;
        const right = left + c.panelWidth, bottom = top + c.panelHeight;
        const nearL = Math.abs(x - left) <= pad && y >= top - pad && y <= bottom + pad;
        const nearR = Math.abs(x - right) <= pad && y >= top - pad && y <= bottom + pad;
        const nearT = Math.abs(y - top) <= pad && x >= left - pad && x <= right + pad;
        const nearB = Math.abs(y - bottom) <= pad && x >= left - pad && x <= right + pad;
        if (nearT && nearL) return 'nw';
        if (nearT && nearR) return 'ne';
        if (nearB && nearL) return 'sw';
        if (nearB && nearR) return 'se';
        if (nearL) return 'w';
        if (nearR) return 'e';
        if (nearT) return 'n';
        if (nearB) return 's';
        if (x >= left && x <= right && y >= top && y <= bottom) return 'move';
        return null;
      }

      const cursorMap = {
        move: 'grab', nw: 'nwse-resize', se: 'nwse-resize',
        ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize',
        s: 'ns-resize', e: 'ew-resize', w: 'ew-resize',
      };

      canvas.addEventListener('pointerdown', (e) => {
        const p = pt(e);
        const h = hitMode(p.x, p.y);
        if (!h) return;
        mode = h;
        sx = p.x; sy = p.y;
        ox = state.config.panelX; oy = state.config.panelY;
        ow = state.config.panelWidth; oh = state.config.panelHeight;
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = mode === 'move' ? 'grabbing' : cursorMap[mode];
      });

      canvas.addEventListener('pointermove', (e) => {
        const p = pt(e);
        if (!mode) {
          const h = hitMode(p.x, p.y);
          canvas.style.cursor = h ? cursorMap[h] : 'default';
          return;
        }
        const dx = p.x - sx, dy = p.y - sy;
        const c = state.config;
        if (mode === 'move') {
          let nx = Math.max(12, Math.min(TARGET_W - ow - 12, Math.round(ox + dx)));
          let ny = Math.max(12, Math.min(TARGET_H - oh - 12, Math.round(oy + dy)));
          const cx = Math.round((TARGET_W - ow) / 2);
          const cy = Math.round((TARGET_H - oh) / 2);
          if (Math.abs(nx - cx) <= 16) nx = cx;
          if (Math.abs(ny - cy) <= 16) ny = cy;
          if (Math.abs(nx - 92) <= 16) nx = 92;
          if (Math.abs(nx + ow - (TARGET_W - 92)) <= 16) nx = TARGET_W - 92 - ow;
          c.panelX = nx; c.panelY = ny;
        } else {
          if (mode.includes('e')) c.panelWidth = Math.max(320, Math.min(TARGET_W - ox - 12, Math.round(ow + dx)));
          if (mode.includes('s')) c.panelHeight = Math.max(96, Math.min(TARGET_H - oy - 12, Math.round(oh + dy)));
          if (mode.includes('w')) {
            const nx = Math.max(12, Math.min(ox + ow - 320, Math.round(ox + dx)));
            c.panelWidth = ow + (ox - nx);
            c.panelX = nx;
          }
          if (mode.includes('n')) {
            const ny = Math.max(12, Math.min(oy + oh - 96, Math.round(oy + dy)));
            c.panelHeight = oh + (oy - ny);
            c.panelY = ny;
          }
        }
        syncControlsFromConfig();
        scheduleRender();
      });

      const stop = () => {
        mode = null;
        canvas.style.cursor = 'default';
      };
      canvas.addEventListener('pointerup', stop);
      canvas.addEventListener('pointercancel', stop);
    })();

    // Load default wallpaper
    selectTemplateWallpaper(WALLPAPERS[0].id, false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
