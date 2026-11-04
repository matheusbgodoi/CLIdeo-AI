# Approved motion — choosing what, why and when

Use this reference while planning a reel or a generated scene, whenever a question, search, viewer response, title, typing action or subject transition could benefit from motion. Choose from the approved catalog autonomously; the user does not need to name a template. Approval of a reusable style does not replace the reel's existing plan/QA workflow.

Autonomy here means selecting and adapting approved recipes from the content during each edit. New source material enters as evidence and review candidates; it does not silently install itself or train a model in the background.

Evidence labels: **[operator]** Matheus's explicit selection on 2026-11-04; **[observed]** source metadata, native renders or local measurements; **[practice]** editorial judgment to adapt to the take. These are reusable production techniques, not evidence that an effect causes reach or guarantees virality. Provenance is in §8 and `sources.md`.

## 1. Decide from the narrative

1. Read the transcript or create-mode script and identify the job of the beat: ask, answer, demonstrate, respond, emphasize, transition or conclude. Name the exact information the viewer must understand.
2. Prefer the real object/UI, an existing b-roll clip, a clear caption or the speaker when it already conveys that information. Choose **no additional effect** when motion adds no explanatory value. Existing viral-split b-roll can satisfy the visual beat without adding another animated layer.
3. Consult `clideo motion list` (optionally `--intent INTENT`, using an intent returned by the catalog). Choose one primary representation from §2, with its necessary sound event if any. A keyword alone is insufficient: saying “search” inside a personal story does not require a search animation.
4. Put the selection in `artifacts/edit-plan.md` for an edit, or the script's beat map for create mode: transcript range or script beat, narrative job, approved ID or `none`, why this representation helps, exact visible copy and its source, target slot, reveal/hold/exit anchor, sound event, and one reason to reject an alternative. Completion: every selected scene has a reason that goes beyond “more dynamic.”
5. For an edit, align the effect to the cut's re-transcribed word times and compose under the existing caption track. For create mode, use aligned narration when present, or deliberate visual/music beats in a sound-only film (`create.md`). Render from those inputs and inspect at phone size. The effect never dictates a cut through a spoken word.

Example plan entries (copy is illustrative, not an API schema):

| Spoken beat | Choice and reason | Timing / exclusion |
|---|---|---|
| “Você procura o arquivo, mas não lembra o nome.” (“You search for the file but cannot remember its name.”) | `search-bar`: makes the act of searching visible; query comes from the actual example | Type while the search is described; hold the final query. A result list would imply an answer not yet given. |
| “Procure pela data e pelo assunto.” (“Search by date and subject.”) | `search-answer`: turns the instruction into a query and two supplied answer rows | Results settle as the corresponding advice is spoken. Use generic illustration, not a forged search-engine screenshot. |
| “Me perguntaram se isso funciona sem instalar nada.” (“Someone asked whether this works without installation.”) | `social-comments` only if the real question is supplied; otherwise an explicitly illustrative question | Show the question before the response. Do not invent an author, likes or a testimonial. |
| “Agora vem a parte importante.” (“Now comes the important part.”) | `none`: the next concrete sentence carries the payoff | Preserve the speaker or existing panel; an extra title would delay the answer. |
| A step finishes and the next subject begins | `grunge-shutter` only if the abrupt material change suits the piece | Short transition on the cut, not during the information the viewer needs to read. |

## 2. Approved vocabulary and selection rules

Only these eight IDs came from this Envato approval. The five procedural effects are CLIdeo implementations inspired by approved review clips; the other three resolve private source media. Other established CLIdeo capabilities remain available through their existing references.

| ID | What it shows / why it earns space | When to use | Avoid |
|---|---|---|---|
| `search-answer` | Query followed by supplied answer rows: makes a question-to-answer relationship visible | Search advice, research explanation, discovery, narrowing alternatives | Unsupported results, fabricated rankings/citations, slow typing that delays an already-promised answer |
| `search-bar` | A compact search field and visible query: shows intent without inventing a result | Describing what to type, a question as the scene opener, a search step in a process | A second search widget over real recorded UI; using it when the result is the point |
| `neon-check` | A luminous title with a drawn check behind it: creates one clear emphasis beat | A technology/creative title or a subject whose visual language supports light | Treating the name as a verified-success badge; glowing every subtitle; weak contrast or broad bloom over the face |
| `social-comments` | Comment/question cards: stages an audience response before the answer | Responding to a supplied comment, a clearly labelled fictional conversation, explaining a comment interaction | Invented testimonials, invented engagement, copying private user text without supplied scope, the unapproved `03-comments` prototype by association |
| `text-entrance` | Controlled text entrance: reveals a concise heading or thought in a deliberate order | Chapter title, a short opening statement, a create-mode message, an editorial card needing this treatment | Replacing the spoken caption track, repeating every sentence as a second title, claiming every AE Text Animator control is implemented |
| `grunge-shutter` | Brief textured shutter: marks a discontinuity between scenes | A motivated subject shift, a punchy editorial interruption, an analog/rough visual world | Every jump cut, clean UI instructions requiring continuity, concealing a bad cut or critical text |
| `ui-click` | The approved organic button sound: makes an actual click/press legible | Search submit, button activation, explicit selection in a UI scene | Footsteps, generic celebration, every card arrival; the source is a double-hit sound, not necessarily a literal single mouse click |
| `keyboard` | The approved keyboard recording: supports visible typing | A query or text field visibly being composed | Background sound under unrelated speech; pretending a continuous recording is a measured per-key sample |

`search-answer` and `search-bar` are alternatives based on whether an answer is visible. `neon-check` and `text-entrance` are title treatments, not new caption modes. `social-comments` derives from the approved native TikTok-comment reference; the separate three-card prototype remains pending. These distinctions prevent an approved family name from silently approving all its variants.

## 3. Timing, placement and restraint

These are **[practice]** starting points; fit them to the actual content, language and word timestamps. The runtime defaults describe a standalone render, not an editorial mandate.

- Start structure slightly before the word it supports (the existing overlay heuristic is about 0.2 s); make new information readable at the anchor word. Withheld answers and punchlines wait for their reveal word. Inspect the rendered settle point rather than assuming an event named `reveal` means fully readable.
- Use one entrance and a reading hold. The existing text-hold heuristic is at least `words / 3 + 1` seconds. If the take cannot support that hold, shorten the visible text or choose a simpler representation.
- Short UI/title entrances of roughly 0.3–0.6 s are a starting range; exit is shorter. Keep text stable after it becomes readable. Typing speed serves comprehension; it does not require showing every character of a long query.
- Treat the grunge shutter as a short transition, approximately 0.15–0.35 s when the source and cut allow it. These durations are editorial hypotheses, not recovered AE keyframes. Select a useful interval from the actual clip; do not retime it blindly.
- Viral edit intent keeps the `viral-split.md` default (`edit-intent.md` scopes ads and long-form separately): early hook answer, useful picture content after the hook, panels already meaningful on entry, fixed caption place, and the established close. Create mode follows its brief, beat map and `create-direction.md`; a sound-only film needs no spoken-caption track. A new effect is optional in either structure. Do not stack a search animation, glowing title, comment card and shutter on the same beat.
- Legacy caption modes `hook`, `editorial` and `cta` own their screen. A new complementary `openingHook` is separate from simple speech captions; reserve its rectangle as well (`dual-hook.md`). Add explanatory overlays under `simple` captions only, following `motion-overlays.md`. A title can be the intended hook itself; it should not compete with another hook card.
- Resolve the final slot with the selected platform's safe zone and the measured face box (`safe-zones.md`, `layouts.md`). The renderer's default slot is only a starting composition. Its output does not know the face in the take. Keep critical text away from the right button rail and preserve the caption baseline.
- The procedural renderer emits an **opaque, silent standalone MP4**. Use it as a cover or as the source of a deliberately cropped/scaled panel. Placing the whole opaque frame over a talking head hides the recording. These clips are not alpha overlays or complete edited reels.

## 4. Render a procedural scene

```bash
clideo motion list
clideo motion list --intent search
clideo motion render motion-spec.json assets/search-answer.mp4 --check
clideo motion render motion-spec.json assets/search-answer.mp4 --frame 60 --still review/search-answer.png
clideo motion render motion-spec.json assets/search-answer.mp4
```

The spec's `effect` must be one of the five procedural IDs. Common fields:

Start from the [five packaged specs](../examples/approved-motion/) and replace their illustrative copy with the current script's facts. They exercise each implemented renderer, without needing an Adobe project or vendor media.

| Field | Contract |
|---|---|
| `effect` | `search-answer`, `search-bar`, `neon-check`, `social-comments`, `text-entrance` |
| `width`, `height` | Output pixels; default 1080×1920; even integers from 160 through 3840 (implementation bounds, not platform limits) |
| `fps`, `duration` | Default 30 fps / 6 s; integer fps 1–60, duration 0.5–30 s; must produce at least two frames. Duration quantizes to the nearest frame |
| `slot` | Optional `{x, y, width, height}` in output pixels; default scales from `{x:120,y:440,width:720,height:460}` at 1080×1920, ending at y900 to leave room above the default captions |
| `reservedRects` | Optional array of `{x,y,width,height}` in output pixels; any overlap with the slot is rejected. Supply measured face/caption exclusions in the same coordinate system; recheck after scaling/cropping into a reel |
| `theme` | `dark`, `light`, or hex overrides `{background, foreground, accent, surface, muted}`; `search-bar`/`social-comments` default to light, the others to dark |
| `fontPath` | Optional local font file; keep private font files out of the repository and verify the needed glyphs |
| `query`, `results` | Search text; `search-answer` accepts up to three result objects `{title, detail?}` |
| `text` | Title text for `neon-check` and `text-entrance` |
| `comments` | One to three `{author, text, likes?}` entries for `social-comments`; optional `likes` is a nonnegative integer. Author/likes must be supplied facts or visibly fictional examples |

Minimal examples, with illustrative text in pt-BR:

```json
{
  "effect": "search-answer",
  "duration": 6,
  "query": "como organizar meus arquivos?",
  "results": [
    {"title": "Defina categorias", "detail": "Um assunto por pasta"},
    {"title": "Use nomes claros", "detail": "Data e descrição do conteúdo"}
  ],
  "theme": "dark"
}
```

```json
{"effect":"text-entrance","text":"Uma ideia por vez.","duration":4,"theme":"light"}
```

```json
{"effect":"search-bar","query":"onde está o arquivo?","duration":4}
```

```json
{"effect":"neon-check","text":"CRIE COM INTENÇÃO","duration":4}
```

```json
{"effect":"social-comments","comments":[{"author":"Exemplo fictício","text":"Você pode mostrar o próximo passo?"}],"duration":5}
```

The first means “how to organize my files?” with illustrative organization advice; it is not a claimed live search response. Replace its copy with the actual script's information. Long text that cannot fit readably must be edited or split; shrinking it until technically inside the box is not a successful result.

The remaining examples mean “one idea at a time,” “where is the file?”, “create with intention,” and a visibly fictional request for the next step. `--check` validates the content/layout without writing media; the positional output argument is still required. `--frame N --still PATH` renders a zero-based frame for inspection instead of the MP4.

Rendering `search-answer.mp4` also emits `search-answer.events.json` (the suffix is replaced); still rendering similarly produces a sidecar with the still's stem. Its frame-derived `typing`, `click` and `reveal` events describe the picture timeline; typing includes a duration. Keep the sidecar with the spec and generated clip. It is input for sound alignment, not proof of a successful final mix.

## 5. Private media and sound

```bash
clideo motion import grunge-shutter "/local/path/GRUNGETR01_SHUTTER.mp4"
clideo motion import ui-click "/local/path/UI Button Organic Fast Double Hit Select Clean Dry 01.wav"
clideo motion import keyboard "/local/path/Keyboard.wav"
clideo motion resolve grunge-shutter
clideo motion resolve ui-click
clideo motion resolve keyboard
```

Import/resolve use source identity, not the filename alone. The approved shutter is the specific source in §8, not every grunge asset. The two sounds were already present by identical bytes in Matheus's existing SFX library at review time; reuse those entries when resolution confirms them. Catalog IDs are machine-local, so prefer semantic resolution over hard-coding `click-10` or `keyboard-02` into a portable recipe.

The private registry is `$CLIDEO_MOTION_LIBRARY` (default `~/.config/clideo/motion-library.json`). Import caches an exact-hash local copy outside the repository. Sound resolution prefers a matching entry in `$CLIDEO_SFX_LIB`, then the private motion cache; missing files or hash mismatches fail explicitly. Procedural effects are rendered; private IDs are resolved, not sent through the procedural renderer. The approved shutter source lasts about 0.333 s; use that short clip at the intended cut.

**Shutter approval covers picture only.** The approved audition was silent, while the original source contains AAC audio. Resolve metadata marks that audio unapproved. Use the source with `muted` in a Remotion video component, or make a silent derivative before composition:

```bash
ffmpeg -i "/resolved/GRUNGETR01_SHUTTER.mp4" -map 0:v:0 -an -c:v libx264 -crf 18 -pix_fmt yuv420p assets/shutter-muted.mp4
```

The filename above is illustrative; use the actual path returned by `motion resolve`. Keep the original hash-bound private source unchanged. A separately selected transition cue can be mixed later; do not let embedded unreviewed audio leak into the reel.

Keep commercial media and font files in the private library. An approved preview authorizes the chosen use in this workflow; it does not turn a commercial file into MIT code. The repository contains original implementations, source identities and selection knowledge. If the private file is absent or its hash differs, report the missing asset and choose a suitable existing alternative explicitly; do not silently treat another filename as the approved file.

Pair sound with a visible event (`sfx.md`, `audio.md`): click at the press, keyboard over the visible typing interval, and an appropriate transition cue only if the shutter's editorial beat needs one. A title reveal or comment arrival does not automatically need either approved sound. Keep the voice intelligible and measure the final mix. Existing cue alignment distinguishes onset, peak and end; a query completion does not necessarily coincide with the start of the keyboard recording.

```bash
clideo motion cues assets/search-answer.events.json --at 1.2 --out artifacts/search-cues.json
```

The example composition offset is 1.2 s. Set `--at` to the scene start in the reel minus any seconds trimmed from the source head; it may be negative for a head-trimmed opening scene. Clicks entirely before the reel are omitted; a typing burst crossing time zero is head-trimmed by the existing mixer. Preserve the original event sidecar rather than guessing new times. Output is a **raw SFX array**, to append to `audio-plan.json`'s `sfx` array before `clideo mix`. It is not a full audio plan and does not include voice/music. The adapter maps click to `ui-click`, a typing interval to a continuous trimmed `keyboard` segment, and gives reveal no arbitrary sound. Starting peak levels are −18 dB for clicks and −20 dB for keyboard **[practice]**; assess them under the actual voice.

The approved keyboard audition exposed only the first 5.5 s of source audio; its measured first audible onset is about 0.289 s **[observed]**. The cue adapter accounts for leading silence and does not read beyond that reviewed interval, leaving about 5.211 s for a continuous audible burst. For longer visible typing, shorten the query, keep the remainder silent, or split the scene intentionally. Do not loop unreviewed sections of the longer source recording.

## 6. What the larger investigation taught

Knowledge of a family is useful even when its specific demonstration is still pending. Use this table to find the right existing tool or a future review target; it does not expand the eight approvals above.

| Investigated family | Transferable lesson / existing route | Status of this Envato candidate |
|---|---|---|
| Mechanical typewriter | A physical strike, carriage advance and line feed share one timing model. Reuse `Typewriter`, `typewriter-pack` and `broll-sfx`; do not create a duplicate renderer | Existing CLIdeo capability; new candidate not approved here |
| Digital type, masked lines, match cut | Keep the reading anchor stable; use word/line order to reveal meaning. `text-entrance` is the approved subset | Other prototypes pending; no blanket approval for all MOGRT presets |
| WhatsApp, mail and comments | Data-driven messages need an arrival, a readable hold and a consequence. Real/illustrative identity must be explicit | Native comment reference approved; chat, mail and prototype comment stack pending |
| Timers and counters | The zero/end value must resolve a real narrative beat; numerical consistency matters more than ornament | Countdown and progress prototypes pending |
| Paper, vintage, photo frames | A texture can become a transition mask; a selected document can move forward while context stays stable | Pending; existing `PaperCard` remains available |
| Grunge, ink, grain, dust | Separate a brief transition, an alpha/matte and an ambient finish; they are not interchangeable LUTs | Only `grunge-shutter` approved; ink, noise, dust and other transitions pending |
| Camera moves, phone promotion, Motion Bro | Camera movement needs a destination; real UI screens supply evidence. Reuse `Screen3D`, Morph UI and Blender where suitable | 301 packaged previews were inventoried, not granted production approval |
| Hand-drawn arrows/marks | One annotation should point to one thing. Existing `animate`, `BrushTitle` and `PaperCard` cover much of the technique | New doodle/marker specimens pending |
| Arcade, gradient backgrounds, logo packs | Style must fit the subject; background motion stays subordinate to text | Pending, not default reel treatments |
| Graphics builders, diagrams and representation packs | A useful panel contains the explanation as it opens; select a process, comparison or object from the spoken relationship rather than filling empty space | The diagram-panel study is pending; existing per-reel diagrams remain available through `motion-overlays.md` |
| Flame, Arcane, Glitchyverse and AI intro folders | Inventory names identify further stylistic candidates; a source needs actual motion/alpha/blend inspection before choosing it for a literal flame, distortion or reveal | No production approval or full motion-fidelity audit; do not infer appearance from filenames alone |
| Sound packs | Exact-byte deduplication avoids re-indexing copies; onset/peak/attack measurements are useful only when paired with the correct event | Only the two named sounds approved here; existing previously available library remains usable |
| Fonts | Inspect Portuguese glyph coverage and legibility at final size. Different hashes may be static/variable builds of the same visual family | Font specimens are research, not installation or redistribution approval |

The inventory observed 1,645 exposed files, 360 loose MOGRTs and 58 loose AEPs; archive contents are a different scope. A separate private font audit rendered 369 byte-unique TTF/OTF files from loose and archived sources. Do not sum these as unique motion designs. The SFX comparison found 117 source hashes already in the active catalog and 110 without an exact byte match; transcoded duplicates can remain in the latter group. None of those counts measures quality or novelty by itself.

## 7. Acceptance on the actual reel

Before delivery, verify the selected effect in the final composition, not only its standalone preview:

- The muted scene communicates the intended relationship, and the visible facts match the transcript/supplied sources.
- Titles, results and comments remain readable for their hold; accents render; no placeholder names, metrics or author copy survive accidentally.
- The effect's crop/scale respects the platform, face and fixed caption baseline; safe-zone render and phone-size stills cover entrance, settled hold and exit.
- The hook answer arrives on time; a typing or title sequence has not introduced empty waiting. A new panel opens with useful content.
- Actual audio onsets/peaks line up with visible events after composition offsets and trimming. Measure the encoded final, not only the event JSON.
- The hand-off distinguishes original procedural approximation, local source-media reuse and native AE reference. Do not claim exact AE fidelity, support for every original control, or improved retention without measured evidence.

## 8. Approval and source evidence

**[operator]** Matheus exported eight `approved` choices in `clideo-envato-escolhas.json`, created `2026-11-04T03:37:25.243Z`, then explicitly requested their integration and autonomous selection knowledge. `pending` entries in that export remain pending. The preview SHA identifies what was reviewed; private source SHA separately identifies what is reused.

| Runtime ID | Review ID | Approved preview SHA-256 |
|---|---|---|
| `search-answer` | `01-search` | `3c06562059e1aa660f37a4b49faa69a45286a5bce1d8ba8b893fa47a0f9f7074` |
| `grunge-shutter` | `25 - Obturador grunge` | `1f88b5983afdeab8fd395038aff2dadd64be95a14bdfb06ebd8b81793265445d` |
| `ui-click` | `31 - UI Button` | `e08854452aaf4731f0058e34f98cc8cc3df0aad1e68d48429888becc69d7af37` |
| `keyboard` | `32 - Keyboard` | `34deb75f1f0fd0a0cbaa162deef5f22d48e3827db92987f10a0696e05c8df895` |
| `search-bar` | `ae-AE-01-search-bar` | `9c43520bec0de8ad4ca1cf81e8033c515f83abbabef0872c8f28e70e1ebf69fa` |
| `neon-check` | `ae-AE-03-neon-check` | `f8f35bbf0fc1eeb34221589fb39be5d8be5c57cc17a35d5abf9565757171820a` |
| `social-comments` | `ae-AE-04-tiktok-comments` | `fa869d46e6be7ae6bd1283bcfbc16d602ec375466e9a49365b126d2a70bc7d3f` |
| `text-entrance` | `ae-AE-05-text-animator` | `1630251dcdc3e2cafc67ff2360f613a9beef11820de1281586c863a1c59b4ed1` |

**[observed]** Private source hashes: shutter `da6b0482b3328d83ae0b84f6fa147e3858c82506419adb839a4e9bbe34c53146`; button `714f1f0881322eab9135700a3a7ceb090b6a7cd245ca7ef1592fe28a250e4b31`; keyboard `4251bacc3912605bdc9c48377d734bcf3fb921a96174dbd68400df9c59fc61dc`. The imported assets are selected by these identities.

**[observed]** Native reference limits: search used `Search Bar 4K 04`; neon used `Big Titles_Lower Thirds 1`, with the review trimmed to its actual 92-frame duration after the first requested interval exceeded the composition; comments used `03. TikTok Comments` and AE reported missing fonts, so its fallback typography is not an exact author-font reference; text used the selected `Text Animator Pro` composition. MOGRT inspection exposed text, grouping, direction, blur, glow, shadow and other controls; observing controls does not implement them in CLIdeo. The Python renderer is original code, not an AEP/MOGRT converter.

The private review folder `~/Desktop/Clideo - Laboratorio Envato` contains the actual approval videos, source/AE manifests, thumbnails, sampled tutorial sheets, font specimens and bounded inventory. The original review experiment is preserved on `feat/envato-review-lab` under `experiments/envato-lab/`. Consult those artifacts when comparing a new recreation with its source; the source archive and vendor code are not shipped with the skill.

Private imports take an exclusive registry lock; a concurrent import fails explicitly instead of losing another registration. If a crashed process leaves a `.lock`, verify that its recorded PID is no longer running before removing that lock and retrying.
