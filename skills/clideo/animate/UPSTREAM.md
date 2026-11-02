# Vendored: cth9191/animate

The procedural animation toolkit Clideo uses for drawn b-roll (`references/animated-broll.md`).

- Source: https://github.com/cth9191/animate, path `plugins/animate/skills/animate/`
- Commit: `7e5eb56feb2dd573f890e1b7b34748af43d58263` (2026-10-05)
- License: MIT, Copyright (c) 2026 cth9191 (`LICENSE` in this folder, kept as shipped)

## Local changes
- `SKILL.md` renamed to `ANIMATE.md` (and the references to it), so skill installers do not register it as a second skill. Nothing else differs from the commit above.
- Run its tools through `clideo animate <tool> ...`: the CLI supplies Playwright (`playwright-core` installed by `clideo setup`, driving the installed Google Chrome / Chromium) so `npm i -g playwright` and `npx playwright install` are not needed.

## Updating
Copy the upstream folder over this one, rename `SKILL.md` again, keep `LICENSE`, update the commit above, run `npm test`.
