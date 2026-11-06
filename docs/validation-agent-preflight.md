# Agent dependency preflight validation

The `doctor` command checks the dependencies of the selected workflow without modifying the engine workspace. It returns structured results for agents and avoids repeating setup merely to discover machine state.

Validated locally on 2026-11-06:

- Baseline repository suite: 180 tests passed before the change.
- Final repository suite: 188 tests passed, no failures or skips.
- New CLI tests cover engine-independent planning, missing render dependencies, npx availability, media-aware ffprobe checks, selected transcription backend, mixing dependencies, invalid arguments and broken existing Python environments.
- The real machine passed dependency checks for plan, render, faster-whisper transcription and mixing. No render, browser session, model load/download or setup was performed.
- Documentation checks cover the CLI tables, relative links and the short skill router.

The doctor command bypasses release notices, including detached refresh or automatic update behavior. FFmpeg/ffprobe version probes and Python discovery have bounded timeouts; npx and Remotion are checked without launching them.

These checks do not prove model weights, GPU support, fonts, browser authorization or project-input readiness. Existing rendering still uses its configured Remotion runtime. No rendering engine or caption/audio behavior was changed, so no visual equivalence or render-speed claim is made.

Only the changed skill files are needed for a local installation: `scripts/clideo.mjs`, `scripts/doctor.mjs`, `SKILL.md`, `references/engine.md`, and `references/workflow.md`. Verify the installed originals match the base revision before copying. Preserve shared engine sources, media and compositions; do not run setup to apply this change.
