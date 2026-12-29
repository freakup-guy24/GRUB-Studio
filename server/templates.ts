import type {
  GlassLayoutConfig,
  InventoryItem,
  SampledPalette,
} from '../src/types/theme.ts';
import { getMenuAreaForThemeTxt, resolveActiveAccent } from './graphics.ts';

export interface TemplateContext {
  fontFamilyName: string;
  fontPrimaryFilename: string | null;
  fontLicenseNotes: string;
  palette: SampledPalette;
  layout: GlassLayoutConfig;
  inventory: InventoryItem[];
  hasGrubMkfont: boolean;
  pf2GeneratedCount: number;
  usedRealFontInPreview: boolean;
}

function sanitizeGrubText(val: string): string {
  return val.replace(/["\\\r\n]/g, ' ').trim();
}

export function generateThemeTxt(ctx: TemplateContext): string {
  const { palette, layout, fontFamilyName } = ctx;
  const safeTitle = sanitizeGrubText(layout.menuTitle) || 'GRUB Studio';
  const safeSubtitle =
    sanitizeGrubText(layout.menuSubtitle) || 'Select an operating system or recovery target';
  const safeFooter =
    sanitizeGrubText(layout.footerHint) ||
    'Up / Down: Select    Enter: Boot    E: Edit Parameters    C: GRUB Console';
  const area = getMenuAreaForThemeTxt(layout);
  const accent = resolveActiveAccent(palette, layout);
  const fontPrefix = sanitizeGrubText(fontFamilyName) || 'JetBrains Mono SemiBold';
  const primaryTextHex =
    layout.textHexOverride && /^#[0-9A-Fa-f]{6}$/.test(layout.textHexOverride)
      ? layout.textHexOverride.toUpperCase()
      : palette.textPrimary.hex;
  const powerNote = layout.showPowerBar
    ? '# Note: Standard GRUB2 does not support independent clickable corner buttons.\n# Reboot (reboot) and Power Off (halt) are added as marked selectable entries in 40_custom.'
    : '';

  const timeoutLabelBlock = layout.showTimeoutLabel
    ? `
# Countdown progress label
+ label {
  id = "__timeout__"
  left = ${area.headerX}
  top = ${layout.panelY + layout.panelHeight - 66}
  width = ${area.headerW}
  height = 22
  text = "Booting default entry in %d seconds"
  font = "${fontPrefix} Regular 20"
  color = "${palette.textMuted.hex}"
  align = "left"
}
`
    : '';

  const progressBarBlock = layout.showProgressBar
    ? `
# Countdown progress bar
+ progress_bar {
  id = "__timeout__"
  left = ${area.headerX}
  top = ${layout.panelY + layout.panelHeight - 40}
  width = ${area.headerW}
  height = 24
  fg_color = "${accent.hex}"
  bg_color = "${palette.charcoal.hex}"
  border_color = "${palette.borderGlass.hex}"
  bar_style = "glass/progress_bar_*.png"
  highlight_style = "glass/progress_frame_*.png"
}
`
    : '';

  const footerHintBlock = layout.showFooterHint
    ? `
# Bottom keyboard navigation hint
+ label {
  left = 96
  top = 1032
  width = 1080
  height = 26
  text = "${safeFooter}"
  font = "${fontPrefix} Regular 20"
  color = "${palette.textMuted.hex}"
  align = "left"
}
`
    : '';

  return `# ==============================================================================
# GRUB Studio — Glassmorphism GRUB2 Theme
# Preset: ${layout.presetId} (${layout.archetype} / ${layout.tintMode})
# Target Resolution: ${layout.targetResolution} (Default Timeout: ${layout.bootTimeoutSec}s)
# Font Family: ${fontPrefix}
# Accent Glow: ${accent.hex}
# ==============================================================================
${powerNote}

# Global properties
title-text: ""
desktop-image: "background/lucy_glass_background.png"
desktop-color: "${palette.charcoal.hex}"

# Typography (PF2 files generated via scripts/convert-fonts.sh)
terminal-font: "${fontPrefix} Regular 20"
terminal-left: "8%"
terminal-top: "12%"
terminal-width: "84%"
terminal-height: "76%"
terminal-border: "0"

# Header title label inside pre-rendered glass panel
+ label {
  left = ${area.headerX}
  top = ${area.headerY}
  width = ${area.headerW}
  height = 42
  text = "${safeTitle}"
  font = "${fontPrefix} Regular 32"
  color = "${primaryTextHex}"
  align = "left"
}

# Header subtitle
+ label {
  left = ${area.headerX}
  top = ${area.headerY + 42}
  width = ${area.headerW}
  height = 28
  text = "${safeSubtitle}"
  font = "${fontPrefix} Regular 20"
  color = "${palette.textSecondary.hex}"
  align = "left"
}

# Decorative hairline separator
+ image {
  left = ${area.headerX}
  top = ${area.headerY + 78}
  width = ${area.headerW}
  height = 2
  file = "glass/separator.png"
}

# Main interactive GRUB boot menu
+ boot_menu {
  left = ${area.left}
  top = ${area.top}
  width = ${area.width}
  height = ${area.height}

  item_font = "${fontPrefix} Regular ${layout.itemFontSize}"
  item_color = "${palette.textSecondary.hex}"
  selected_item_font = "${fontPrefix} Regular ${layout.selectedFontSize}"
  selected_item_color = "${primaryTextHex}"

  icon_width = ${layout.iconSize}
  icon_height = ${layout.iconSize}
  item_icon_space = 18
  item_height = ${layout.itemHeight}
  item_padding = ${layout.itemPadding}
  item_spacing = ${layout.itemSpacing}

  menu_pixmap_style = "glass/menu_box_*.png"
  selected_item_pixmap_style = "selection/select_*.png"

  scrollbar = ${layout.showScrollbar ? 'true' : 'false'}
  scrollbar_width = 10
  scrollbar_thumb = "glass/scrollbar_thumb_*.png"
}
${timeoutLabelBlock}${progressBarBlock}${footerHintBlock}`;
}

export function generateConvertFontsSh(ctx: TemplateContext): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Convert Circuit Forem source font files into GRUB2 PF2 bitmap fonts
# Required sizes: 20, 22, 24, 26, 28, 32 px
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "\${SCRIPT_DIR}/.." && pwd)"
SOURCE_DIR="\${1:-\${REPO_ROOT}/theme/fonts/source}"
OUTPUT_DIR="\${2:-\${REPO_ROOT}/theme/fonts/generated}"
SIZES=(20 22 24 26 28 32)

if ! command -v grub-mkfont >/dev/null 2>&1; then
  cat >&2 <<'EOF'
ERROR: grub-mkfont was not found on this system.

Install GRUB font utilities for your Linux distribution:
  Ubuntu / Debian : sudo apt update && sudo apt install grub-common
  Arch Linux      : sudo pacman -S grub
  Fedora          : sudo dnf install grub2-tools
  openSUSE        : sudo zypper install grub2

After installation, re-run:
  ./scripts/convert-fonts.sh
EOF
  exit 1
fi

if [[ ! -d "\${SOURCE_DIR}" ]]; then
  echo "ERROR: Font source directory not found: \${SOURCE_DIR}" >&2
  exit 1
fi

FONT_FILE="\$(find "\${SOURCE_DIR}" -maxdepth 2 -type f \\( -iname '*.ttf' -o -iname '*.otf' \\) | sort | head -n 1 || true)"

if [[ -z "\${FONT_FILE}" ]]; then
  echo "ERROR: No .ttf or .otf source font found in \${SOURCE_DIR}" >&2
  exit 1
fi

mkdir -p "\${OUTPUT_DIR}"
echo "Source font : \${FONT_FILE}"
echo "Output dir  : \${OUTPUT_DIR}"

for size in "\${SIZES[@]}"; do
  out_file="\${OUTPUT_DIR}/circuit_forem_\${size}.pf2"
  echo "  -> Generating \$(basename "\${out_file}") (\${size}px)..."
  grub-mkfont --size="\${size}" --name="Circuit Forem Regular \${size}" --output="\${out_file}" "\${FONT_FILE}"
done

echo "Done. Generated \${#SIZES[@]} PF2 font files for ${ctx.fontFamilyName}."
`;
}

export function generateInstallSh(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Lucy Circuit Forem Glassmorphism GRUB Theme Installer
# Usage:
#   sudo ./install.sh
#   ./install.sh --dry-run
# ==============================================================================

THEME_NAME="lucy-circuit-forem"
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
THEME_SRC="\${SCRIPT_DIR}/theme"
DRY_RUN=0
MARKER_BEGIN="# BEGIN LUCY-CIRCUIT-FOREM-POWER"
MARKER_END="# END LUCY-CIRCUIT-FOREM-POWER"
GRUB_DEFAULT_FILE="/etc/default/grub"
GRUB_CUSTOM_FILE="/etc/grub.d/40_custom"
BACKUP_DIR="/var/backups/lucy-circuit-forem-grub"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"

for arg in "$@"; do
  case "\$arg" in
    --dry-run|-n)
      DRY_RUN=1
      ;;
    --help|-h)
      cat <<'EOF'
Lucy Circuit Forem GRUB Theme Installer

Options:
  --dry-run, -n   Print planned actions without modifying the system
  --help, -h      Show this help message

Usage:
  sudo ./install.sh
  ./install.sh --dry-run
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: \$arg" >&2
      exit 1
      ;;
  esac
done

run_cmd() {
  if [[ "\$DRY_RUN" -eq 1 ]]; then
    printf "[dry-run] %s\\n" "$*"
  else
    "$@"
  fi
}

detect_distro() {
  if [[ -r /etc/os-release ]]; then
    # shellcheck disable=SC1091
    . /etc/os-release
    printf "%s" "\${ID:-unknown}"
  else
    printf "unknown"
  fi
}

detect_grub_dir() {
  if [[ -d /boot/grub ]]; then
    printf "/boot/grub"
  elif [[ -d /boot/grub2 ]]; then
    printf "/boot/grub2"
  else
    printf "/boot/grub"
  fi
}

detect_mkconfig_cmd() {
  if command -v update-grub >/dev/null 2>&1; then
    printf "update-grub"
  elif command -v grub-mkconfig >/dev/null 2>&1; then
    printf "grub-mkconfig"
  elif command -v grub2-mkconfig >/dev/null 2>&1; then
    printf "grub2-mkconfig"
  else
    printf ""
  fi
}

DISTRO="$(detect_distro)"
GRUB_DIR="$(detect_grub_dir)"
TARGET_THEME_DIR="\${GRUB_DIR}/themes/\${THEME_NAME}"
MKCONFIG_CMD="$(detect_mkconfig_cmd)"

echo "Lucy Circuit Forem GRUB Theme Installer"
echo "  Mode         : $( [[ "\$DRY_RUN" -eq 1 ]] && echo "dry-run (no changes)" || echo "live install" )"
echo "  Distribution : \${DISTRO}"
echo "  GRUB dir     : \${GRUB_DIR}"
echo "  Theme target : \${TARGET_THEME_DIR}"
echo "  Config tool  : \${MKCONFIG_CMD:-not detected}"

if [[ "\$DRY_RUN" -eq 0 && "\${EUID}" -ne 0 ]]; then
  echo "ERROR: Run with sudo to install system GRUB theme files, or use --dry-run." >&2
  exit 1
fi

if [[ ! -f "\${THEME_SRC}/theme.txt" ]]; then
  echo "ERROR: Missing \${THEME_SRC}/theme.txt" >&2
  exit 1
fi

# 1. Check grub-mkfont & generate PF2 fonts
if command -v grub-mkfont >/dev/null 2>&1; then
  if [[ "\$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] Would run \${SCRIPT_DIR}/scripts/convert-fonts.sh to generate PF2 fonts (20,22,24,26,28,32px)"
  else
    "\${SCRIPT_DIR}/scripts/convert-fonts.sh" "\${THEME_SRC}/fonts/source" "\${THEME_SRC}/fonts/generated"
  fi
else
  echo "WARNING: grub-mkfont is not installed. Install grub-common / grub / grub2-tools to generate PF2 fonts."
fi

# 2. Backup existing GRUB configuration
if [[ -f "\${GRUB_DEFAULT_FILE}" ]]; then
  run_cmd mkdir -p "\${BACKUP_DIR}"
  run_cmd cp -a "\${GRUB_DEFAULT_FILE}" "\${BACKUP_DIR}/grub.\${TIMESTAMP}.bak"
  if [[ -f "\${GRUB_CUSTOM_FILE}" ]]; then
    run_cmd cp -a "\${GRUB_CUSTOM_FILE}" "\${BACKUP_DIR}/40_custom.\${TIMESTAMP}.bak"
  fi
  echo "  Backup path  : \${BACKUP_DIR}"
fi

# 3. Copy theme files cleanly (idempotent replace of only this theme directory)
run_cmd mkdir -p "\${GRUB_DIR}/themes"
if [[ "\$DRY_RUN" -eq 1 ]]; then
  echo "[dry-run] Would replace \${TARGET_THEME_DIR} with contents of \${THEME_SRC}/"
else
  rm -rf "\${TARGET_THEME_DIR}"
  mkdir -p "\${TARGET_THEME_DIR}"
  cp -a "\${THEME_SRC}/." "\${TARGET_THEME_DIR}/"
  # Move generated PF2 fonts to theme root if present for reliable GRUB resolution
  if compgen -G "\${TARGET_THEME_DIR}/fonts/generated/*.pf2" >/dev/null; then
    cp -f "\${TARGET_THEME_DIR}/fonts/generated/"*.pf2 "\${TARGET_THEME_DIR}/"
  fi
fi

# 4. Safely update GRUB_THEME (and preserve all unrelated settings)
THEME_TXT_PATH="\${TARGET_THEME_DIR}/theme.txt"
if [[ "\$DRY_RUN" -eq 1 ]]; then
  echo "[dry-run] Would set GRUB_THEME=\"\${THEME_TXT_PATH}\" in \${GRUB_DEFAULT_FILE}"
  echo "[dry-run] Would ensure GRUB_GFXMODE=1920x1080,auto in \${GRUB_DEFAULT_FILE} if unset"
else
  touch "\${GRUB_DEFAULT_FILE}"
  TMP_GRUB="$(mktemp)"
  grep -vE '^\\s*GRUB_THEME=' "\${GRUB_DEFAULT_FILE}" > "\${TMP_GRUB}" || true
  printf 'GRUB_THEME="%s"\\n' "\${THEME_TXT_PATH}" >> "\${TMP_GRUB}"
  if ! grep -qE '^\\s*GRUB_GFXMODE=' "\${TMP_GRUB}"; then
    printf 'GRUB_GFXMODE="1920x1080,auto"\\n' >> "\${TMP_GRUB}"
  fi
  mv "\${TMP_GRUB}" "\${GRUB_DEFAULT_FILE}"
fi

# 5. Add idempotent marked power entries (Reboot & Power Off)
if [[ "\$DRY_RUN" -eq 1 ]]; then
  echo "[dry-run] Would refresh marked power entries (reboot / halt) in \${GRUB_CUSTOM_FILE}"
else
  mkdir -p "$(dirname "\${GRUB_CUSTOM_FILE}")"
  if [[ ! -f "\${GRUB_CUSTOM_FILE}" ]]; then
    printf '#!/bin/sh\\nexec tail -n +3 \$0\\n' > "\${GRUB_CUSTOM_FILE}"
    chmod +x "\${GRUB_CUSTOM_FILE}"
  fi
  TMP_CUSTOM="$(mktemp)"
  awk -v begin="\${MARKER_BEGIN}" -v end="\${MARKER_END}" '
    $0 == begin { skip = 1; next }
    $0 == end { skip = 0; next }
    !skip { print }
  ' "\${GRUB_CUSTOM_FILE}" > "\${TMP_CUSTOM}"
  cat >> "\${TMP_CUSTOM}" <<EOF
\${MARKER_BEGIN}
menuentry "Reboot" --class reboot {
  reboot
}
menuentry "Power Off" --class poweroff {
  halt
}
\${MARKER_END}
EOF
  mv "\${TMP_CUSTOM}" "\${GRUB_CUSTOM_FILE}"
  chmod +x "\${GRUB_CUSTOM_FILE}"
fi

# 6. Regenerate GRUB configuration
case "\${MKCONFIG_CMD}" in
  update-grub)
    run_cmd update-grub
    ;;
  grub-mkconfig)
    run_cmd grub-mkconfig -o "\${GRUB_DIR}/grub.cfg"
    ;;
  grub2-mkconfig)
    run_cmd grub2-mkconfig -o "\${GRUB_DIR}/grub.cfg"
    ;;
  *)
    echo "WARNING: No GRUB config generator found (update-grub / grub-mkconfig / grub2-mkconfig)."
    echo "Run your distribution's GRUB configuration update command manually."
    ;;
esac

echo "Installation complete. This script never reboots automatically."
`;
}

export function generateUninstallSh(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Lucy Circuit Forem Glassmorphism GRUB Theme Uninstaller
# Usage:
#   sudo ./uninstall.sh
#   ./uninstall.sh --dry-run
# ==============================================================================

THEME_NAME="lucy-circuit-forem"
DRY_RUN=0
MARKER_BEGIN="# BEGIN LUCY-CIRCUIT-FOREM-POWER"
MARKER_END="# END LUCY-CIRCUIT-FOREM-POWER"
GRUB_DEFAULT_FILE="/etc/default/grub"
GRUB_CUSTOM_FILE="/etc/grub.d/40_custom"
BACKUP_DIR="/var/backups/lucy-circuit-forem-grub"

for arg in "$@"; do
  case "\$arg" in
    --dry-run|-n) DRY_RUN=1 ;;
    --help|-h)
      echo "Usage: sudo ./uninstall.sh [--dry-run]"
      exit 0
      ;;
    *)
      echo "Unknown option: \$arg" >&2
      exit 1
      ;;
  esac
done

run_cmd() {
  if [[ "\$DRY_RUN" -eq 1 ]]; then
    printf "[dry-run] %s\\n" "$*"
  else
    "$@"
  fi
}

if [[ -d /boot/grub ]]; then
  GRUB_DIR="/boot/grub"
elif [[ -d /boot/grub2 ]]; then
  GRUB_DIR="/boot/grub2"
else
  GRUB_DIR="/boot/grub"
fi

if [[ "\$DRY_RUN" -eq 0 && "\${EUID}" -ne 0 ]]; then
  echo "ERROR: Run with sudo to remove installed GRUB theme files, or use --dry-run." >&2
  exit 1
fi

TARGET_THEME_DIR="\${GRUB_DIR}/themes/\${THEME_NAME}"
if [[ -d "\${TARGET_THEME_DIR}" || "\$DRY_RUN" -eq 1 ]]; then
  run_cmd rm -rf "\${TARGET_THEME_DIR}"
fi

# Remove only our GRUB_THEME reference (preserve unrelated user settings)
if [[ -f "\${GRUB_DEFAULT_FILE}" ]]; then
  if [[ "\$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] Would remove GRUB_THEME pointing to \${THEME_NAME} from \${GRUB_DEFAULT_FILE}"
  else
    TMP_GRUB="$(mktemp)"
    grep -vE "GRUB_THEME=.*\${THEME_NAME}" "\${GRUB_DEFAULT_FILE}" > "\${TMP_GRUB}" || true
    mv "\${TMP_GRUB}" "\${GRUB_DEFAULT_FILE}"
  fi
fi

# Remove only this project's marked power entries
if [[ -f "\${GRUB_CUSTOM_FILE}" ]]; then
  if [[ "\$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] Would strip \${MARKER_BEGIN} ... \${MARKER_END} block from \${GRUB_CUSTOM_FILE}"
  else
    TMP_CUSTOM="$(mktemp)"
    awk -v begin="\${MARKER_BEGIN}" -v end="\${MARKER_END}" '
      $0 == begin { skip = 1; next }
      $0 == end { skip = 0; next }
      !skip { print }
    ' "\${GRUB_CUSTOM_FILE}" > "\${TMP_CUSTOM}"
    mv "\${TMP_CUSTOM}" "\${GRUB_CUSTOM_FILE}"
    chmod +x "\${GRUB_CUSTOM_FILE}"
  fi
fi

if [[ -d "\${BACKUP_DIR}" ]]; then
  echo "Note: Original backups remain preserved at \${BACKUP_DIR}"
fi

if command -v update-grub >/dev/null 2>&1; then
  run_cmd update-grub
elif command -v grub-mkconfig >/dev/null 2>&1; then
  run_cmd grub-mkconfig -o "\${GRUB_DIR}/grub.cfg"
elif command -v grub2-mkconfig >/dev/null 2>&1; then
  run_cmd grub2-mkconfig -o "\${GRUB_DIR}/grub.cfg"
fi

echo "Uninstall complete. This script never reboots automatically."
`;
}

export function generateBuildReleaseSh(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Build release-ready ZIP archive for GitHub Releases
# Output: releases/lucy-circuit-forem-grub-theme-v1.0.0.zip
# ==============================================================================

VERSION="\${1:-1.0.0}"
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "\${SCRIPT_DIR}/.." && pwd)"
OUT_DIR="\${REPO_ROOT}/releases"
ARCHIVE_NAME="lucy-circuit-forem-grub-theme-v\${VERSION}.zip"
ARCHIVE_PATH="\${OUT_DIR}/\${ARCHIVE_NAME}"
STAGE_DIR="$(mktemp -d)"

cleanup() {
  rm -rf "\${STAGE_DIR}"
}
trap cleanup EXIT

mkdir -p "\${OUT_DIR}"
mkdir -p "\${STAGE_DIR}/lucy-circuit-forem-grub-theme"

cp -a "\${REPO_ROOT}/." "\${STAGE_DIR}/lucy-circuit-forem-grub-theme/"
rm -rf \\
  "\${STAGE_DIR}/lucy-circuit-forem-grub-theme/.git" \\
  "\${STAGE_DIR}/lucy-circuit-forem-grub-theme/releases/"*.zip \\
  "\${STAGE_DIR}/lucy-circuit-forem-grub-theme/"*.tmp \\
  "\${STAGE_DIR}/lucy-circuit-forem-grub-theme/.DS_Store"

find "\${STAGE_DIR}" -name '__pycache__' -o -name '._*' -delete 2>/dev/null || true

if command -v zip >/dev/null 2>&1; then
  (cd "\${STAGE_DIR}" && zip -r -q "\${ARCHIVE_PATH}" "lucy-circuit-forem-grub-theme")
elif command -v python3 >/dev/null 2>&1; then
  python3 - "\${STAGE_DIR}/lucy-circuit-forem-grub-theme" "\${ARCHIVE_PATH}" <<'PY'
import os, sys, zipfile
src, dest = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dest, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if d not in {'.git', '__pycache__'}]
        for name in files:
            full = os.path.join(root, name)
            rel = os.path.relpath(full, os.path.dirname(src))
            zf.write(full, rel)
PY
else
  echo "ERROR: Neither zip nor python3 is available to create the release archive." >&2
  exit 1
fi

# Test archive integrity
if command -v unzip >/dev/null 2>&1; then
  unzip -tq "\${ARCHIVE_PATH}"
fi

echo "Release archive built and verified: \${ARCHIVE_PATH}"
`;
}

export function generateValidateThemeSh(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Validate Lucy Circuit Forem GRUB Theme Repository
# Distinguishes locally verified checks from live GRUB boot tests.
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "\${SCRIPT_DIR}/.." && pwd)"
THEME_DIR="\${REPO_ROOT}/theme"
ERRORS=0
WARNINGS=0

pass() { printf "[PASS] %s\\n" "$*"; }
warn() { printf "[WARN] %s\\n" "$*"; WARNINGS=$((WARNINGS + 1)); }
fail() { printf "[FAIL] %s\\n" "$*"; ERRORS=$((ERRORS + 1)); }

echo "=== Lucy Circuit Forem GRUB Theme Validation ==="

# 1. Wallpaper checks
for img in "background/lucy_boot_screen_1920x1080.png" "background/lucy_glass_background.png"; do
  if [[ -f "\${THEME_DIR}/\${img}" ]]; then
    if command -v file >/dev/null 2>&1; then
      info="$(file "\${THEME_DIR}/\${img}")"
      if printf "%s" "\${info}" | grep -q "1920 x 1080"; then
        pass "Wallpaper exists and is 1920x1080: \${img}"
      else
        warn "Wallpaper exists but dimensions differ from 1920x1080: \${info}"
      fi
    else
      pass "Wallpaper exists: \${img}"
    fi
  else
    fail "Missing required wallpaper: \${img}"
  fi
done

# 2. Font source & PF2 generation checks
FONT_COUNT="$(find "\${THEME_DIR}/fonts/source" -type f \\( -iname '*.ttf' -o -iname '*.otf' -o -iname '*.woff' -o -iname '*.woff2' \\) 2>/dev/null | wc -l | tr -d ' ')"
if [[ "\${FONT_COUNT}" -gt 0 ]]; then
  pass "Font source files present (\${FONT_COUNT})"
else
  fail "No Circuit Forem source font files found in theme/fonts/source/"
fi

PF2_COUNT="$(find "\${THEME_DIR}/fonts/generated" -type f -iname '*.pf2' 2>/dev/null | wc -l | tr -d ' ')"
if [[ "\${PF2_COUNT}" -ge 6 ]]; then
  pass "Generated PF2 fonts present (\${PF2_COUNT})"
elif command -v grub-mkfont >/dev/null 2>&1; then
  warn "Only \${PF2_COUNT} PF2 fonts found; run ./scripts/convert-fonts.sh"
else
  warn "PF2 fonts not yet generated because grub-mkfont is unavailable in this environment (\${PF2_COUNT}/6)"
fi

# 3. Theme.txt references
if [[ -f "\${THEME_DIR}/theme.txt" ]]; then
  pass "theme/theme.txt exists"
  while IFS= read -r ref; do
    ref_clean="\${ref//\\*/c}"
    if [[ -f "\${THEME_DIR}/\${ref_clean}" ]]; then
      pass "Asset reference resolved: \${ref}"
    else
      fail "Missing asset referenced in theme.txt: \${ref}"
    fi
  done < <(grep -oE '"(background|glass|selection|icons)/[^"]+"' "\${THEME_DIR}/theme.txt" | tr -d '"' | sort -u)
else
  fail "Missing theme/theme.txt"
fi

# 4. Icons directory
ICON_COUNT="$(find "\${THEME_DIR}/icons" -type f -iname '*.png' 2>/dev/null | wc -l | tr -d ' ')"
if [[ "\${ICON_COUNT}" -gt 0 ]]; then
  pass "Icon assets present (\${ICON_COUNT} PNG files)"
else
  fail "No PNG icons found in theme/icons/"
fi

# 5. Shell script syntax checks
for sh_file in "\${REPO_ROOT}/install.sh" "\${REPO_ROOT}/uninstall.sh" "\${REPO_ROOT}/scripts/"*.sh; do
  if [[ -f "\${sh_file}" ]]; then
    if bash -n "\${sh_file}"; then
      pass "Shell syntax valid: \$(basename "\${sh_file}")"
    else
      fail "Shell syntax error: \${sh_file}"
    fi
  fi
done

# 6. Installer dry-run check
if [[ -f "\${REPO_ROOT}/install.sh" ]]; then
  if bash "\${REPO_ROOT}/install.sh" --dry-run >/dev/null; then
    pass "Installer dry-run completed successfully"
  else
    fail "Installer dry-run failed"
  fi
fi

# 7. Release archive integrity (if present)
ZIP_FILE="\$(find "\${REPO_ROOT}/releases" -maxdepth 1 -name '*.zip' 2>/dev/null | head -n 1 || true)"
if [[ -n "\${ZIP_FILE}" ]]; then
  if command -v unzip >/dev/null 2>&1 && unzip -tq "\${ZIP_FILE}" >/dev/null; then
    pass "Release archive integrity verified: \$(basename "\${ZIP_FILE}")"
  else
    warn "Release archive present but unzip test skipped or failed: \$(basename "\${ZIP_FILE}")"
  fi
else
  warn "No release ZIP found in releases/ yet (run ./scripts/build-release.sh)"
fi

echo ""
echo "=== Checks Requiring a Live GRUB2 Boot Environment ==="
echo "[MANUAL] Visual alignment, font kerning, and glass contrast on target display"
echo "[MANUAL] UEFI / BIOS firmware boot entry rendering & icon mapping"
echo "[MANUAL] Execution of Reboot (reboot) and Power Off (halt) entries"
echo "[MANUAL] Timeout countdown accuracy and recovery menu navigation"
echo ""
echo "Summary: \${ERRORS} error(s), \${WARNINGS} warning(s)."
if [[ "\${ERRORS}" -gt 0 ]]; then
  exit 1
fi
`;
}

export function generatePreviewSh(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Reproducible Preview Generator Helper
# Note: Full frosted-glass compositing & 1920x1080 preview boards are built
# automatically from the original Lucy wallpaper and Circuit Forem font source.
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "\${SCRIPT_DIR}/.." && pwd)"
GLASS_BG="\${REPO_ROOT}/theme/background/lucy_glass_background.png"
ORIG_BG="\${REPO_ROOT}/theme/background/lucy_boot_screen_1920x1080.png"
PREVIEW_DIR="\${REPO_ROOT}/preview"

if ! command -v convert >/dev/null 2>&1; then
  echo "ERROR: ImageMagick (convert) is required to regenerate previews locally." >&2
  exit 1
fi

mkdir -p "\${PREVIEW_DIR}"
cp -f "\${ORIG_BG}" "\${PREVIEW_DIR}/wallpaper-original.png"

FONT_FILE="\$(find "\${REPO_ROOT}/theme/fonts/source" -type f \\( -iname '*.ttf' -o -iname '*.otf' \\) | head -n 1 || true)"
FONT_ARG=()
if [[ -n "\${FONT_FILE}" ]]; then
  FONT_ARG=(-font "\${FONT_FILE}")
fi

convert "\${GLASS_BG}" \\
  "\${FONT_ARG[@]}" \\
  -fill "#F1EFF5" -pointsize 32 -annotate +160+232 "SYSTEM SELECT" \\
  -fill "#C5BED2" -pointsize 18 -annotate +160+266 "Select an operating system or recovery target" \\
  -fill "#F1EFF5" -pointsize 24 -annotate +226+360 "Arch Linux" \\
  -fill "#C5BED2" -pointsize 24 -annotate +226+448 "Windows Boot Manager" \\
  -fill "#C5BED2" -pointsize 24 -annotate +226+536 "Ubuntu" \\
  -fill "#C5BED2" -pointsize 24 -annotate +226+624 "Advanced options" \\
  "\${PREVIEW_DIR}/boot-menu-preview.png"

echo "Preview written to \${PREVIEW_DIR}/boot-menu-preview.png (layout simulation)."
`;
}

export function generateAssetInventoryMd(ctx: TemplateContext): string {
  const rows = ctx.inventory
    .map(
      (item) =>
        `| \`${item.originalPath}\` | ${item.category} | ${
          item.width && item.height ? `${item.width}×${item.height}` : '—'
        } | ${(item.sizeBytes / 1024).toFixed(1)} KB | ${item.intendedUse} | \`${item.destinationPath}\` |`
    )
    .join('\n');

  return `# Asset Inventory

Every original asset extracted from \`assets.zip\` is preserved without modification and cataloged below.

| Original Filename | Type / Category | Dimensions | Size | Intended Use | Repository Destination |
| --- | --- | --- | --- | --- | --- |
${rows || '| *(none)* | — | — | — | — | — |'}

## Palette Sampled from Original Wallpaper

${ctx.palette.paletteSummary}

| Role | Name | Hex | Usage | Contrast |
| --- | --- | --- | --- | --- |
${ctx.palette.swatches
  .map(
    (sw) =>
      `| ${sw.role} | ${sw.name} | \`${sw.hex}\` | ${sw.usage} | ${sw.contrastVsText ?? '—'} |`
  )
  .join('\n')}
`;
}

export function generateReadmeMd(ctx: TemplateContext): string {
  return `# Lucy Circuit Forem GRUB Theme

A frosted-glass GRUB2 bootloader theme crafted around the original Lucy wallpaper, glass UI reference, and ${ctx.fontFamilyName} typography from your \`assets.zip\` archive.

![Boot Menu Preview](preview/boot-menu-preview.png)

> **Preview Disclaimer**: Images inside \`preview/\` are **1920×1080 layout simulations** composited directly from your original Lucy wallpaper and theme assets. They are not captures from a live hardware GRUB boot screen.

## Features

- **Wallpaper-matched glassmorphism**: Pre-renders Gaussian blur strictly inside the menu panel and power bar regions of \`theme/background/lucy_glass_background.png\` while keeping the surrounding Lucy artwork sharp.
- **Original assets preserved**: The source 1920×1080 wallpaper, Circuit Forem fonts, licenses, icons, and any additional files inside \`assets.zip\` remain unmodified.
- **Restrained sampled palette**: ${ctx.palette.paletteSummary}
- **${ctx.fontFamilyName} typography**: Includes \`scripts/convert-fonts.sh\` to generate all required PF2 bitmap sizes (\`20\`, \`22\`, \`24\`, \`26\`, \`28\`, \`32px\`).
- **Safe, idempotent installation**: Detects Linux distribution and GRUB directory, backs up existing config, supports \`--dry-run\`, preserves unrelated user settings, and never reboots automatically.
- **Power entries**: Adds marked selectable \`Reboot\` (\`reboot\`) and \`Power Off\` (\`halt\`) entries safely inside \`/etc/grub.d/40_custom\`.

## Visual Design

Standard GRUB2 does not support live browser-style \`backdrop-filter\` blur. To achieve an authentic frosted-glass aesthetic without harming readability:

1. \`theme/background/lucy_glass_background.png\` pre-renders the panel blur (${ctx.layout.blurRadius}px), translucent tint (${Math.round(ctx.layout.tintOpacity * 100)}%), subtle specular edge lighting, and hairline glass border.
2. \`theme/theme.txt\` positions the interactive GRUB \`boot_menu\`, labels, progress bar, and selection highlight directly over the glass geometry.
3. No bright blue or generic cyan cyberpunk styling is introduced.

### Screenshots (Layout Simulations)

| Full Boot Screen | Glass UI Detail |
| --- | --- |
| ![Boot Menu Preview](preview/boot-menu-preview.png) | ![Glass UI Detail](preview/glass-ui-detail.png) |

![Theme Overview](preview/theme-overview.png)

## Requirements

- GRUB2 with graphical theme support (\`gfxterm\`)
- 1920×1080 display mode recommended
- \`bash\`, \`grub-mkfont\` (from \`grub-common\` / \`grub\` / \`grub2-tools\`)

## Installation

\`\`\`bash
chmod +x install.sh uninstall.sh scripts/*.sh

# Preview actions without modifying your system
./install.sh --dry-run

# Install theme safely
sudo ./install.sh
\`\`\`

The installer automatically:
- Detects Ubuntu, Debian, Arch, or Fedora-style GRUB paths (\`/boot/grub\` or \`/boot/grub2\`)
- Checks for \`grub-mkfont\` and generates PF2 fonts if available
- Creates timestamped backups under \`/var/backups/lucy-circuit-forem-grub/\`
- Copies theme assets to \`<grub_dir>/themes/lucy-circuit-forem/\`
- Safely configures \`GRUB_THEME\` and adds marked \`Reboot\` / \`Power Off\` entries
- Regenerates \`grub.cfg\` without rebooting

### Manual Installation

See [\`docs/installation.md\`](docs/installation.md).

## Uninstallation

\`\`\`bash
./uninstall.sh --dry-run
sudo ./uninstall.sh
\`\`\`

Removes only this theme's directory, its \`GRUB_THEME\` reference, and its marked power entries while preserving unrelated GRUB settings and backups.

## Font Conversion

\`\`\`bash
./scripts/convert-fonts.sh
\`\`\`

${
  ctx.hasGrubMkfont
    ? `PF2 fonts generated during build: **${ctx.pf2GeneratedCount}/6**.`
    : `**Note**: \`grub-mkfont\` was not available in the build environment (${ctx.pf2GeneratedCount}/6 PF2 files pre-built). Run \`./scripts/convert-fonts.sh\` or \`sudo ./install.sh\` on your target Linux machine to generate all 6 PF2 sizes.`
}

## Power-Button Limitation

Standard GRUB2 does not support independent clickable corner buttons. This theme implements real selectable GRUB menu entries (\`Reboot\` using \`reboot\` and \`Power Off\` using \`halt\`) managed inside \`# BEGIN LUCY-CIRCUIT-FOREM-POWER\` / \`# END LUCY-CIRCUIT-FOREM-POWER\` markers in \`/etc/grub.d/40_custom\`.

## Supported Resolutions

Primary target: **1920×1080** (\`GRUB_GFXMODE=1920x1080,auto\`). Other 16:9 resolutions scale proportionally when supported by UEFI GOP firmware.

## Validation

\`\`\`bash
./scripts/validate-theme.sh
\`\`\`

## Troubleshooting & Recovery

See [\`docs/troubleshooting.md\`](docs/troubleshooting.md) for backup restoration, missing \`grub-mkfont\`, and firmware resolution notes.

## GitHub Releases

Build the clean release archive via:

\`\`\`bash
./scripts/build-release.sh
\`\`\`

Output: \`releases/lucy-circuit-forem-grub-theme-v1.0.0.zip\`.

## Licensing & Credits

- Theme scripts, configuration, and documentation: MIT License (see \`LICENSE\`).
- Original Lucy wallpaper, glass UI reference, and ${ctx.fontFamilyName} font: subject to their original author/font license terms preserved in \`docs/font-licence.md\` and \`theme/fonts/source/\`.
`;
}

export function generateRepositoryDocs(ctx: TemplateContext): Record<string, string> {
  return {
    LICENSE: `MIT License

Copyright (c) 2026 Lucy Circuit Forem GRUB Theme Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of the theme scripts, GRUB configuration, and documentation (the "Software"),
to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or
sell copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

Note: Original artwork (Lucy wallpaper), icons, and Circuit Forem font files
remain subject to their respective original licenses. See docs/font-licence.md.
`,
    'CHANGELOG.md': `# Changelog

## v1.0.0 — 2026-12-29

- Initial fresh repository built exclusively from original \`assets.zip\` source assets.
- Generated pre-rendered 1920×1080 frosted-glass background (\`lucy_glass_background.png\`) matching sampled wallpaper colors.
- Preserved original Lucy wallpaper, icons, font source files, licenses, and glass reference unchanged.
- Added idempotent \`install.sh\` (with \`--dry-run\`) and \`uninstall.sh\` scripts.
- Added \`scripts/convert-fonts.sh\`, \`scripts/build-release.sh\`, \`scripts/validate-theme.sh\`, and \`scripts/generate-preview.sh\`.
- Added 1920×1080 preview simulations, full asset inventory, and release packaging.
`,
    'CONTRIBUTING.md': `# Contributing

1. Keep original source assets inside \`theme/fonts/source/\`, \`theme/background/lucy_boot_screen_1920x1080.png\`, and \`originals/\` unmodified.
2. Place derived visuals separately (\`lucy_glass_background.png\`, \`preview/*.png\`).
3. Run \`./scripts/validate-theme.sh\` before submitting pull requests.
4. Clearly label layout simulations and avoid presenting mockups as hardware GRUB captures.
5. Never hardcode OS entries for operating systems a user may not have installed.
`,
    'SECURITY.md': `# Security Policy

- \`install.sh\` and \`uninstall.sh\` back up \`/etc/default/grub\` and \`/etc/grub.d/40_custom\` before modification.
- Both scripts support \`--dry-run\` for safe review prior to running with \`sudo\`.
- Neither script ever downloads remote code or triggers automatic system reboots.
- Power entries only use standard built-in GRUB commands (\`reboot\` and \`halt\`).
`,
    '.gitignore': `.DS_Store
Thumbs.db
*.tmp
*.bak
__pycache__/
*.pyc
releases/*.zip
.env
node_modules/
`,
    'releases/README.txt': `GitHub Releases Directory
=========================

Run ./scripts/build-release.sh from the repository root to generate:

  releases/lucy-circuit-forem-grub-theme-v1.0.0.zip

Attach that ZIP archive directly to a GitHub Release tag (e.g. v1.0.0).
`,
    'theme/fonts/generated/README.txt': ctx.hasGrubMkfont
      ? `PF2 fonts generated successfully (${ctx.pf2GeneratedCount}/6 files).\n`
      : `PF2 bitmap fonts have not yet been pre-generated because grub-mkfont was not\ninstalled in the build environment.\n\nOn your Linux system, run:\n  ./scripts/convert-fonts.sh\n\nOr let sudo ./install.sh generate them automatically during installation.\n`,
    'docs/installation.md': `# Installation Guide

## Automated Installation (Recommended)

\`\`\`bash
chmod +x install.sh scripts/*.sh
./install.sh --dry-run
sudo ./install.sh
\`\`\`

## Manual Installation

1. Generate PF2 fonts (requires \`grub-mkfont\`):
   \`\`\`bash
   ./scripts/convert-fonts.sh
   \`\`\`
2. Copy the theme directory:
   \`\`\`bash
   sudo mkdir -p /boot/grub/themes/lucy-circuit-forem
   sudo cp -a theme/. /boot/grub/themes/lucy-circuit-forem/
   sudo cp -f theme/fonts/generated/*.pf2 /boot/grub/themes/lucy-circuit-forem/
   \`\`\`
3. Edit \`/etc/default/grub\` and set:
   \`\`\`ini
   GRUB_THEME="/boot/grub/themes/lucy-circuit-forem/theme.txt"
   GRUB_GFXMODE="1920x1080,auto"
   \`\`\`
4. Regenerate GRUB configuration:
   - Ubuntu / Debian: \`sudo update-grub\`
   - Arch Linux: \`sudo grub-mkconfig -o /boot/grub/grub.cfg\`
   - Fedora: \`sudo grub2-mkconfig -o /boot/grub2/grub.cfg\`
`,
    'docs/troubleshooting.md': `# Troubleshooting & Recovery

## grub-mkfont not found

Install the package for your distribution and re-run \`./scripts/convert-fonts.sh\`:
- Ubuntu / Debian: \`sudo apt install grub-common\`
- Arch Linux: \`sudo pacman -S grub\`
- Fedora: \`sudo dnf install grub2-tools\`

## Theme displays at wrong resolution

Ensure your UEFI firmware supports 1920×1080 GOP output and check:
\`\`\`ini
GRUB_GFXMODE="1920x1080,auto"
GRUB_GFXPAYLOAD_LINUX="keep"
\`\`\`

## Restoring from backup

Backups created by \`install.sh\` live under \`/var/backups/lucy-circuit-forem-grub/\`. Copy the latest \`grub.<timestamp>.bak\` back to \`/etc/default/grub\` and re-run \`update-grub\` or \`grub-mkconfig\`.

## Preview font note

${
  ctx.usedRealFontInPreview
    ? 'Layout previews were rendered directly using the extracted Circuit Forem source font.'
    : 'Preview text fell back to system sans/mono rendering because the extracted font could not be loaded by ImageMagick in the build container. Run `./scripts/generate-preview.sh` locally if desired.'
}
`,
    'docs/font-licence.md': `# Font Licence & Redistribution Notes

Font family detected: **${ctx.fontFamilyName}**
Primary source file: **${ctx.fontPrimaryFilename ?? 'See theme/fonts/source/'}**

${ctx.fontLicenseNotes}

Always review the original licence files preserved inside \`theme/fonts/source/\` before redistributing generated PF2 font binaries in public repositories or releases.
`,
    'docs/design-notes.md': `# Design Notes

## Palette Strategy

${ctx.palette.paletteSummary}

No bright blue or cyan cyberpunk styling is introduced. Every glass surface, border highlight, selection fill, and progress bar tone derives from the actual Lucy wallpaper pixels.

## Pre-Rendered Frosted Glass

GRUB2 lacks real-time \`backdrop-filter\` support. Blur (${ctx.layout.blurRadius}px) is clipped to the menu panel (\`${ctx.layout.panelWidth}×${ctx.layout.panelHeight}px\` at \`${ctx.layout.panelX}, ${ctx.layout.panelY}\`) and power bar inside \`theme/background/lucy_glass_background.png\`, leaving the rest of the artwork sharp.

## Power Menu Limitation

Standard GRUB2 menus navigate linearly with arrow keys and do not render independent clickable corner buttons. \`Reboot\` (\`reboot\`) and \`Power Off\` (\`halt\`) are therefore added as marked selectable entries in \`/etc/grub.d/40_custom\`.
`,
    'docs/asset-inventory.md': generateAssetInventoryMd(ctx),
  };
}
