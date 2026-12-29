# Contributing to GRUB Studio

Thank you for contributing to **GRUB Studio** (maintained by **ASTRIX - ELARA**).

## Getting Started

1. Fork this repository and clone your fork locally.
2. Install dependencies with `npm install`.
3. Run the development server with `npm run dev`.
4. Before submitting changes, make sure both checks pass:
   ```bash
   npm run lint
   npm run build
   ```

## Contribution Guidelines

- Keep TypeScript types strict and avoid `any`.
- When adding new UI presets in `src/data/presets.ts`, choose an existing `PresetArchetype` or implement matching rendering support in both `server/graphics.ts` and `src/components/PresetMiniPreview.tsx`.
- Keep all uploaded or generated paths strictly confined via `resolveSafeSubpath`.
- Never commit secrets, personal `.env` files, or temporary ZIP archives.

## Pull Requests

- Use clear, descriptive commit messages.
- Briefly summarize what changed and include screenshots for visual updates.
