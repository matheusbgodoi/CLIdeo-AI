# Example — Spot Ink: "O GPT fez uma cirurgia em outra IA"

("GPT performed surgery on another AI".) A 40.3 s talking-head reel (1080×1920, 30 fps) in the viral split-screen
preset with Spot Ink panels (`references/spot-ink.md`): the news of MIT CSAIL researchers using GPT-6 Astra to edit
0.016 % of the weights of a small Qwen model (Qwen3.5-0.8B) stuck in reasoning loops, which took its MATH-500
accuracy from 7.9 % to 48.1 %. Animation style approved by Matheus on v2 (2026-11-03: "AMEI", "achei perfeito").

> **v3 (delivered 2026-11-04), after his notes on v2**: captions back to his CRIAs track (`spec-v3.json`, `CaptionTrack`
> with the new `contrast: "outline"`), the cartoon `PunchCaptions` only on four words (CIRURGIA, 0,02%, 6 VEZES, NA FONTE);
> the hook's caption kept to one-line simple cards so the energy merge stays visible; the film b-roll is the wide lab shot
> (Tony, Bruce and both AIs) growing to full screen, no hologram close-up; "Pesquisadores do MIT" lands the Screen3D camera
> on the four names (underlined one by one) and sketches the MIT logo on "MIT"; the EXPERIMENTO INICIAL stamp is smaller,
> lands on "experimento" and leaves before "mas pensa"; music "End of Line" (Daft Punk, TRON: Legacy) as a constant bed
> 10 LU under the voice (no duck), its section change on the full-screen lab; nine SFX only, each on an exact frame
> (`audio-plan-v3.json`: scalpel swipe, two stamps, two short pencil strokes, the lab reveal, the PESOS cut, the INSANO hit).

![the reel: hook, cirurgia, grafico, fonte, evolucao panels over the speaker](../../../../../docs/images/spot-ink-reel-strip.jpg)

## Story
Hook: a drawn surgery — GPT's robot cuts open another AI's head and its energy brain spills out → "it was like
Avengers: Age of Ultron" (the film's lab) → the MIT paper → who's who (GPT-6 Astra, a small Qwen stuck in a loop) →
title "PESOS / os neurônios da IA" (weights, the AI's neurons) → inside the machine: < 0.02 % of the weights edited →
the chart: 7.9 % → 48.1 %, ≈ 6× → "É insano isso" (this is insane) → "still an early experiment" (the paper's title,
"Sparks of…") → an AI fixing another AI at the source → how much this could speed up AI's own evolution (open
question, ends the loop).

## Beats (cut v2 times, s)
| From–to | Spoken (pt-BR) | Stage / panel | What it does |
|---|---|---|---|
| 0.00–3.44 | "O GPT acabou de fazer uma cirurgia em outra inteligência artificial." | split · Spot Ink `hook` | Frame one is already the iso operating room, camera orbiting: Astra's head snaps to camera on "GPT", the scalpel winds up on "acabou/fazer", the swipe with two inverted impact frames on "cirurgia", Qwen's lid pops and a purple energy brain swells; "outra" → the camera whizzes into the head through an iris onto the dark paper: cloud + Astra's orb, tendrils plug in; stamp "IA CONSERTANDO IA" at 2.6 |
| 3.44–5.85 | "Cara, isso foi muito tipo Vingadores Era de Ultron." | split · film | The lab scene (letterbox removed), slow push |
| 5.85–6.83 | (pause kept in the cut) | full screen · film | The two AIs alone, music drop; captions hidden |
| 6.83–8.40 | "Pesquisadores do MIT…" | split · page (`Screen3D` on the sheet) | The article's title page; "MIT CSAIL" circled on "MIT" (7.64) |
| 8.40–14.11 | "…usaram o GPT-6 Astra pra mudar pesos de um modelo pequeno do Qwen, que ele tava travado num looping de raciocínio." | split · Spot Ink `cirurgia` (punch 1.05 at the jump cut 9.50) | Astra lands with squash and dust, a "6" spins in and collapses into the label, tools fly into its grip, a grid of weight cubes rises; whip pan to a small Qwen on the table that shrinks under a dimension bracket, an energy halo races and morphs into ∞, stamp "PRESA EM REPETIÇÃO" |
| 14.11–16.79 | "Os pesos são como os neurônios da IA" | `ScalpelTitle` | "PESOS" assembled from weights, cut by the scalpel of light; sub "os neurônios da IA" |
| 16.79–20.21 | "e eles mexeram menos de 0,02%." | split · Spot Ink `dentro` (dark paper) | Orb strikes the cloud on "mexeram"; on "menos" the camera dives and the nebula collapses into 2 704 weight cubes; on "zero" 3 cubes twist blue and spring up, "< 0,02%" slams with "DOS PESOS · 0,016%" |
| 20.21–29.23 | "E com menos travamento, os acertos dos testes de matemática saíram de 8% pra mais de 40%… Isso foi uma melhoria de 6 vezes, cara." | split · Spot Ink `grafico` (punch 1.05 at 26.39, back at 28.73) | ∞ snaps into an arrow on "travamento"; whip pan to an iso bar chart "ACERTOS NO MATH-500": ANTES 7,9 %, DEPOIS DA EDIÇÃO 48,1 % (Astra stitches it with a tendril, count-up); six grey blocks stack; stamp "≈ 6× A TAXA DE ACERTO" |
| 29.23–30.23 | "É insano isso." | `ImpactTitle` | Manga title drop over the speaker; captions hidden |
| 30.23–32.56 | "Ainda é o experimento inicial, mas pensa," | split · page | The paper's "Sparks of…" title circled; stamp "EXPERIMENTO INICIAL / SPARKS = PRIMEIRAS FAÍSCAS" on "experimento" (31.0) |
| 32.56–36.92 | "uma IA resolvendo os problemas de outra IA direto na fonte, cara." | split · Spot Ink `fonte` (punch at the jump cut 34.82) | Iso dais, Astra plugs a probe into Qwen's hatch, knotted wires bubble out; dive through the hatch (morphs into an iris) into Qwen's source; the net goes chaos → order on "fonte", stamp "DIRETO NOS PESOS"; whip back out, Qwen hops happy |
| 36.92–40.30 | "Imagina quanto que isso pode acelerar a evolução das próprias IAs." | split · Spot Ink `evolucao` | Iso spiral staircase of robot heads fixing each other with a wrench; "acelerar" → comet, exponential spawn, whip up; "evolução" → a hybrid Astra/Qwen head with a starburst; "IAs" → a purple "?" stamp |

Speaker in the lower half the whole reel (`StageGeometry` in the composition: hair under the sheet ≈ 855, eyes ≈ 1215,
chin ≈ 1495).

![scene contact sheets: cirurgia](../../../../../docs/images/spot-ink-scene-cirurgia.jpg)
![dentro (dark paper)](../../../../../docs/images/spot-ink-scene-dentro.jpg)
![grafico](../../../../../docs/images/spot-ink-scene-grafico.jpg)
![fonte](../../../../../docs/images/spot-ink-scene-fonte.jpg)
![evolucao](../../../../../docs/images/spot-ink-scene-evolucao.jpg)

(Contact sheets from the dev harness: red = top dead zone, yellow = caption reach, grey = below the sheet.)

## What Matheus asked for, version by version
- **v1 → v2** (2026-11-03): animations too static and monotonous → ease-and-whizz cameras, constant change, morphs;
  expected 3D isometric → `spotink3d.ts`; energy entities as detailed energy clouds, sketch but more realistic →
  `spotinkEnergy.ts`; cut the gaps between words without speeding him up → `artifacts/cut_v2.py` (43.30 → 40.30 s);
  his face inside the safe zone, not competing with captions → the speaker always in the lower half; a cool animation
  on the hook; a title on "é insano" → `ImpactTitle`.
- **v2**: "AMEI", "achei perfeito" for the animation style.
- **v2 → v3** (2026-11-04): captions back to his CRIAs track (better contrast), the cartoon cards only on a few
  attention-grabbing words (`build_captions.py` now keeps 4); the 3-line hook card covered the energy merge — never
  cover the best animation; SFX: v2 had 87, too many, repeated and mistimed → very few, each on the exact frame of a
  big event; music audible as a constant bed that fits, no pumping duck; the film panel shows the wide scene with Tony
  Stark and both AIs instead of the hologram close-up.

## Files
| File | What |
|---|---|
| `gpt-cirurgia-ia.tsx` | the composition: stage segments, `inkPanel()` / `pagePanel()` / film panels, the sheet with its ink edge, the two title cards, captions, grain |
| `gpt-cirurgia-ia/scenes/*.ts` | the six Spot Ink scenes (`DURATION`, `CUES`, `DARK?`, `paint`) |
| `gpt-cirurgia-ia/captions.ts` | punch caption cards, generated by `artifacts/build_captions.py` |
| `artifacts/cut_v2.py` | the gap cut: pauses measured on a 10 ms envelope of the raw take (≤ −32 dB, ≥ 0.14 s) compressed to 0.09 s, never inside a word; needs `env10ms.npy` (not shipped) and `cuts.json` |
| `artifacts/cuts.json`, `cuts_v2.json` | v1 blocks; v2 pieces with reel start times |
| `artifacts/words_final_v2.json` | words of the v2 cut (the cue tables come from it) |
| `artifacts/build_captions.py` | caption cards by word index (v3 state: four cards) |
| `artifacts/spec.json`, `edit-plan.md` | v1 caption spec and edit plan (cut, stage, facts checked) |
| `artifacts/post-caption-instagram.txt` | the post caption |

Not shipped: the take, the film clips, the article captures, the music (commercial) and the SFX.

## Render
```bash
cp -R gpt-cirurgia-ia.tsx gpt-cirurgia-ia $CLIDEO_ENGINE/src/clideo/projects/   # register gpt-cirurgia-ia in projects/index.ts
# media in $CLIDEO_ENGINE/public/clideo/gpt-cirurgia-ia/: cut_video.mp4, avengers/*.mp4, sources/article-title.png
echo '{"blocks": [], "durationInSeconds": 40.3, "fps": 30}' > plan.json
clideo render gpt-cirurgia-ia plan.json picture.mp4 --muted
```
Rig sheet of the kit: `../spotink-sheet.tsx` (register `spotink-sheet`, render frame 12).
