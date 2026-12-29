# Use cases

Each case lists internal checkpoints (Gate 1 = resolved edit plan, Gate 2 = reviewed finished reel). A request for a finished video delegates routine production decisions to the agent; pause for plan review only when requested, or for indispensable facts/authorization. See `skills/clideo/references/direction-motion.md` for autonomous capability mixing.

## 1. Raw take → reel (main case)
> "Edit take-03.mp4 into a 30 s reel with the usual captions."
- Transcribe, build the content model, pick the hook and the payoff, plan cuts to ~30 s.
- **Gate 1**: cut list, caption spec (hook keyword + palette, editorial lines, CTA), overlays, music.
- Cut (frame-accurate), re-transcribe, stage (full/split, punch-ins on cut points), captions + b-roll, mix to −14 LUFS.
- **Gate 2**: final reel opened, QA numbers, optional tweaks.

## 2. Captions only on an edited reel
> "Put captions on final.mp4."
- Transcribe, propose the caption spec (**Gate 1** = spec only), render, QA (**Gate 2**).
- If the reel already has burned captions or a watermark, say so before doing anything.

## 3. Long source → several clips
> "Cut this 20-minute podcast into the 5 best clips."
- Score candidates (hook, coherence, value, energy, platform fit; standalone test), propose 5 with reasons and rejected alternatives (**Gate 1**), then produce each clip with the caption track (**Gate 2** per batch).

## 4. Motion graphics for a talking head
> "Add motion graphics for the numbers he mentions."
- A/B/C treatment per line, representation table, timing classes, face box; overlays as a per-reel composition (`templates/ReelWithOverlays.tsx`); captions stay `simple` while overlays show.

## 5. Safe-zone check
> "Does my caption cover the Instagram buttons?"
- Render with `"showSafeZones": true`, contact sheet, report which frames break which zone.

## 6. Plan only
> "How would you edit this? Don't render yet."
- Stop after Gate 1 with the edit plan document.

## 7. List video with split screen (the default preset)
> "Edit this: 5 repos I use. Only me at first, split screen when I point up, each repo on top."
- `full` on each problem, `split` on each answer with the real repo page (spotlight on the spoken line) and a GitHub badge, keyed character on the reveal with the music drop, editorial on the punchlines, CTA close-up; deliver with and without music (`references/viral-split.md`).

## 8. A take in Brazilian Portuguese (or any language)
> "Edita esse vídeo e deixa na minha mesa."
- Same flow; transcription and caption spec set to `pt-BR`, English product names checked against their pages, captions as spoken (`pra`, `tá`), hand-off and file names in Portuguese (`references/language.md`).

## 9. Split screen with animation explaining what is said
> "Edição viral tela dividida com animação explicando o que eu falo, estilo sketch." ("Viral split-screen edit with animation explaining what I say, sketch style.")
- Same preset; at **Gate 1** each panel line is marked real (page, product, clip) or drawn, with what is drawn and the word each beat lands on.
- Drawn panels: a piece per panel with `clideo animate` (sketchbook style, 1230×600 at 30 fps, cues from `words_cut.json`), stills checked, exported silent, taped in with `PaperCard`; whoosh/impact from the reel mix on the payoff word.
- Example: "Eu dei superpoderes pro meu Claude Code" → the hero gets a cape on "poderes", five tokens and a circled 5 on "meus 5 repositórios" (`examples/animated-broll/superpoderes/`, `references/animated-broll.md`).

## 10. Restyle the hook
> "Make the hook red with the caps style."
- Change the hook block (`style: "caps"`, `palette: "red"`, `serif` accent word), re-check, re-render only.

## 11. Comparison reel with drawn panels on every line
> "Quero animação representando o que eu falo, sempre; não me deixa falando sozinho; quando eu falo estado da arte, embaça o fundo e aparece pintado a pincel." ("Animation for everything I say; don't leave me talking alone; on 'state of the art', blur the background and paint it with a brush.")
- Hook full-frame, then both clips alone for 3 s; split panels that open with their content; four sketch panels cued to words; logos of the models named; `BrushTitle` on "estado da arte"; story reordered so the hook's payoff lands at ~60 % instead of the end; breaths trimmed, clipped camera audio repaired.
- Example: `examples/calendario-2030/` (posted by the author, 2026-11-02).

## 12. Product ad from a brief (create mode)
> "Make a 30 s Instagram ad for my product: the phone, the laptop, someone comments, the DM arrives."
- Mode check: no footage → create. Read the profile (brand, claims, voice, CTA per channel, caption tone).
- Script + beat map with the real flow in order and the brand's key offer line (**Gate 1**, unless authorised end-to-end).
- Capture the real app (production build against a mock), narration take(s) checked by transcription, the timeline from `templates/create/`, `clideo create retime --fit` so every step gets its time.
- Low-res preview with the mix → the user's notes → final frames, `clideo create finish`, `clideo create qc`.
- **Gate 2**: the `_upload.mp4` per channel + caption `.txt`, QC numbers, licence notes (voice plan, SFX, 3D models).
- Example and the notes of each review round: [`examples/create-ad/`](../skills/clideo/examples/create-ad).

## 13. The post caption for a reel
> "Preciso de uma legenda viral pro vídeo que você editou." ("I need a viral caption for the video you edited.")
- "Legenda" here is the post text, not the burned captions (`references/language.md`). From the transcript and the edit plan: the promise in one sentence, one primary goal (a comparison reel that ends on a question → comments), 6–10 hook drafts, a body checked against the video, the reel's own question as the CTA, five topical hashtags, no "viral" promise.
- `clideo post-caption artifacts/post-caption-instagram.txt` prints OK; the text goes to `~/Desktop/<title> - legenda instagram.txt` and leads the hand-off, ready to paste, with a 3-line diagnosis and one alternative angle.
- Example: `examples/calendario-2030/post-caption.txt` (`references/post-caption.md`).

## 14. The TikTok caption
> "Edita pro TikTok e faz a legenda." ("Edit it for TikTok and write the caption.") · "Adapta a legenda do Reels pro TikTok." ("Adapt the Reels caption for TikTok.")
- The target is TikTok (`"safeZone": "tiktok"`), so the caption follows `references/post-caption-tiktok.md`: the subject named the way people search it in the first ~80–140 characters, value checked against the video, one CTA that exists on TikTok (no comment → DM promise unless that automation was tested there), 2–5 relevant hashtags as an editorial default, no `#fyp`.
- `clideo post-caption artifacts/post-caption-tiktok.txt --platform tiktok --search "TERM"` prints OK → `~/Desktop/<title> - legenda tiktok.txt`, first in the hand-off. "Só a legenda" ("caption only") → only the text. Variants → search / saves / comments versions with the same facts.
- Example: the three versions in `examples/five-repos/post-caption-tiktok-*.txt` and the pick explained in `references/post-caption-tiktok-evals.md` §4.

## 15. One reel for TikTok and YouTube Shorts too
> "Esse vídeo vai pro Reels, TikTok e Shorts." ("This video goes to Reels, TikTok and Shorts.")
- Spec `"safeZone": "all-platforms"` (or `tiktok` / `youtube-shorts` for one platform): TikTok's deep bottom (704 px) and its button rail from y 360 narrow centred text to x 240–840; the QA render paints every platform's margins (`references/safe-zones.md`).
- Same stage geometry (baseline y 1000, badges at y 446); check the contact sheet with `showSafeZones` before the final render.
- Post captions: one for Instagram and one for TikTok, each written for its platform (`references/post-caption.md` §1); Shorts gets a title and description marked as not following platform research.

## 16. Pick the drawing style by the line
> "Make the panel about the price drop look like a printed flyer" / "draw the growth as a graph"
- Choose from the eight shipped looks (`animated-broll.md` §2): sketchbook for metaphors, crosshatch for how it works inside, cut-paper for stories and history, riso for offers and products, math for numbers, pixel for evolutions, isometric (light/dark) for products and infrastructure — or measure a new look from the user's references.
- Paper looks go on the taped sheet; dark or full-bleed looks go in the split panel as a clip or as a full-screen b-roll moment. One style per section, never alternating shot to shot.

## 17. Clean a noisy take
> "There's an air conditioner in the background."
- `clideo denoise take.mp4 take-clean.mp4` (DeepFilterNet3, 12 dB by default; `--report` prints the noise-floor change). Repair clipping first, denoise, then the voice chain.

## 18. A horizontal take for a vertical reel
> "I recorded this in 16:9, make it a Reels."
- `clideo reframe take.mp4 take-9x16.mp4 --size 1080x1920` before cutting: it follows the face, starts again at every cut and punches in only where the whole face needs it to be safe. `clideo faces` on the finished reel must pass; edit `take-9x16.reframe.json` for a moment that needs a different framing and re-render with `--from-path`.

## 19. "Make it like this"
> "Use this video as a reference."
- `clideo analyze ref.mp4 ref/` → read `report.md` (pace, shot lengths, palette, type behaviour, loudness/BPM, hook/CTA) and the contact sheet; plan the edit or the create-mode film from the numbers, not from impressions.

## 20. The same reel in English (or Spanish)
> "Make an English version of this reel."
- `clideo dub prepare` → translate each phrase to its slot → `clideo dub voice` (ElevenLabs/local/macOS) → `clideo dub mix` with the edit's stems (or `--separate`) → `clideo dub words` → caption plan with `"language": "en-US"` → render. No lip sync: best for reels where the face is not in close-up the whole time, or as an audio-first version.

## 21. A page shown in 3D, with highlights
> "Mostra o site em 3D com zoom e grifa o preço."
- `clideo capture URL page.png` → read the coordinates of the lines to show → `Screen3D` props (camera keys or a preset, highlights on the spoken words) → render the clip → `clideo broll-sfx screen3d … --plan audio-plan.json` → place it full-frame or in the split panel. Effects guide: [`guide/effects.md`](guide/effects.md).

## 22. A typed title
> "Abre com 'vídeo bom não é sorte' numa máquina de escrever, com som."
- `Typewriter` props (lines, speed, a marker on the key word) → render → `clideo broll-sfx typewriter` (one key per letter from the user's library) → mix.

## 23. Colour with my LUTs
> "Aplica o Venice, gravei em Apple Log."
- `clideo lut index` once → `clideo lut compare` with and without `--log apple` on a frame with skin (look at it) → `clideo lut apply` on the cut, before captions and graphics.

## 24. Sound on a silent animation or b-roll
> "Só adiciona som nessa animação."
- Find the picture events (frames, `clideo analyze`, or the animation's own timeline) → pick from the catalogue (`clideo sfxlib find`), generate what is missing → audio plan with one cue per event (no voice) → `clideo mix` → mux → `clideo finalize` → measure that the loudest moments land on the events.

## 25. Is it engineered for retention?
> "Esse reel segura atenção?"
- `clideo retention final.mp4 --words words_final.json` → report each rule with its number and source; propose concrete fixes (trim the head breath, a punch-in at the 4 s hold, a turn line at 45 %), never vague advice. Guide: [`guide/retention.md`](guide/retention.md).

## 26. An app shown working, as motion design
> "Faz uma animação de UI da Keymatic, uma forma virando várias telas, mais clean." ("Make a Keymatic UI animation, one shape turning into several screens, cleaner.")
- Morph UI (`references/morph-ui.md`): Mono for clean, Flood for full and colourful. The real product's states on the song's beat grid (`clideo beatgrid`), shown to the user before any code; one frame per beat checked; rendered at 240 fps and blended to 60 fps; music on the grid, UI sounds only when asked.

## 27. A typed title exactly like the After Effects template
> "Typewriter igual ao template do After Effects, com som." ("A typewriter exactly like the After Effects template, with sound.")
- `clideo typewriter-pack` on the template's assets (once, local), `Typewriter` with `pack`, `clideo broll-sfx typewriter` (the template's own key, space and bell sounds), `clideo mix`, `clideo finalize`. Both 16:9 and 9:16.

## 28. A short character film in the anime look
> "Quero uma animação do robô e da menina da Keymatic, mais realista mas bem animação." ("An animation of the Keymatic robot and girl, more realistic but clearly animation.")
- Golden Hour Anime (`references/golden-hour-anime.md`): a storyboard with times first (cause → reaction per shot, no text), the cast built in the library's shape language from the brand's approved references (head traced from the official vector), sets and shots from the example, stills and face crops checked against the look rules, ~25 s render; one generated sound per event, ambience, a low bed; `clideo finalize`, `clideo retention`.

## 29. A tech/AI news reel with animation
> "Edição viral com animação" on a take about AI news ("O GPT fez uma cirurgia em outra IA").
- Spot Ink (`references/spot-ink.md`): cut the gaps without speeding up, split from the first frame with the speaker in the lower half, one ink scene per idea (each scene file briefed to its own agent with the cue table from the cut), real pages on the same paper sheet, `ScalpelTitle` on the "weights" line and `ImpactTitle` on the reaction; CRIAs captions with punch cards on a few words only, very few frame-exact SFX, a constant music bed. Example: `examples/spot-ink/gpt-cirurgia-ia/`.
