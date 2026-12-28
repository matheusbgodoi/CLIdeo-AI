# HyperFrames source study and CLIdeo adaptation

**Superseded in part on 2026-12-28:** HyperFrames 0.10.79 is now the renderer (studio-motion.md, "Evidence"). The decisions below record the November review; its "keep the Remotion contract" rows no longer apply.

Reviewed on 2026-11-06 at upstream commit `a81b34410868208035095fe454a09403bf4aaaba`. Primary source: https://github.com/heygen-com/hyperframes/tree/a81b34410868208035095fe454a09403bf4aaaba . Existing globally installed split creative/animation/core/media skills are an older organization; the current upstream consolidates much of that material in its main skill. No global HyperFrames installation was modified.

## Coverage and boundaries

The study inventoried the whole repository layout, package dependency boundaries, all top-level skills and registry categories. Detailed implementation inspection focused on native-frame measurement (probe, cuts, events, ink, audio sync), diff, runtime determinism, reverse lifecycle, and the creative/review references. This is not a claim that every source line, cloud adapter, UI component or registry item was individually audited or ported. These are distinct systems; "inside CLIdeo" means the useful workflow and original implementations below, not a rebranding of the entire upstream application.

Every top-level upstream skill was considered:

| Upstream skill | CLIdeo decision |
|---|---|
| hyperframes | Adapt frame-owned timing, stable scene/layer ownership, local assets, storyboard/specification and visual review into video-craft.md and reverse.md. Keep the existing Remotion contract, not HTML data attributes. |
| reverse-any-video | Adapt the complete agent loop: inspect → measure → reconstruct → compare → fix → disclose. Implement local commands in scripts/reference/; do not adopt the paid service/session gate. |
| hyperframes-cli | Adapt checks plus concrete visual evidence; preserve CLIdeo command names/install/update tooling. No upstream CLI dependency. |
| hyperframes-registry | Use its inventory as a study of visual vocabulary. Prefer approved CLIdeo components; no wholesale source import, add/catalog calls or search telemetry. |
| media-use | Adapt local asset/provenance principles. Preserve CLIdeo's existing audio, voice, LUT, cutout, SFX and media tools/providers. No automatic login, generation or billing. |
| style-sampling | Separate reusable visual grammar from source content. Preserve CLIdeo's approved styles. Paid series templates are not downloaded or recreated as copied source. |
| remotion-to-hyperframes | Consider its native/hosted/media editability distinction and equivalence checks; reject migration because CLIdeo keeps its engine. |
| figma | Consider frozen assets/tokens and element continuity across storyboard states. No Figma integration was requested or installed. |
| slideshow | Separate live interactive decks from rendered videos. No deck player, presenter UI or hotspot system was added to a video editor. |

## Engineering map

| Packages/areas | Responsibility and decision |
|---|---|
| cli | Command routing, measurement, comparison, media and service adapters. Study the measurement interfaces/tests; implement independent Python tools behind CLIdeo's existing CLI. |
| core | Composition/runtime/editor contracts. Transfer deterministic state and explicit editability principles; keep CLIdeo schemas. |
| parsers, lint, inspector | HTML/JS parsing, static contracts and runtime/layout inspection. Native reverse checks its own JSON/assets/timing; no imported HTML validator. |
| engine, producer | Seekable Puppeteer/Chrome frame capture, rendering orchestration and FFmpeg delivery. Keep existing CLIdeo engines; new reverse renderer is Pillow/FFmpeg and launches no browser. |
| sdk, sdk-playground | Framework-neutral editing and demos. Project JSON provides direct editable source; no external SDK/UI dependency. |
| player, studio, studio-server | Preview, timeline/editor and server. No duplicate editor/server added; source artifacts and CLIdeo review remain the interface. |
| shader-transitions | GPU/WebGL transitions. Use existing CLIdeo procedural/Blender sources when needed; not copied into native layer types. |
| aws-lambda, gcp-cloud-run | Distributed render providers and infrastructure. Not provisioned, installed or required for local reconstruction. |
| registry, examples, themes | Visual vocabulary and demonstration source. Cataloged for relevance; not vendored or represented as newly implemented CLIdeo effects. |
| scripts, test-utils, docs, releases | Packaging, contracts, tests, authoring docs and release practices. Keep CLIdeo's own test runner, docs checks, installer and release policy. |

## Primary source trail

Pinned base for the paths below: https://github.com/heygen-com/hyperframes/tree/a81b34410868208035095fe454a09403bf4aaaba

- `skills/reverse-any-video/SKILL.md` and `references/{start,match,people,animated}.md`: frame clock, consecutive strips, measured ink/caption bands, per-shot editability and fidelity loop. CLIdeo changes the people policy: use authorized local media rather than mandate a paid re-shoot.
- `skills/hyperframes/SKILL.md`, `references/{look,motion,story,sound,review,runtimes}.md` and type routes: portable creative direction, source-backed demonstrations, deterministic time, role-specific motion and concrete defect reports.
- `packages/cli/src/measure/{media,cuts,events,ink,sync,diff}.ts` and adjacent tests: representation and limits of native frame inspection, candidate cuts, spatial comparison and lag ambiguity.
- `packages/cli/src/commands/{measure,diff,reverse}.ts`, `commands/reverse/start.ts`: boundaries between local measurements, project sessions and paid services. CLIdeo has no such service session.
- `packages/*/package.json`, root `package.json` and the registry inventory: dependency graph and engineering boundaries summarized above.

## Implementation provenance

CLIdeo's code is original Python/Node glue written against its existing numpy/OpenCV/Pillow/FFmpeg toolchain. No upstream source, skill body, registry template, font, model, credential or paid asset is copied into the repository. HyperFrames is Copyright 2026 HeyGen, Inc., Apache-2.0; its identifiers/links here are attribution and engineering evidence, not a claim of affiliation. Upstream defaults are not user permissions and do not override CLIdeo's presets, brands, browser rules or media authorization.

## Explicit functional limits

The native layer renderer implements shapes, single-line text, images, videos and finite keyframes, not the whole HTML/GPU/editor platform. Complex drawings, shaders, masks or acting require source authored with existing CLIdeo tools and are integrated as media with their original source retained. The agent reconstructs the content; measurement tools do not automatically unflatten arbitrary video. Similarity metrics and heuristic cut candidates require visual inspection. VFR reconstruction requires a documented CFR copy. Audio-envelope lag may be ambiguous.
