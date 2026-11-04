# Motion overlays — illustrating what is said

House rules for motion overlays on a talking head (heuristics unless `sources.md` says otherwise).

## 1. Contract
- Inputs: the cut take, `words-cut.json`, the face box, fps. **Never alter the recording** — overlays are layers.
- Facts only from the transcript or the user's material. A figure that does not add up stays off screen and goes to the hand-off.
- Everything is a pure function of the frame: no `Date.now`, `Math.random`, CSS transitions or timers.

## 2. Treatment per line (A / B / C)
Give every transcript line one treatment plus a one-sentence reason:
- **A — Speaker**: nothing on top (besides captions). Opening, opinion, story, emotion, CTA, close.
- **B — Overlay**: one concrete thing on a transparent layer: counting number, object/logo, list building, arrow, product UI.
- **C — Cover**: opaque full-frame scene: numbers that compare, processes, how-it-works, UI walkthrough, anything with 3+ parts.

Rhythm for this speaker-led treatment: usually open on A and close on A · no A stretch > ~8 s · a cover lasts 3–8 s · never two covers back to back · a speaker sliver < 1 s between scenes reads as a flicker (make the scenes meet) · change treatment only at line boundaries · overlays ≤ ~20% of runtime (3–6 per minute at 3–5 s each).

Coexistence with the caption track: overlays and covers run under **`simple`** cards only. Legacy spoken-hook, editorial and CTA cards own the screen — no overlay while they show. A complementary `openingHook` is a separately planned headline beside simple speech captions; select A/B/C from the opening’s purpose (`edit-intent.md`) and reserve both headline and proof regions.

## 3. Choosing the representation — show, don't label
| Spoken pattern | Representation |
|---|---|
| Number, %, price, rank | Count-up that lands on the spoken word |
| X vs Y, before/after | Split comparison |
| List of 3+, sequence | Steps building one per phrase |
| How X works | Process boxes (big icon + verb, arrows); the item travels into the active box |
| Product / app | Real UI in a phone frame, large (~940 px wide), marker sweep on the spoken phrase |
| Named thing | The object itself or its logo |
| Emphasis / negation | Not an overlay — make it an editorial caption card |

- Never tile the spoken words as labels; depict the thing. Flat icons floating in empty space read as AI-made: use designed objects (material, one light direction, shadow) and check them in a 2× crop at phone size.
- One travelling subject: the same object/ids appear across scenes and change state; final numbers match earlier ones.
- Surfaces light or brand-coloured by default; neon on black, generic AI gradients and bloom only when the subject lives on dark.

## 4. Timing against word timestamps
- **Lead ~6 frames (200 ms @30)**: structure the eye prepares (card, axes, skeleton).
- **Sync to the word**: new facts must be *readable/settled* at the word onset — start the entrance early enough.
- **Gated**: an intentional punchline or negation waits for its actual reveal word. This is not a reason to delay the main useful answer; give value early and use later proof to deepen it.
- One new element per phrase. Text holds ≥ words/3 + 1 s. In a band, the outgoing element ends ≥ 0.55 s before the next one enters.

| Element | Timing |
|---|---|
| Card / phone entrance | 0.55 s, rise 36–60 px, scale .94→1, slight overshoot only on the box |
| Exit | 0.30 s, −18 px, no overshoot |
| Headline | per-word fade + 18 px rise, 0.5 s, 0.05 s stagger |
| Marker sweep | scaleX 0→1 in 0.4 s on the spoken phrase |
| Counter | ≥ 1.2 s roll, easeOutExpo, lands on the word, 1.08 pulse; tabular figures |
| Bars | 0.85 s ease-out-cubic |
| Punch-in (cheapest interrupt) | 1.00→1.12 on a spring, ζ ≈ 0.8 (damping ≈ 22.6 at stiffness 200) |
| Slow push instead of extra elements | 1.00→1.04 over the shot |

Easing: enter `cubic-bezier(0.16,1,0.3,1)` 300–550 ms · exit `(0.7,0,0.84,0)` 200–300 ms (exits 40–50% shorter) · move `(0.65,0,0.35,1)` · branded pop `(0.34,1.56,0.64,1)` 400–600 ms (icons/chips only, never readable text) · stagger 40–80 ms, total ≤ 700 ms. Springs closed-form (seekable), ζ 0.7–0.85 for anything with text.

Signature moves: leading edge moves first, trailing edge a beat later · container first, text after (old label gone before the box morphs) · motivated transitions (match cut, zoom-through, 0.4 s dip through the scene's own dark) — never a flat grey/white frame · zoom interpolated in log space.

## 5. Layout (1080×1920)
- Regions come from the safe zone (`safe-zones.md`) via `<SafeSlot slot="stage|lower-left|full" avoid={FACE}>`:
  - `stage`: y 420–960 full width — above the running captions.
  - `lower-left`: x 48–840, y 1100–1500 — lower thirds and chips, left of the button rail.
  - `full`: opaque covers (captions keep running on top).
- **Face box**: measure head + hair + margin on stills at ≥ 3 timestamps (e.g. `frame_sampler` with `timestamps`, or `face_tracker` — it may fall back to a Haar cascade, so verify by eye). Pass it as `avoid`; overlays never enter it.
- `avoid` takes a `SlotRect {left, top, width, height}`, not the stage's `FaceBox {x, y, top, bottom}`. Convert with a margin: `{ left: face.x − w/2, top: face.top − 40, width: w, height: face.bottom − face.top + 80 }` where `w` is the measured head width + 80. Under a zoomed stage, measure on the rendered frame.
- Weight: an overlay > 40% of the frame becomes a cover — make it opaque and treat it as C. An empty card shown > 0.6 s without content reads as a glitch.
- Minimum type at 1080 wide: body ≥ 34 px, labels ≥ 28 px, headlines ≥ 96 px. Spacing ≥ 24 px inside containers, ≥ 40 px between unrelated groups. One main read path per screen.

## 6. Building overlays (Remotion)
- Copy `templates/ReelWithOverlays.tsx` → `<engine workspace>/src/clideo/projects/<reel-id>.tsx`, register it in `projects/index.ts`, render that composition id with the same `plan.json`.
- `CaptionTrackVideo` draws `children` between the footage and the captions — overlays are always under the captions.
- Never take a library's default overlay positions as-is: an upper third that starts near y = 80 or a lower third reaching y ≈ 1600 lands in the Reels dead zones, and a right panel sits under the button rail — place by the safe boxes.
- Charts, stat reveals and comparison cards are built for each reel in the engine (restyled to the reel), never shipped with a library's default look.
- For HTML/GSAP-native ideas, render the overlay pass with `clideo create frames` and composite only if Remotion cannot express it.

## 7. Sound pairing
Every SFX is tied to a visual event (land, tap, count, stamp, whoosh on a camera move) — never on every jump cut. Details in `audio.md`.

## 8. QA for overlays
Stills at every anchor word at −0.12 / +0.06 / +0.30 s · face never covered · nothing in dead zones (render with `showSafeZones`) · literalness pass (would the overlay make sense with the sound off? does it repeat the voice word-for-word?) · facts pass · phone-size pass (~390 px wide). One or two concrete fixes per round, two to four rounds; write findings, not verdicts.

## 9. Anti-patterns
Neon on black by habit · word-label tiles · floating flat icons · stacked cards over a busy scene · overlapping labels inside a morphing box · metronomic cut rhythm · overlays during hook/editorial/CTA cards · invented numbers.
