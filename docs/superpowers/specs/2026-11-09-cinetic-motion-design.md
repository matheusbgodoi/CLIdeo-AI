# Autonomous direction and Cinetic motion integration

## Intent
Matheus explicitly requested incorporation after the source review: CLIdeo remains the single agent-facing video tool, autonomously combining editing, narration, motion graphics, existing illustrated styles and Blender. The user supplies the outcome and materials, not an engine selection or a manual production recipe. “Launch finish” means reusable choreography and finishing craft, not a restriction to launch videos.

## Design decisions
- Vendor the inspected Cinetic skill at commit `f4bbfc844877891fe92279d47b7874fb44d485ae`, with its license and an upstream manifest. The user's explicit reuse request establishes this documented exception to the repository's original-source convention. Keep upstream source unchanged and disable its competing automatic skill trigger by naming the file `UPSTREAM-SKILL.md`.
- Expose a single subordinate `clideo film` command for listing capabilities, creating an isolated Remotion project, installing its locked dependencies, checking, rendering/stills, inspecting output and exporting cues. Keep the existing engine and all existing commands unchanged.
- A CLIdeo-authored `clideo-film.json` owns composition dimensions, frame rate, duration, clock, scene intervals, provenance and picture events. The starter uses that exact metadata. A small editable composition exercises actual upstream easing/seams and accepts supplied local pictures/clips; the complete upstream source remains available for bespoke scenes and browser 3D.
- Keep incompatible React/Remotion/Three dependencies in the film project, never the shared CLIdeo engine. Lock the new runtime. Return silent picture and explicit event sidecars to CLIdeo's existing compositor/mixer; upstream sound or stylistic gates do not become CLIdeo defaults.
- Documentation teaches one autonomous decision loop, on-demand capability loading, voice/music/reference clock selection, real UI evidence, per-format composition, protected regions and bounded internal review. Planning files are internal checkpoints during end-to-end work, not repeated user approvals.

## Observable acceptance
- Real scaffold, typecheck and short video/still render on this Mac; decoded output matches the manifest. The scene uses upstream motion code.
- Public CLI rejects malformed timing, missing media, unsupported clocks and scene/event offsets. Cue export preserves exact frame-derived times and composition offsets for the existing mixer.
- Required checks fail explicitly; no upstream semicolon gate chain, missing report or partial audio can be mistaken for final acceptance. Technical inspection is distinguished from editorial/visual acceptance.
- Existing test suite and shared-engine typecheck pass; existing projects/media remain intact. Install the verified local skill so future sessions can use it.

## Approaches considered
A competing global Cinetic skill would duplicate authority and conflict with approved CLIdeo defaults. Rewriting the library would discard the requested source reuse. A pinned subordinate toolkit plus a CLIdeo adapter provides real implementation reuse, isolates compatibility risk and keeps the agent's decision authority in one place.

## Limits
Source availability does not imply every upstream template/3D configuration was visually certified. Browser 3D is distinct from Blender physics. File checks cannot prove storytelling quality or guaranteed reach. Source edits are allowed inside each generated project; vendor updates remain explicit and pinned.
