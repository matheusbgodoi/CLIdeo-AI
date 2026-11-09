# CLIdeo 0.24.0 integration validation

Date: 2026-11-09. Scope: pinned Cinetic source, isolated film adapter, autonomous direction routing and existing-pipeline compatibility. Upstream commit: `f4bbfc844877891fe92279d47b7874fb44d485ae`.

## Automated and integration evidence

- Final `npm test`: **206 passed, 0 failed, 0 skipped**. Full output is retained with the validation project. Focused public-command tests cover non-destructive scaffold, malformed clocks/intervals/events, media copying/hash changes/path escapes, decoded frame mismatch, missing declared sounds, exact event offsets and source-head trimming.
- Real audio integration exports a straddling cue, mixes it through the existing `clideo mix` and decodes the result. It verifies silence before the picture insert, removal of a discarded tone, the retained tone and silence after the intended interval. A changed playback-rate variant failed before the final fix and passed after it.
- Existing shared-engine `node_modules/.bin/tsc --noEmit` passed without changing its source, packages, projects or media.
- Vendored source integrity test verifies every original upstream file's SHA-256; only the skill entry's filename changes. Four upstream blank-at-EOF whitespace findings were retained to preserve original bytes. Owned diff whitespace checks passed.
- Independent standards/spec reviewers found source-trim and missing-SFX failures, then a rate-adjusted trim edge. All were fixed and re-reviewed with no remaining reported defect in the reviewed scope.

## Real rendered output

- Isolated `film setup` installed the locked runtime and typechecked the full generated project on this Mac.
- Typography/seam example: actual H.264/yuv420p, 960×540, 30 fps, 180 decoded frames. Contact sheet inspected across both title animations and the velocity transition.
- Vertical variant: canonical Reels geometry, 540×960, 30 fps, 180 decoded frames. Guide still inspected. ProRes output decoded as `yuva444p12le`; the alpha scan observed transparent pixels.
- Existing `clideo blender comp` composited that alpha output over an illustrative background and produced a real H.264 composite. No Blender installation/render was needed for this existing compositing route.
- Authored browser-3D example: actual upstream `HeroObject`, explicit `draws3D('force')` assertion and visible observed tier **gpu**. Still inspected; H.264 video passed decoded 960×540 / 30 fps / 60-frame checks. This is a representative component test, not certification of every upstream 3D primitive or physical simulation.

The scenes are deliberately silent technical examples. No narration was generated and no paid service was invoked. They do not establish audience retention or certify every possible component/style combination. Custom scenes still require real layout/motion review and the outer finished video still needs its normal audio/caption/QA workflow.

## Installation and preserved artifacts

The verified skill was installed to `~/.agents/skills/clideo`, with Claude Code and Codex links. The installed CLI reported `0.24.0`; it created a fresh project from its own packaged example, installed the lock, typechecked and rendered a real still. Shared-engine setup was intentionally not repeated because its sources/dependencies did not change.

Editable validation source, outputs, QA and test logs: `~/Developer/clideo-engine/reels/clideo-motion-integration-20261109/source/film/`.

Illustrative demonstration copies: `~/Desktop/Clideo - Motion integrado/`.

The source branch and commits are retained locally. No remote push, tagged release, publication or production deployment was performed.
