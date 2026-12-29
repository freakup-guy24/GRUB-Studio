# Security Policy

## Reporting a Vulnerability

If you discover a security issue in **GRUB Studio**, please do not open a public issue with exploit details. Instead, contact the repository maintainer (**ASTRIX - ELARA**) privately through GitHub Security Advisories so the issue can be reviewed and fixed promptly.

## Built-in Security Controls

- Read-only Google Drive scope (`drive.readonly`), with OAuth access tokens stored strictly in memory.
- Constant-time session key validation (`crypto.timingSafeEqual`) for guest workspaces.
- Strict path confinement (`resolveSafeSubpath`) on archive extraction and repository file reads.
- Safe text sanitization when writing GRUB2 `theme.txt` properties.
- Upload size limits enforced on images, fonts, and ZIP archives.
