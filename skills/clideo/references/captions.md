# Captions — the CRIAs caption track

Status: **default** for Matheus's reels (track grammar requested 2026-10-31; placement rule "one fixed place, never on the face" set the same day — see `layouts.md`).

Origin: the author's own Premiere extension **CRIAs Captions** (119 MOGRT templates + a segmenter); everything needed from it is distilled here. On the author's machine only: `~/Library/Application Support/Adobe/CEP/extensions/CRIAs Captions/` (previews in `templates/mogrets/capas/*.mp4`, rules in `js/cf-caption-segmenter.js`) — when present and a style question is not answered here, watch the previews; never invent a look.

## 1. Track plan (the grammar)

A reel's spoken captions are one ordered list of **blocks**, each with a mode. For a complementary viral opening, use a separate `openingHook` plus `simple` spoken captions (`dual-hook.md`); the `hook` mode below remains the explicit verbatim/legacy treatment:

| Order | Mode | Use for | Look |
|---|---|---|---|
| 1 | `hook` | The opening line (first 1–3 s), the one that opens the loop | Keyword on stage with its own face and colour (see §6) |
| 2 | `simple` | Everything that is just speech | One clean white line, bold, uniform |
| 3 | `editorial` | Impact lines: the claim, punchline, negation, reveal, emotional peak | Stacked typographic block, hero word, serif accent |
| 4 | `simple` | Back to speech | — |
| last | `cta` | The call to action (follow, comment, link, buy) — **always editorial** | Same as editorial; optional brand `accentColor` on hero/serif |

**Placement: one fixed place for every mode.** All cards sit with their bottom edge on the same baseline (Reels: y 1000 = the split seam); editorial/CTA cards grow upward only to just under the chin; only an explicitly chosen legacy spoken-hook card may cover the face; automatic headlines avoid it. Use `CaptionTrack anchor` (layouts.md §2). Without `anchor` (no speaker, e.g. text-only reels) running captions sit at the bottom of the safe band and editorial cards are centred.

Choosing editorial lines (judgement rules):
- An editorial line must be worth a screenshot: a claim, a number with meaning, a contrast, a negation, a payoff. Not a transition ("então", "e aí"; "so", "anyway" — language.md).
- Cadence: at most one editorial block every ~6–8 s of speech; never two in a row; never right after the hook (put ≥ 1 simple card between).
- Prefer complete short ideas (≤ 8 words). Split a long impact sentence: keep the payoff part editorial, the setup simple.
- A verbatim caption hook is a single block of ≤ 6 words with one keyword. If the opening sentence is longer, the remainder becomes simple.
- One colour per video for hooks (palette), unless it is a showcase. Brand pieces: use the brand's accent (read the brand identity skill if one exists).

## 2. Plan spec → props (commands)

1. Word timestamps: `clideo transcribe IN words.json --lang pt` (faster-whisper; explicit language; `--model medium` for real takes, `small` for TTS).
2. Write a spec (word indices, `to` exclusive):

```json
{
  "language": "pt-BR",
  "videoSrc": "clideo/take.mp4",
  "serifFont": "chamberi",
  "fixes": {"atar": "atrai"},
  "blocks": [
    {"mode": "hook", "from": 0, "to": 4, "style": "glow", "palette": "violet", "hero": ["Nike"]},
    {"mode": "simple", "from": 4, "to": 13},
    {"mode": "editorial", "from": 13, "to": 16, "serif": ["passadona,"]},
    {"mode": "simple", "from": 16, "to": 20},
    {"mode": "cta", "from": 20, "to": 24, "serif": ["consagrada."]}
  ]
}
```

3. Build, check, render:

```bash
node scripts/make-plan.mjs --words words.json --spec spec.json --out plan.json --media <take.mp4>
node scripts/check-plan.mjs plan.json            # prints the card timeline; exit 1 on violations
clideo render CaptionTrackVideo plan.json out.mp4
```

Spec fields (`clideo plan` = `scripts/make-plan.mjs`):

| Field | Required | Meaning |
|---|---|---|
| `language` | yes | BCP-47 tag of the spoken language (`"pt-BR"`, `"en-US"`); picks the connector lists (language.md). Not the transcriber's ISO code (`"pt"`). |
| `blocks[]` | yes | In spoken order, contiguous: block *n* starts where *n − 1* ended |
| `blocks[].mode` | yes | `hook` · `simple` · `editorial` · `cta` |
| `blocks[].from` / `to` | yes | Word indices in the ORIGINAL transcript, `to` exclusive |
| `blocks[].hero` / `serif` | no | Words of the block by exact text **after** fixes, punctuation included (`"burro,"`) |
| `blocks[].style` / `palette` / `slots` | no | Hook only (§6): style, palette, `{"word": "above" \| "below" \| "swap"}` |
| `blocks[].accentColor` | no | Editorial/CTA: colour of the hero and serif words |
| `blocks[].language` | no | Overrides `language` for a line in another language |
| `fixes` | no | `{"heard": "Right"}` — every occurrence (exact token) |
| `fixesAt` | no | `{"<index>": "Right"}` — one word by original index |
| `join` | no | `[i, …]` — word *i* absorbs word *i + 1* (`super` + `poderes`) |
| `script` | no | Exact text; replaces the words only when its token count equals the transcript's |
| `safeZone` | no | `instagram-reels` (default), `tiktok`, `youtube-shorts`, `all-platforms`, `none` — the platform the reel is laid out for (safe-zones.md); unknown names are rejected |
| anything else | no | Passed through to the render props (`videoSrc`, `serifFont`, `fps`, `showSafeZones`, `heroSize`, `enterFrom`…; engine.md) |

`words.json` is the bare array `[{word, start, end}]` in seconds (the transcriber's `word_timestamps`) or `[{word, startMs, endMs}]` — not the transcriber's whole result object. `--media` sets `durationInSeconds` from the take.

- Option names are English: modes `hook`/`simple`/`editorial`/`cta`, palettes `violet`/`red`/`mint`/`gold`/`orange`/`white`, `enterFrom` `bottom`/`top`/`left`/`right`. Plans from Clideo 0.2 with the Portuguese names (`simples`, `laranja`, `baixo`…) still render.
- Media referenced by props lives under the engine workspace's `public/` (e.g. `public/clideo/take.mp4` → `"videoSrc": "clideo/take.mp4"`). Absolute paths also resolve.
- Whisper mishears and splits words. Fix with `"fixesAt": {"<index>": "Word"}` (one word), `"fixes"` (every occurrence), `"join": [i]` (word i + i+1, e.g. "super"+"poderes"), or `"script"` (when token counts match). Indices are the transcript's original ones.
- Never ship unverified words in a hook, editorial or CTA card. Cross-check with a second transcription (personal-media `edit_transcribe_blocks`, or re-transcribing the final): example "vibe code" vs "vibe coding" — two of three said "coding", the script said "coding" → fixed before delivery.
- The spoken take is the source, not the script: speakers improvise; caption what was said.
- `--media` sets `durationInSeconds` from the take so the render ends with it. Add `"showSafeZones": true` for a QA render.

## 3. Segmentation (from the CRIAs segmenter v1.2.0)

- Break on: silence ≥ 280 ms, any punctuation (`, . ? ! : ; —`), word cap, duration cap.
- Presets — `simple`: ≤ 4 words / 28 chars / 1.5 s. `editorial`/`cta`: ≤ 8 words / 48 chars / 2.8 s.
- Orphans: a one-word card after continuous speech borrows the previous card's last word; that card then keeps its trailing connector.
- Connectors: a dangling connector (pt `de`, `que`, `e`; en `the`, `with`, `and`…) moves to the next card. The lists depend on the spoken language (language.md).
- Never split a spoken number or cross a sentence end inside one card.

## 4. Editorial grammar (roles)

| Role | Size (× hero) | Face | Chosen by |
|---|---|---|---|
| `hero` | 1.0 | Helvetica Neue Bold, tracking −0.045em | Auto: the **payoff** = last content word with ≥ 4 letters ("de **tristeza**", "isso **agora**"). Override with `hero`. |
| `serif` | 1.08 | **Chamberi Display Bold Italic** (CRIAs templates' accent face) | Manual only (`serif`), the emotional/accent word, ≤ 1 per card |
| `content` | 0.52 | Bold | Other meaningful words (pronouns included: "Você") |
| `connector` | 0.34 | Weight 500 | Articles, prepositions, conjunctions |

- A card with a serif accent and < 5 words has no bold hero ("Equilíbrio / atrai / *dinheiro.*"); longer cards get both ("de **tristeza** / e *depressão?*").
- Rows: connectors glue to the next word; hero/serif own their row; two short words (≤ 5 letters) may share a row. Rows overlap (line-height 0.8) and cascade to the right (0.24 × hero per row, less for tall stacks).
- Size: `heroSize` (default 170 px at 1080 wide) is a maximum; each card shrinks to fit the safe band in width (incl. cascade) and height.
- `simple`: hero × 0.44 (≈ 75 px), weight 700, line-height 1.05, wraps within the band.
- Colour: pure white, no box, no stroke by default; soft shadow only over footage. Over light panels (white paper sheets, page captures) pass `contrast: "outline"` to `CaptionTrack`: a thin dark outline under the fill and a denser shadow — the look stays CRIAs and the words read on white (the user's fix on "GPT cirurgia" v3, 2026-11-04, instead of switching to cartoon captions). `accentColor` (block) for a single accent; a per-word `color` exists only for hand-written blocks in a per-reel composition (the spec has no field for it).

## 5. Motion and timing

- Word entrance on its own timestamp: opacity 0→1, blur 0.12 em→0, slide 0.35 em from `enterFrom` (default `bottom`), 0.24 s, ease-out cubic; hero also scales 1.1→1. **The card itself never moves** (rule set by Matheus, 2026-11-04): it is laid out for all its words from the first frame and stays in its fixed place; only each new word rises into its own slot. The old MOGRT-style settle, where the whole line climbs a little with every word, is legacy (`settle` on `CaptionCard`) and is not used.
- Cards hard-cut to the next card. A card followed by a pause holds 600 ms after its last word, then fades out in 0.14 s.
- Minimum holds: hook ≥ 1.2 s after its keyword starts; editorial/cta ≥ 350 ms after the last word; any card ≥ 400 ms. A hold delays the next card; words already spoken appear at once (`showStartMs` > `startMs`). `check-plan` warns when a card is delayed > 1.5 s — then shorten the hook/editorial block instead.
- Never two spoken-caption cards on screen at once. An independent `openingHook` may coexist with simple speech captions in a separately protected region.

## 6. Hook styles

Rendered examples of every style, palette and editorial variant: `examples/caption-gallery/` (props + README images).

| `style` | CRIAs ref | Look |
|---|---|---|
| `glow` | Texto 98/100/101 | Small words spread across the keyword's width; keyword bold in a vertical colour gradient with bloom over a grainy spotlight; enters grey, then colours |
| `caps` | Texto 80 | UPPERCASE bold drawn as an outline, then filled; small oblique caps spread under it; a Chamberi accent (`serif`) sliced in by a glitch; tiny tail word |
| `serif` | Texto 96 | One giant Chamberi italic word with a gradient tint (`ouro` default) |
| `swap` | Texto 26 | Giant Chamberi word, tiny words tucked on its top-right (`slots: {"word": "above"}`), a word below replaced on each spoken word (`slots: {"word": "swap"}`) |

Palettes: `violet`, `red`, `mint`, `gold`, `orange` (Claude terracotta), `white`. Keyword = `hero`; words before it sit above (spread across the keyword's width, max 4 per row), after it below (override with `slots`). A hook holds ≥ 1.2 s after its keyword — the next card waits.

## 7. Fonts

`serifFont`: `chamberi` (Matheus's look; licensed, local file), `redaction` (local), `playfair` (fetched by setup, portable). `clideo setup` copies local faces into the workspace's `public/fonts-local/`. A missing local font **fails the render** — never let it fall back silently. Sans: system Helvetica Neue (macOS); on Linux pass `sansFont` explicitly.

## 8. Anti-patterns

- TikTok highlight box / per-word colour on every word / karaoke underline (not this style).
- Captions in dead zones or under the right button rail (see `safe-zones.md`).
- One-word running cards, orphan connectors, re-centring lines.
- Editorial on filler; two editorials in a row; transcript-caption text that is not what is said. An independently authored `openingHook` is a headline, not a transcript caption.
- Mixing several hook colours in one normal video.
- Shipping misheard words.
