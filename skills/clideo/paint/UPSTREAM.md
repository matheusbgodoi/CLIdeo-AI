# Upstream

Vendored from **JohnHeibel/ClaudeAnimationBase** (MIT, Copyright (c) 2026 John Heibel), commit
`0ac8bf2b31942376cb6b8c4074715595d512acd2` (2026-09-24), via the user's clone in `~/Developer/video-references/`.

Copied unchanged: `LICENSE`, `ANIMATION_GUIDE.md`, `render.mjs`, `gpu_probe.mjs`, `studio.html`, `src/` (character,
engine, timeline, config, sheets, the demo scene), `docs/emotions.jpg`, `docs/views.jpg`.

Changed: `package.json` only — renamed, dependency versions pinned exactly (p5 2.3.3 LGPL-2.1, p5.brush 2.2.3 MIT,
puppeteer-core 25.11.0 Apache-2.0; npm packages installed by `clideo setup` into the user cache, not vendored).
Left out: `docs/emotions.webp` (6.7 MB animated sheet), `README.md`, `node_modules/`, `package-lock.json`.

To update: copy upstream again over these files, keep this list current, and re-run `clideo paint new` on a test piece.
CLIdeo code that drives it lives outside this folder (`scripts/paint.mjs`, `references/animated-broll.md`).
