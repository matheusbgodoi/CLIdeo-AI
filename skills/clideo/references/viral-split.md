# Preset — viral split-screen edit

The author asks for it in Portuguese as "edição viral tela dividida".

Tags: [H] heuristic; every other number is measured in the reference reel (sources.md).

Status: **default preset** for Matheus's talking-head reels. Approved and posted by him on 2026-11-01 ("ficou PERFEITO! postei" — "it came out PERFECT! I posted it"). Reference reel: "5 repos" — composition, spec and audio plan in `examples/five-repos/`. When a request does not name another style, edit with this recipe; deviate only where the take forces it, and say where.

## 1. Shape
| Beat | Stage | Captions | Audio |
|---|---|---|---|
| **Hook** (first ~3 s) | `full`, zoom 1.15, face + text on frame 1 | `hook` glow, one palette, keyword as hero | voice only, or music intro |
| **Visual payoff** (right after the hook) | `split` with the most striking b-roll (keyed character, reveal) | `simple`; the punchline `editorial` | whoosh in; **music drop on the reveal**, impact SFX |
| **Each item: problem** | `full`, punch-in alternating 1.15 / 1.25 | `simple` | — |
| **Each item: answer** ("use esse aqui" — "use this one", pointing up) | `split`: page / product / clip on top, GitHub badge `owner / name` | `simple`; the claim with a number or a contrast → `editorial` | whoosh on every mode change |
| **CTA** | `full`, close-up zoom 1.32 | `cta` editorial, keyword hero in the accent colour | music out under the last words |

Rhythm: no shot holds more than ~6 s without a mode change, punch-in or panel swap [H, matches the reference reel]. Mode changes land on cut points to hide the jump; cuts inside a mode get a hard punch (1.00 → 1.07 in split, 1.15 ↔ 1.25 in full).

## 2. Fixed values (from the approved reel)
- **Geometry** (`StageGeometry`): `seamY 1000`, `fadePx 230`, `headGap 18`, `transitionMs 450`, `chinGap 26`, `splitCaptionTop 650`; face measured per take (layouts.md §3).
- **Captions**: one baseline at y 1000 for every card (`CaptionTrack anchor`); `serifFont: "chamberi"`; hook palette `orange`; CTA accent `#E8825F`; about 5 editorial lines per minute, never two in a row (the reference reel's density) [H].
- **Top panel**: badge at y 446, subject centred ≈ y 650; keyed subjects on the speaker's own room blurred (`scale 1.35, blur 30px, brightness .62`); page b-roll with spotlight + underline on the line being spoken.
- **Transitions**: cubic in-out ease over 450 ms, panel slides from the top edge; inside a continuous split a new panel enters with `rise`, or `cut` when it brings its own flash.
- **Audio**: voice chain on (`level: true`); trap / hip-hop instrumental slowed, `gainDb −7`, `duck` with `duckRatio 3`, `duckThreshold 0.05` (≈ 12.5 LU under the voice), `fadeInS 0.3`, `fadeOutS 0.8`, `offsetS = dropInTrack − revealTime`; whoosh −14 dB on hard mode changes, soft whoosh −16/−17 dB on panel swaps, impact −10 dB on the reveal; b-roll clip audio −16 to −20 dB; final −14 LUFS, TP −1.5.
- **Delivery**: `~/Desktop/<title> - final.mp4` + `<title> - no music.mp4` (file names in the user's language: Matheus gets `<title> - sem musica.mp4`), 1080×1920 H.264 yuv420p.

## 3. Build it
1. Copy `examples/five-repos/five-repos.tsx` to `src/clideo/projects/<reel-id>.tsx`; replace `GEO.face` with the new take's measurement, then `SEGMENTS`, the panels and the asset folder.
2. Copy `examples/five-repos/spec.json` and `audio-plan.json` as starting points; remap word indices and timings to the new cut (never reuse the old numbers blindly).
3. Run the normal workflow (workflow.md): plan → check → QA render with `showSafeZones` → full render → mix → finalize → re-transcribe and diff → contact sheet.

## 4. What made it work (keep these)
- The split appears on the first concrete visual promise, right after the hook card leaves — never under the hook.
- The b-roll's key moment is timed to a spoken word (`startFrom = e − (w − p)`, broll.md), and the music drop shares that frame.
- Real proof on every answer: the actual repo page or the tool's own output, with the badge naming it.
- Captions never move and never cover the face, so the eye stays on one spot while panels change above.

## 5. Variant — with animation (approved 2026-11-02)
"Edição viral tela dividida com animação": the same shape, but a panel whose line is a metaphor or a count gets a drawn sketchbook animation taped over the blurred room instead of a stock clip (`PaperCard`, animated-broll.md). The draw-on lands on the setup word and the colour/payoff on the punch word (the cape flares on "poderes"); repos and products keep their real page captures and badges. Example: `examples/animated-broll/superpoderes/`.
