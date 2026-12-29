# Retention — content engineering for short vertical video

"Content engineering" here means treating attention as something designed and measured: what the viewer sees and
hears in the first second, how often something changes, where the turn and the payoff fall, how it ends. Tags:
**[P]** platform statement or published study · **[S]** reputable secondary source quoting a platform ·
**[H]** creator heuristic — a starting value to calibrate against the user's own retention graphs, not a law.

Two warnings from the research (2026-11-03, sources in `sources.md`):
- More stimulus is not always better: behavioural engagement follows an **inverted U** in the number and pace of
  shots — moderate beats maximal [P, arXiv 2604.19995]. Don't cut for the sake of cutting.
- Repertoire and specificity drive distribution more than hook tricks; views without recognition are traffic
  (Bernardo Precht's "content operating system": delegate execution, keep judgement) [H]. The tool can polish the
  packaging; the angle and the specific story are the author's.

## 1. What the platforms say
- Instagram's three main ranking signals: watch time, likes, **sends** — sends per reach weigh most for reaching
  non-followers [P, Mosseri 2025-01]. Insights report the **skip rate**: views skipped within the first 3 s [P via S,
  2025-08].
- TikTok's creative guide: say the value within **3 s**, land the hook within **6 s**, on-screen text at **5–10 words/s**,
  transitions/stickers/graphics to hold watch time, sound on, people on screen, native (unpolished) look, 9:16 inside
  the safe zones, a clear CTA [P, ads guide 2025-06 — the most explicit platform document].
- Feed attention: recall measurable after **0.25 s**; average 1.7 s per item on mobile; the key message early and
  understandable **without sound** [P, Meta 2016]. Captions are mandatory.
- YouTube Shorts count a view on every start **and replay** (2025-03-31) [S] — a loop that invites a replay counts.

## 2. The rules Clideo applies

Scope: viral short-form (`edit-intent.md`), not a compulsory template for ads or long YouTube videos. Numerical timings are review prompts, not neurological thresholds. The operator’s 2026-11-04 complementary-hook preference supersedes the old “same words” rule; science and its limits are in `dual-hook-evidence.md`.
| # | Rule | Value | Source | Where |
|---|---|---|---|---|
| 1 | Frame 0 is content: no fade from black, logo or intro; first visual change | ≤ 0.5 s | [P] Meta + [H] | edit, `retention` |
| 2 | Speech starts (no breath or silence at the head) | ≤ 0.3 s | [P] skip rate + [H] | cutting, `retention` |
| 3 | The promise/topic said by 3 s; the hook complete by 6 s; no generic opener ("oi gente", "hoje vou falar") | 3 s / 6 s | [P] TikTok | edit plan, `retention` |
| 4 | Spoken hook and independent headline offer complementary angles on one truthful promise; faithful speech captions stay readable. Visible from frame 0, usually about 3 s and ≤ 8 headline words; explicit verbatim/none overrides | editorial starting points | [H] operator preference, 2026-11-04 | `dual-hook.md`, `openingHook` |
| 5 | Burned captions, ≤ 10 words/s, 1–4 words per block, inside the safe zones | ≤ 10 w/s | [P] TikTok, Meta | captions, `retention` |
| 6 | No stretch over 3 s without an interrupt (cut, punch-in, b-roll, panel, graphic); median shot 1.5–3 s; no bursts of 3+ cuts under 0.8 s | 3 s | [P] TikTok + arXiv, values [H] | edit plan, `retention` |
| 7 | Pauses over 0.25 s inside speech removed; restarts and repeats cut — except a deliberate beat (the hook's "watch this" hold) | 0.25 s | [H] | cutting, `retention` |
| 8 | Give the first useful answer early; deepen with proof/examples. Delay a full reveal only when the actual story earns it, never to satisfy a percentage | by the promise | [H] operator’s posted reference + current intent | edit plan |
| 9 | A real turn can renew interest; choose a card/SFX only when it explains that turn. Do not manufacture a pivot or noise at a fixed fraction | ~40–55 % is a review heuristic | [H] Kallaway | edit plan, `retention` |
| 10 | End ≤ 1.5 s after the last word; no end card, no "é isso, pessoal" | 1.5 s | [H] Hoyos | cutting, `retention` |
| 11 | Loop: the last line or frame leads back into the first | — | [S] + [H] | edit plan, `retention` (similarity) |
| 12 | Length 25–45 s for a talking head with one idea (a list or a lesson: 45–90 s, cutting.md §3); over 60 s only when the retention graph holds | ~34 s | [H] Hoyos | edit plan, `retention` |
| 13 | One "send moment": something specific and useful to forward ("manda pra quem…") | 1 | [P] Mosseri (sends) | script/edit plan, post caption |
| 14 | Specific: numbers, names, a concrete scene in the script | — | [H] Precht | script |
| 15 | Sound: leveled voice, bed under it, SFX only on meaningful events, ~≤ 1 per 2 s under speech | — | [P] TikTok + [H] | `sfx.md`, `audio.md` |
| 16 | Measure and iterate: skip rate, average watch time, sends and likes per reach; record 3–5 hook variants | — | [P] + [H] | after posting |

## 3. The check
```bash
clideo retention final.mp4 --words words_final.json --lang pt [--json retention.json]
```
Measures rules 1, 2, 3 (prints the first 3 s for you to judge; flags generic openers), 5, 6, 7, 9 (turn words in the
middle), 10, 11, 12 on the finished reel — shots and changes from `analyze.py`, speech from the transcript. Output:
`PASS / WARN / INFO / CHECK` per rule with the measured value and the source tag. A WARN on a heuristic is a question
to answer in the hand-off ("the 2.6 s silent hold at 4 s is the hook's beat, kept on purpose"), not a failure.
Run it before the second gate for viral shorts and report its table with the QA numbers. The checker does not understand the headline’s meaning or measure causal retention gains. Review `openingHook` with `clideo check`; inspect the final visual and auditory opening separately and together. Purposeful longer holds may correctly receive a pacing warning.
