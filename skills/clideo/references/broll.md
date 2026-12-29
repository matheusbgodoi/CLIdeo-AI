# B-roll — sourcing, keying, page captures, badges, timing

## 1. Sources (in order)
1. **The user's own clips** (provided paths). Inspect each with a contact sheet (`clideo sheet clip.mp4 sheet.png 8`) before placing: find buggy first frames, the moment that carries the idea (a transformation, a before/after), the background type.
2. **Real pages / product UI** — for tools, repos, apps: capture the real page (`clideo capture URL out.png`, dark mode, 2× density, temporary Chrome profile) and animate it with `PageBroll`. Honest and specific; a script line "show the repo" means this.
3. **Drawn animation** — a metaphor, a count or a flow the speaker explains, drawn in code and taped into the panel (`references/animated-broll.md`). Real products stay real (2).
4. **Your own renders** — e.g. a reel produced by the tool itself inside a phone frame when the speaker says "it becomes your video editor".
5. **YouTube / web video** via the `youtube-downloader` MCP (`@kevinwatt/yt-dlp-mcp`, installed globally for Claude Code and Codex) or `yt-dlp` — only when the user owns or may use it; note rights in the hand-off.
6. **AI-generated b-roll** — use studio-design.md for gflow-cli concepts, approved backgrounds and asset continuity. Keep real product UI factual. Verify cost and permissions first.
7. **Pinterest** (`pinterest` MCP) — references and moodboards only; images there are not cleared for publishing.

## 2. Keying (`clideo key`, `scripts/key-clip.py`)
- `--mode green` keys by green **dominance** (g / max(r, b)), not YUV distance: it removes bright screens and dark green vignettes that ffmpeg `chromakey` misses, while black outlines and white highlights survive ("aggressive", like Premiere Ultra Key → Aggressive). Edges: smoothstep alpha + spill clamp.
- `--black-until S` also keys near-black for the first S seconds (e.g. a transformation flash shot on black before the green screen); keep it short — it would also eat dark outlines.
- `--mode white|black` for flat luma backgrounds. `--start` / `--end` trim (buggy first frames); `--strength` (1.0) widens or narrows the key; `--no-despill` keeps the green fringe untouched; `--black-strength` (2.0) for the timed black key.
- Output: VP9 WebM with alpha → `<OffthreadVideo transparent />`. Always check `--preview` (checkerboard) and a strip of frames across the clip.

## 3. Page b-roll (`PageBroll`)
- Props: `src` (capture under `public/`), `view: {x, width}` (image column shown across the frame; `x` is the column **centre** in image px; ~1450 image px wide for readable text at 2× captures), `stops: [{atS, y}]` (image y shown at the content centre over time; eased pans, one per idea), `centerY` (**required**: frame y where the current stop lands; ≈ 650 in a split panel), `highlights`, `accent` (`#E8825F`), `background` (`#0d1117`, GitHub dark).
- Times (`atS`) count from the b-roll's own start (its panel/`Sequence`), not the reel.
- `highlights: [{atS, y, h, x?, w?, holdS?}]` (image px; `holdS` default: until the end): the line spoken is lit — the page dims to 55 % around a rounded box and an accent underline sweeps under it (0.4 s), starting on the spoken word. Locate lines on a 100 px grid crop of the capture; a line-level band tolerates a few px of error.
- Keep one highlight per phrase; `holdS` ends it before the next.

## 4. GitHub badge (`GitHubBadge`)
- Official GitHub mark (primer/octicons `mark-github`, MIT) + `owner / name`, never a URL. Dark translucent pill, white bold name, grey owner. Pops in 0.15 s after the panel (ease-out 0.45 s).
- Props: `name` (required), `owner?`, `size` (42, font size of the name), `delayS` (0.15). It has no position of its own — wrap it:
  `<div style={{ position: "absolute", top: 446, left: 0, right: 0, display: "flex", justifyContent: "center" }}><GitHubBadge owner="o" name="r" size={40} /></div>`
- Place at y ≈ 446 in the panel (just under the Reels top dead zone). One badge per repo/tool shown; the caption does not need to repeat the name.

## 5. Timing clip events to words
- To land clip event at clip time `e` on spoken time `w` while the panel starts at `p`: `startFrom = e − (w − p)` (seconds into the clip). Example: clothes burst at webm 2.3 s on "usando ele" ("using it") 3.25 s, panel at 2.98 s → `startFrom = 2.03`.
- To stretch a clip so a moment lands later: `playbackRate = e / (w − p)` (example: dashboard redesign at clip 3.4 s on "repaginada" ("makeover") 16.46 s, panel at 11.45 s → 0.68). Keep rate ≥ ~0.6 for UI footage.
- B-roll audio: keep it low (−16 to −20 dB, `mix.py` `clips`) and only while visible; never over the voice.

## 6. Facts and rights
- On-screen facts come from the transcript or the page itself (stars, counts). Check spoken claims against the source (`gh api repos/<o>/<r>`, README) and report mismatches in the hand-off, and never repeat a wrong claim in a headline, card or post caption; cut an overstated clause if the take allows it (example: "atualizada de outubro de 2026" ("updated through October 2026") removed — the repo itself says it is not complete).
- Commercial music and third-party clips can be muted or claimed: say so in the hand-off and use cleared material where it exists. One finished mix is delivered; a version without music only when the user asks for it.
