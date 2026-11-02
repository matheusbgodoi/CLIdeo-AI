# CLIdeo AI logo

An SD card (the footage) with a pencil drawing the cut across it, and an AI sparkle — drawn in code with the vendored sketchbook kit (`skills/clideo/animate/styles/sketchbook`), so it boils and hatches like the animated b-roll.

| File | Use |
|---|---|
| `logo.png` | 1024×1024, rounded corners, transparent outside (avatar, social, icon) |
| `logo-256.png` | 256×256 of the same |
| `banner.png` | 1600×520, the README header (mark + hand-lettered name + tagline) |

Sources: `mark.js` (the mark, shared), `logo/` and `banner/` (one piece each). Re-render:

```bash
c() { node skills/clideo/scripts/clideo.mjs "$@"; }
c animate build docs/logo/logo   && c animate still docs/logo/logo 0 docs/logo/logo.png
c animate build docs/logo/banner && c animate still docs/logo/banner 0 docs/logo/banner.png
# then round the logo's corners (radius 200 px, transparent outside) and save logo-256.png
```
