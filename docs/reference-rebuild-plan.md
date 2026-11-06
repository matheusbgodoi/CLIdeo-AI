# Native reference reconstruction — design and execution plan

Authorization: adapt and install HyperFrames reference reconstruction and useful video craft inside CLIdeo. CLIdeo is the sole interface. No HyperFrames runtime, paid services, telemetry, browser fallback or publication.

## Design

Add `clideo reverse`: local frame/ROI/ink measurement, editable scene/layer JSON, native Pillow/FFmpeg rendering, comparison of every aligned frame, spatial cells, cut candidates, picture duration and audio lag. Keep legacy `analyze` and its transcription/OCR compatible. Rational fps, native decoded frames and picture timestamps own timing; reject VFR for reconstruction rather than silently drift. Preserve the source hash and refuse project overwrite.

The agent authors layers from measured evidence; commands do not infer every semantic layer from arbitrary footage. Incomplete shots block delivery rendering. Reused media remain replaceable clips, never described as editable internal layers. Full-frame reference passthrough cannot count as reconstruction.

## Approaches

Runtime import conflicts with CLIdeo-only scope; docs alone would not improve executable evidence. Selected: original local tools, agent workflow, craft guidance and a source map pinned to upstream commit a81b34410868208035095fe454a09403bf4aaaba. No source vendoring.

## Plan

1. RED→GREEN: FFmpeg fixtures for rational fps, high-fps flash, ROI/ink, source preservation and overwrite rejection; implement media/measurement modules.
2. RED→GREEN: editable rendering and validation; identical/changed/shortened comparison, missing/extra cuts and audio offset/ambiguity; implement renderer/comparison.
3. Route commands, document workflow and portable craft, record upstream study, update version/notes.
4. Run full suite, inspect generated sheets, review diff, commit feature and install after inspecting installed copy for unique changes.

## Review focus

Rational fps/audio longer than video; VFR/rotation; ambiguous audio; invalid regions/assets/incomplete shots; source and user changes preserved.

## Progress

Initial checkout clean. Feature branch: feat/native-reference-rebuild. Installed CLIdeo 0.21.0 uses Remotion.

- Implementation complete: native reverse commands, editable layer render, portable craft and upstream source map.
- Review: Standards/Spec findings reproduced and fixed (output preservation, sidecar collision, narrow ROI, VFR layers, reference-derived passthrough).
- Visual validation: native independently authored synthetic reconstruction rendered, every frame compared, storyboard and difference sheet inspected. Review artifacts retained in the engine reels directory; see validation-0.22.0.md.
- Final repository verification: `npm test` passed all 180 tests, zero failures and zero skips; `git diff --check` clean.
- Installed 0.22.0 into ~/.agents/skills/clideo, with Codex/Claude links and ~/.local/bin/clideo. Compared installed baseline before replacement: no unique source changes.
- Installed CLI smoke: check → native render with original audio → every-frame compare passed on the synthetic fixture; audio-envelope lag measured as zero. Existing engine projects/dependencies were not replaced.
