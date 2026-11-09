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

## 0.23.0 release preparation — 2026-11-06

- `package.json` and the skill's `VERSION` agree at `0.23.0`; the matching CHANGELOG section describes the new command.
- The complete repository suite passed again: 188 tests, no failures or skips, using an isolated `CLIDEO_ENGINE`.
- `setup.mjs --skip-pip --skip-npm --skip-animate --skip-paint` refreshed that isolated engine and passed `tsc --noEmit`. Existing pinned npm dependencies and portable fonts were copied into it from the local workspace before setup. This validates source/type integration with the available dependencies; it is not a clean dependency-install test.
- The new `doctor --for render --json` passed against the isolated engine without launching Remotion or a browser.
- The public `noir-cut render --scene title --word matheus --width 640` command produced the complete native title. `ffprobe` confirmed H.264, yuv420p, 640×360, 24 fps and 341 frames. A contact sheet generated from that actual clip was visually inspected: the opening burst, word assembly and colored letter morphs were present and legible. This is a native-render smoke test, not Remotion/caption equivalence validation.

The shared engine, installed skill, private media and active compositions were not deployment targets of these checks. Rendering through Remotion/Chromium and loading transcription models are outside this release-preparation validation. Publishing the release and updating installed copies are separate integration steps.
