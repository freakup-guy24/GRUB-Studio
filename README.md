<div align="center">

# GRUB Studio

**A visual studio for designing, customizing, previewing, and packaging frosted-glass GRUB2 boot themes.**

Created & maintained by **ASTRIX - ELARA**

![Version](https://img.shields.io/badge/version-1.0.0-B06BFF?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-1F2937?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-React%2019-3178C6?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-Express%20%2B%20Sharp-339933?style=flat-square)
![GRUB2](https://img.shields.io/badge/Target-GRUB2%20gfxterm-111827?style=flat-square)

<br />

<img src="public/assets/wallpapers/obsidian-silk.jpg" alt="GRUB Studio Preview Wallpaper" width="100%" />

</div>

---

## Overview

**GRUB Studio** lets you build clean, modern glassmorphism GRUB2 bootloader themes directly in the browser—with **no mandatory login or fixed archive name**. Start immediately with one of six curated high-resolution template wallpapers, upload your own background image, drop in custom fonts or any `.zip` theme pack, or optionally connect your own Google Drive in read-only mode.

When ready, GRUB Studio renders real 1920×1080 frosted-glass assets with `sharp`, validates shell syntax and installer dry-runs, and exports both a **release-ready ZIP** and a **complete GitHub repository archive** containing `theme/`, `install.sh`, `uninstall.sh`, font conversion scripts, and documentation.

---

## Key Features

- **56 Curated Glass UI Presets** across 8 categories (Reference Signatures, Dark Glass Rails, Vision & Mist Frost, Floating Pills & Docks, Squircle Modals, Minimal HUD, Editorial & Cinema, Signature Palettes)
- **10 Distinct Layout Archetypes** — `obsidian-rail`, `floating-dock`, `top-notch-glow`, `macos-frosted`, `liquid-pill`, `mist-frost`, `split-glass`, `minimal-bottom`, `center-card`, and `top-island`
- **5 Surface Tint Modes** — `obsidian`, `smoke`, `mist`, `plum`, and `mono`
- **6 Free Downloadable Template Wallpapers** bundled under `public/assets/wallpapers/`
- **Instant Local Uploads** — use any background image (`.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`), any font file (`.ttf`, `.otf`, `.pf2`, `.woff`, `.woff2`), or any `.zip` archive
- **Optional Google Drive Integration (Firebase Auth)** — read-only Drive browser lets you pull your own ZIP packs, fonts, and wallpapers directly
- **Full Visual Control**
  - Background grading: fit (`cover` / `contain` / `fill`), brightness, contrast, saturation, dim overlay, edge vignette, and global wallpaper blur
  - Glass surface: panel backdrop blur, tint opacity, perimeter rim border, top-right sheen, and active pill glow intensity
  - Colors: wallpaper-sampled automatic palette, quick swatches, custom accent glow picker, and custom text color override
  - Geometry: X/Y offset, width, height, and corner radius
  - Typography & spacing: font family switcher, title/subtitle/footer labels, item font size, selected font size, row height, row spacing, row padding, icon size, and boot timeout
  - Chrome toggles: `capsule` / `rounded` / `sharp` pills, `outline` / `original` icons, scrollbar, progress bar, countdown label, footer hint, left indicator bar, hairline dividers, count badge, Reboot/Power Off section, macOS traffic dots, glowing top notch beam, and boot timeout arc dial
  - Export options: custom theme archive slug and target display resolution profile (`1920x1080`, `2560x1440`, `1280x720`, `3840x2160`)
- **Automated Validation & Packaging** — generates `theme/theme.txt`, 9-slice glass and selection PNGs, outline icons, `install.sh` (with `--dry-run`), `uninstall.sh`, `scripts/convert-fonts.sh`, and verifies both output ZIP archives

---

## Included Template Wallpapers

| Preview | Name | Category | Suggested Tint | Suggested Accent |
| :---: | :--- | :--- | :---: | :---: |
| <img src="public/assets/wallpapers/obsidian-silk.jpg" width="160" alt="Obsidian Silk" /> | **Obsidian Silk** | Dark Minimal | `obsidian` | `#B06BFF` |
| <img src="public/assets/wallpapers/alpine-twilight.jpg" width="160" alt="Alpine Twilight" /> | **Alpine Twilight** | Landscape | `plum` | `#E292B6` |
| <img src="public/assets/wallpapers/misty-pine.jpg" width="160" alt="Misty Pine" /> | **Misty Pine** | Landscape | `smoke` | `#D4D4DC` |
| <img src="public/assets/wallpapers/brutalist-arch.jpg" width="160" alt="Brutalist Arch" /> | **Brutalist Arch** | Architecture | `obsidian` | `#E5C07B` |
| <img src="public/assets/wallpapers/nebula-velvet.jpg" width="160" alt="Nebula Velvet" /> | **Nebula Velvet** | Gradient | `plum` | `#C4B5FD` |
| <img src="public/assets/wallpapers/midnight-rain.jpg" width="160" alt="Midnight Rain" /> | **Midnight Rain** | City | `smoke` | `#F2A679` |

---

## Project Structure

```text
grub-studio/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.yml
│   │   └── feature_request.yml
│   └── workflows/
│       └── ci.yml                  # Typecheck & Vite production build check
├── public/
│   └── assets/
│       └── wallpapers/             # 6 bundled 16:9 template wallpapers
├── server/
│   ├── builder.ts                  # Session engine, ZIP extraction, PF2 hooks & validation
│   ├── graphics.ts                 # 1920×1080 Sharp renderer for all 10 glass archetypes
│   ├── palette.ts                  # Wallpaper pixel sampler & WCAG contrast helpers
│   └── templates.ts                # GRUB theme.txt, scripts & docs generators
├── src/
│   ├── components/
│   │   ├── AuthImage.tsx           # Authenticated/guest session image loader
│   │   ├── GlassTuningView.tsx     # Full collapsible customization panel
│   │   ├── InventoryView.tsx       # Searchable asset inventory table
│   │   ├── PresetGalleryView.tsx   # 56-preset gallery with search & live wallpaper cards
│   │   ├── PresetMiniPreview.tsx   # Instant CSS/SVG archetype previewer
│   │   ├── PreviewsView.tsx        # 1080p render inspector & dual ZIP downloads
│   │   ├── RepoFilesView.tsx       # Generated repository file explorer
│   │   ├── SignedOutScreen.tsx     # Landing page with instant templates & uploads
│   │   ├── ValidationView.tsx      # Automated checks & environment notes
│   │   └── WallpapersView.tsx      # Template gallery, custom uploads & Drive browser
│   ├── data/
│   │   ├── presets.ts              # 56 curated presets across 8 categories
│   │   └── wallpapers.ts           # Built-in wallpaper catalog
│   ├── lib/
│   │   └── api.ts                  # Typed client API for guest & Google Drive sessions
│   ├── types/
│   │   └── theme.ts                # Shared TypeScript interfaces
│   ├── App.tsx
│   ├── auth.ts                     # Optional Firebase Auth Google Drive connection
│   ├── index.css                   # Tailwind CSS v4 theme styles
│   └── main.tsx
├── index.html
├── server.ts                       # Express backend + Vite middleware
├── package.json
├── tsconfig.json
├── LICENSE
├── CONTRIBUTING.md
├── SECURITY.md
└── CHANGELOG.md
```

---

## Getting Started

### Prerequisites

- **Node.js 20+** (recommended: 22 LTS)
- **npm** or **bun**
- Optional on Linux for converting `.ttf`/`.otf` fonts into GRUB `.pf2` bitmaps inside generated themes:
  - Ubuntu / Debian: `sudo apt install grub-common`
  - Arch Linux: `sudo pacman -S grub`
  - Fedora: `sudo dnf install grub2-tools`

### Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure optional environment variables
cp .env.example .env

# 3. Run full-stack development server (Express + Vite on port 3000)
npm run dev
```

Open **http://localhost:3000** in your browser.

### Typecheck & Production Build

```bash
npm run lint    # tsc --noEmit
npm run build   # vite build -> dist/
NODE_ENV=production npx tsx server.ts
```

### Deploy Online

#### GitHub Pages (Free, Automatic — Recommended)

GRUB Studio includes a built-in **browser-native theme engine** (HTML5 Canvas + `JSZip` + `FontFace` API + direct Google Drive fetch) that automatically activates on static hosts with zero backend required.

1. Open your repository on GitHub: **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.

Every push to `main` automatically builds and publishes the live site to:
**`https://freakup-guy24.github.io/GRUB-Studio/`**

#### Optional Backend Hosting (Express + Sharp)

If you prefer server-side `sharp` rendering and optional `grub-mkfont` PF2 conversion:

- **Render:** Click **New → Blueprint** in Render, connect this GitHub repo (`render.yaml` is included), and deploy.
- **Railway / Fly.io / Any Docker Host:** Deploy straight from the included `Dockerfile`.

---

## Security

- **Optional Google Drive access** uses read-only scope (`drive.readonly`) and caches the access token strictly in memory (never written to `localStorage` or `sessionStorage`).
- **Guest sessions** are isolated by a cryptographically random 24-byte session key hashed with SHA-256 and verified using constant-time comparison (`crypto.timingSafeEqual`).
- **Archive safety** strictly rejects path traversal entries, Windows drive prefixes, and oversized payloads during extraction and file serving.
- **No hardcoded secrets** are committed to the repository.

See [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

---

## Contributing

Contributions, new UI presets, wallpaper templates, and bug fixes are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

---

## Author

**ASTRIX - ELARA**

## License

Licensed under the [MIT License](LICENSE) — Copyright © 2026 **ASTRIX - ELARA**.
