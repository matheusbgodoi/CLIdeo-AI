# Autonomous direction and motion

CLI​deo is the single director for edit, create and mixed requests. Matheus requested autonomous integration of Cinetic on 2026-11-09. A request for a finished video delegates ordinary production decisions to the agent: interpret, plan, build, inspect, correct and deliver. Keep the plan and review evidence in the project; do not make the user choose a renderer, remember a style name, approve routine transitions or repeat an end-to-end instruction. A plan-only request stops at the plan. Ask only for indispensable missing facts, a consequential ambiguity or authorization outside the requested scope. Profiles supply defaults, never permissions.

## Resolve meaning before tools

Read the request, supplied material and applicable private profile. Record mode, purpose, audience, format, language, one supported promise, constraints and the intended viewer outcome. Precedence: explicit request, supplied reference/brand, applicable profile, approved CLIdeo defaults, then the agent's stated inference. A tool's house taste never outranks these.

Use one short direction for the whole film: focal subject, palette/font/material, camera language, motion character and sound role. Choose the representation separately for each scene. A useful scene has a cause, a visible action, a readable result and a transition motivated by the next idea. Do not assemble unrelated styles simply because several tools are available. “Launch finish” describes controlled choreography and finishing craft; these capabilities apply to explainers, reels, ads, tutorials, loops and other appropriate work.

## Capability routing

`clideo film list` returns the subordinate motion capability catalog. `adapter` means the default editable scene adapter exposes it; `custom-source` means the source is available for an authored scene, not a pre-certified effect with a universal JSON schema; `reference` means direction knowledge. Read only the selected references and implementations. The complete Cinetic source is at `cinetic/`, pinned and hash-recorded; its original skill is `cinetic/UPSTREAM-SKILL.md` for study, not another director.

| Narrative job | Route | Keep authoritative |
|---|---|---|
| Preserve and tighten recorded speech | Existing editing workflow, silence/transcript tools | Real words and measured cut edges |
| State or transform a short editorial idea | `film` kinetic type, existing approved title treatments | Source truth, reading hold, separate faithful captions |
| Carry an action/object into the next scene | `film` seams/shared elements, existing Morph UI | One direction, continuity and readable destination |
| Demonstrate an actual application | Captured real UI with authored camera/choreography | Real screens, actual control positions and supported behavior |
| Explain a relationship or mechanism | Spot Ink, sketchbook, diagrams, film motion when appropriate | Existing style identity and explanatory clarity |
| Show physical structure, realistic materials or simulation | Blender | Editable scene/cache, real scale, GPU render and alpha contract |
| Designed logo/object in browser 3D | Cinetic `fx/three` in an authored film scene | Explicit GL mode and observed result; no silent 2D substitute for promised 3D |
| Narration and localization | Existing ElevenLabs/local TTS and dubbing | Actual generated speech, pronunciation and measured anchors |
| Music/SFX | Existing beatgrid, SFX catalog/generation and mixer | Constant-bed conventions, meaningful picture events and decoded output |
| Reconstruct a supplied reference | Existing native reverse workflow | Measured reference frames, source framing and reference audio |

The original Cinetic palette bans, centered-text rules, mandatory music, generated-music prohibition, rebuilt product UI and random scene quotas are optional upstream house guidance. They are not CLIdeo correctness checks. Keep real UI captures for product proof; authored visual abstractions must be clearly illustrative. Keep existing approved styles as choices rather than giving every video a new global look. Choose no extra animation when the current picture already explains the beat.

## One primary clock

- **Voice:** recorded or generated spoken words own meaningful anchors. Generate/transcribe/check narration first. Place picture events at those words, then fit music. Preserve the original recording; do not regenerate it to fit a transition.
- **Music:** for a genuinely music-led piece, choose the authorized track, measure its beats/bars and derive integer scene boundaries. Give the content sufficient reading time. A soundtrack's availability is not permission for a paid generation or a download outside the task.
- **Reference:** source frames own timing. Rebuild observed motion; do not impose a new tempo or house pacing.

Store one clock in `clideo-film.json`. Scene `from` and event `frame` are integer frame boundaries. Compute each musical boundary from its original beat index; do not repeatedly add a rounded frame duration. A mixed reel can contain a music-led insert, but explicitly map its local frames to the final edit's start/trim. Meaningful narration still owns the outer edit. No second process silently retimes the authoritative timeline.

## Project and scene contract

Use [film.md](film.md) for exact commands and fields. Keep a new film under the current reel's `source/film/` or an equally explicit project source folder, not in the shared Remotion engine. Its React/Remotion/Three runtime is locked and isolated. The agent authors the spec and code; users continue to request outcomes in ordinary language.

Each scene records: stable id, narrative purpose, copy/asset source, frame interval, selected representation, protected face/caption/proof regions, reveal/reading hold, motivated transition and any actual picture events. Keep generated/editable source. A custom scene must be implemented before render; the adapter deliberately fails a bare `custom` placeholder.

`film render` emits **silent picture**, an `.events.json` sidecar and a technical `.qa.json` report. Opaque MP4 belongs in a deliberate cover or cropped panel. ProRes alpha requires `transparent: true`, `--alpha`, a MOV output and actual decoded transparent pixels. Return the clip to existing CLIdeo composition; maintain its frame rate or perform a deliberate frame-accurate conversion. Faithful captions stay in the outer composition at their established baseline.

`film cues` emits a raw existing-mixer SFX array. It only includes events with an explicitly selected `sound`. Reuse the same offset and source-head trim as the picture. No automatic whoosh/click is added just because a frame event exists. Local sounds are copied from input-spec-relative paths into the film, checked and exported as absolute local paths; catalog selections remain semantic IDs/searches. Exported clip bounds trim source audio against the actual picture insert, independently of the entire reel's start. Mix through `clideo mix`, then finalize/measure as usual. Keep narration, music and sounds out of the silent scene render to avoid double mixing.

## Internal production and review loop

1. Resolve the brief and direction; write assumptions/decisions. Choose the smallest useful capability set and record a fallback only when its explanatory job and style remain suitable.
2. Build a complete, understandable rough cut. For a chosen motion scene, render settled stills and transition-neighbor frames before expensive finishing. Inspect at phone size for vertical work, with CLIdeo safe zones and measured protected regions.
3. Inspect actual playback and the decoded mix. Judge meaning, evidence, reading time, continuity, pronunciation, caption fidelity, face/proof protection and visible sound causes. Technical pass, source lint and a contact sheet are separate forms of evidence.
4. Record defects as frame/time, object/region, observed problem and concrete correction. Fix broken content/readability/timing before decorative details. Recheck affected scenes and neighbors. Work within the requested/configured time and render budget; use a simpler honest treatment if the complex one cannot be completed. Do not upscale an unfinished draft and label it final.
5. Deliver the finished requested formats and post captions using the existing workflow. Record checks actually run and material remaining limits. A blocked optional effect should not stop a usable authorized video: choose a suitable available treatment and disclose the substitution. Missing essential facts or a required unachievable result require a concise clarification.

Do not trust upstream `npm run gates` or a successful partial sound exit as final acceptance. CLIdeo runs its own required checks with failure propagation. Upstream style metrics may be advisory; they do not prove factual correctness, audience retention, real physical simulation or good storytelling.

## Evidence and scope

Policy: Matheus's explicit request on 2026-11-09. Motion guidance: production heuristics and the inspected Cinetic implementation, not a promise of reach. Source provenance and limitations: [cinetic/UPSTREAM.md](../cinetic/UPSTREAM.md). CLIdeo's existing [video-craft.md](video-craft.md), [qa.md](qa.md) and target-platform guides remain applicable. Upstream references are loaded on demand, not dumped into every agent context.
