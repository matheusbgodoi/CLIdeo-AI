# Animated b-roll — drawn animation that explains what is said

When the user asks for animation instead of (or besides) clips ("com animação explicando o que eu falo", "estilo sketch", "desenhado", "motion graphics no lugar do b-roll"), draw the panel content in code with the bundled animation toolkit (`animate/`, MIT; `animate/UPSTREAM.md`) and show it in the split panel as a taped sheet (`PaperCard`). Approved by the author on the "5 repos" reel (2026-11-02): `examples/animated-broll/superpoderes/`; four more panels from the posted "calendário 2030" reel: `calendario` (a desk calendar on 2030 whose pages flip back to 2027 on the word), `codigo` (a laptop types code that assembles a robot), `resultados` (bars: "IA de vídeo" vs `</>` code, the code bar overtakes on "melhores"), `trofeu` (a #1 trophy that gathers dust on "seis meses atrás").

![a drawn hero gets a cape on "superpoderes"](../../../docs/images/animated-broll.png)

## 1. When
- One panel per idea that a picture explains better than footage: a metaphor ("dei superpoderes" → the hero gets a cape), a count ("5 repositórios" → five tokens, a circled 5), a before/after, a flow.
- Real things stay real: a repo, a site or a product is a page capture or its own footage (broll.md); never draw a fake product screen. Drawn and real panels mix freely in one reel.
- No trademarked characters or logos you were not given: draw an original emblem (the example uses a lightning bolt, not a Superman "S").

## 2. Style — pick by what the line is about
Eight looks ship in `animate/styles/` (each with `STYLE.md` + its frame checklist, `kit.js`, `sample.png` and a demo that builds and renders in ~8 s). Read the style's `STYLE.md` before drawing; craft rules: `animate/craft.md`, `animate/grammar/FRAME.md`.

| Style | Look | Best for | Motion | In a reel |
|---|---|---|---|---|
| **sketchbook** (default) | graphite + one accent colour on a dotted page, hand lettering | metaphors, "I did X", counts, before/after — the author's approved look | on 2s | taped sheet (`PaperCard`) |
| crosshatch | boiling ink with hatch shading; warm paper / navy "inside the machine" | how something works inside, tech explainers | on 2s | taped sheet or full panel |
| cut-paper | torn paper, drop shadows, crayon, characters with faces | stories, history, playful topics | on 2s | full panel or full screen |
| riso | three-ink risograph print, halftones, misregistration | retail, products, offers, bold editorial beats | on 2s | full panel |
| math | manim-style: black stage, axes, graphs, colour-coded variables | numbers, growth, comparisons, formulas | on 1s | full panel (dark) |
| pixel | low-res eras upscaled nearest-neighbour | gaming, "the evolution of X", retro → modern | on 1s/2s | full panel or full screen |
| isometric (light / dark) | product line art, hairlines, white faces, one dark accent | products, infrastructure, "how it ships", SaaS | on 1s, spring settles | full panel |
| **painted storybook** | p5.brush watercolour fills, boiling ink lines, a character turned through drawn key views, 31 emotions and painted emotes, iris and brush-wipe transitions, no text | a character story: a mascot or a brand's characters living the idea (swamped → helped → relieved), openers, short animated films | on 1s, eased | full screen or full panel |
| **Golden Hour Anime** | hand-painted anime film: low sun, painted cloud bands, multiplane haze, dab foliage, cel-shaded characters with a warm ink line, bloom, grain | short character films, brand stories, openers — "more realistic, still animation" | camera on ones, acting on twos | full screen — `golden-hour-anime.md` |
| **Spot Ink** (v2) | white paper, black ink boiling on twos, manga hatching and focus lines, two spot colours (one per subject) painted off register; isometric 3D sets under an orbiting camera; robots per brand; energy entities (filament cloud, orb, tendrils) on a dark "inside the machine" paper | tech and AI news, "how it works inside", model vs model — the default "com animação" look on tech topics (approved 2026-11-03) | ink on twos, camera on ones, ease and whizz, a change every ~0.5–0.8 s | full split panel on a paper sheet (canvas 1080 × 1000) — `spot-ink.md` |
| **Morph UI · Mono / · Flood** | one UI shape morphing through app states, cursor-driven, on a beat grid; Mono clean (warm grey, black/white), Flood full and colourful | showing an app or a flow working, product b-roll, ads | springs, every beat | full screen or full panel — `morph-ui.md` |
| custom | a look measured from the user's references (`animate/new-style.md`) | matching a brand or a reference video | either | depends |

Paper looks sit naturally on the taped sheet; dark or full-bleed looks (math, pixel, isometric dark) go in the split panel as a plain b-roll clip or as a full-screen b-roll moment. One reel can mix styles only when each style owns a whole section (never alternate looks shot to shot).
A whole video in one style (an explainer, a history, a product story) is create mode: build it with the toolkit at 1080 × 1920 and add narration/captions with CLIdeo (`create.md`).

### Painted storybook (`clideo paint`)
A separate kit (vendored in `paint/`, MIT — `paint/UPSTREAM.md`): `clideo paint new <piece>` copies it to a working
folder; read the piece's `ANIMATION_GUIDE.md` first (storyboard → shot by shot → contact sheets → render), add the
user's characters as new files next to `src/clawd.js` (keep a brand's approved identity: shapes, colours, proportions),
`clideo paint render <piece> --sheet=… --out=…` to check, `--clip --out=out/video.mp4` to finish (1920×1080 by
default; set the canvas for 1080×1920). The picture has no audio: add sound per event with the SFX catalogue
(`sfx.md`; `docs/use-cases.md` "Sound on a silent animation or b-roll"). Measured on an M5: 50–110 ms per frame for the demo scene.

## 3. Gates inside a reel
The toolkit's own three check-ins (story, look, storyboard) are for standalone videos. Inside a reel the CLIdeo AI gates apply:
- **Gate 1 (edit plan)**: per animated panel — the spoken line, what is drawn, and the word each beat lands on. Add 2–3 stills (`clideo animate still`) when the user wants to see the look first.
- End-to-end delivery: draw, check the stills yourself against the style checklist, keep going.

## 4. Geometry and timing
- Canvas **1230 × 600 at 30 fps** (the reel's rate), shown as an **860 × 419** card at top 428 (`PaperCard` defaults): between the top dead zone (420) and the caption seam, so white captions never sit on the paper. Keep drawing inside x 40–1190, y 60–560 (the spiral binding takes the top ~50 px).
- Duration = the panel's segment length. `t = 0` is the segment's `fromMs`; a cue = `word.start − fromMs / 1000` from `words_cut.json`.
- Land one gesture per spoken beat: something is pencilled in while the setup word is said and inked/coloured on the payoff word (the cape flares on "poderes", 0.42 s); counts land on the number word. Leave the last ~0.3 s calm before the cut.
- The hero should read at phone size: radius ≥ 110 canvas px (≈ 77 px in the reel).

## 5. Build
```bash
PIECE=$CLIDEO_ENGINE/reels/<reel-id>/pieces/<name>
mkdir -p "$PIECE" && cp -R <skill-dir>/examples/animated-broll/superpoderes/. "$PIECE"   # or animate/styles/<style>/demo/
# edit piece.json (duration, frames), src/head.html (DURATION, cues), src/scenes.js (the drawing)
clideo animate build "$PIECE"
clideo animate still "$PIECE" 0.3,0.7,2.45,3.3 "$PIECE/look.png" --scale 0.5   # look at it; fix; repeat
clideo animate export "$PIECE" --no-audio --no-captions                       # -> $PIECE/renders/final.mp4
cp "$PIECE/renders/final.mp4" "$CLIDEO_ENGINE/public/clideo/<reel-id>/<name>.mp4"
```
- `clideo animate <tool>` runs any toolkit tool (`build`, `still`, `tile`, `export`, `review`, `storyboard`, `gallery`, `capture`, `beats`, `voice`…) with Playwright supplied by `clideo setup` (playwright-core driving the installed Chrome; `CHROME_BIN` overrides).
- Use `still` for checks: `tile` draws 9:16 tiles and squashes a wide canvas.
- Deterministic: seeded randomness only, never `Math.random()` or the clock (`animate/ANIMATE.md` non-negotiables). `tile` prints `deterministic: true`.
- Sound comes from the reel's mix, not the piece: whoosh on the panel cut, an impact on the payoff word (`clideo sfx`, audio.md).

## 6. Compose
In the per-reel composition, the panel keeps the blurred room behind the card and the white flash that hides the swap from the previous panel:
```tsx
import { PaperCard } from "../components/PaperCard";

const SketchPanel: PanelRenderer = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const flash = interpolate(frame, [0, 0.06 * fps, 0.5 * fps], [0.95, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill>
      <RoomBackdrop fromMs={4200} />
      <PaperCard src={A("superpoderes-sketch.mp4")} hitsS={[0.42]} />
      <AbsoluteFill style={{ background: "#FFFFFF", opacity: flash }} />
    </AbsoluteFill>
  );
};
```
`PaperCard` props: `src` (required), `width` 860, `height` 419 (keep the canvas aspect), `top` 428, `rotateDeg` −1.2, `tape` true, `enterS` 0.35 (settle-in), `hitsS` [] (2.5 % bumps on the payoff words, panel time). `RoomBackdrop` and `A` come from `examples/five-repos/five-repos.tsx`.

## 7. QA
- Render the segment with a second of context (`clideo render <id> plan.json seg.mp4 --frames=<from>-<to> --muted`) and a contact sheet: the card stays clear of the captions (editorial cards reach up to ≈ y 830 at the seam) and of the top dead zone; every beat lands on its word.
- Report the checks you ran; the toolkit's `review` (text/sound checks) is optional for a silent panel.
