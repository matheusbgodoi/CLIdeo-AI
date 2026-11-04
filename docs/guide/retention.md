[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Retention: content engineering

Treat attention as something designed and measured: what the viewer sees and hears in the first second, how often
something changes, where the turn and the payoff fall, how it ends. Clideo turns the rules into edit decisions and a
check of the finished reel. Every rule says where it comes from — **[P]** platform statement or published study,
**[S]** reputable secondary source, **[H]** creator heuristic to calibrate on your own retention graphs.

## What the platforms say
- **Instagram**: watch time, likes and **sends** are the main ranking signals; sends per reach weigh most for reaching
  non-followers [P]. Insights show the **skip rate** — views skipped in the first 3 s [P].
- **TikTok** (creative guide): the value within 3 s, the hook within 6 s, on-screen text at 5–10 words/s, transitions
  and graphics to hold watch time, people on screen, a native look, a clear CTA [P].
- **Meta research**: recall after 0.25 s of exposure; 1.7 s per item in a mobile feed; the message early and readable
  without sound [P].
- **YouTube Shorts** count every start and replay as a view [S] — a loop that invites a replay counts.
- **More is not always better**: engagement follows an inverted U in the number and pace of shots — moderate beats
  maximal (arXiv 2604.19995) [P]. Specificity and a human angle carry distribution further than hook tricks [H].

## The rules in the edit

These are viral short-form heuristics, not requirements for every ad or long YouTube video. Explicit intent wins. No numerical timing below is a neurological threshold; [evidence limits](../../skills/clideo/references/dual-hook-evidence.md) distinguish research from editorial choices.
| Rule | Value | Source |
|---|---|---|
| Frame 0 is content, first visual change | ≤ 0.5 s | [P] + [H] |
| Speech starts | ≤ 0.3 s | [P] + [H] |
| Topic said / hook complete | 3 s / 6 s | [P] |
| Independent headline complements the spoken hook; accessible captions remain faithful | about the first 3 s, adjusted to reading | [H] operator preference; [intent guide](edit-intent.md) |
| Burned captions | ≤ 10 words/s | [P] |
| Longest stretch without a cut, punch-in, b-roll or graphic | ≤ 3 s | [P] + [H] |
| No bursts of 3+ cuts under 0.8 s | — | [P] + [H] |
| Pauses inside speech | ≤ 0.25 s (except a deliberate beat) | [H] |
| Re-hook (a turn: "mas…", "o problema é…") | ~40–55 % | [H] |
| First useful answer early, deeper proof afterwards; only intentional story reveals wait | by the actual promise | [H] |
| End after the last word, no end card | ≤ 1.5 s | [H] |
| Loop back into the first frame/line | — | [S] + [H] |
| Length for a talking head | 25–45 s | [H] |
| One "send moment" — something worth forwarding | 1 | [P] |

## The check
```text
$ clideo retention final-v3.mp4 --words words_cut_v3.json --lang pt
PASS   first visual change                   0.03 s                       target ≤ 0.5 s
WARN   longest stretch without an interrupt  3.0 s (from 40.1 s)          target ≤ 3 s
PASS   median shot                           1.43 s (29 shots)            target ≈ 1.5–3 s
WARN   bursts of 3+ cuts under 0.8 s         1                            target 0 (moderate pace)
INFO   length                                54.9 s                       target 25–45 s talking head
PASS   speech starts                         0.00 s                       target ≤ 0.3 s
CHECK  first 3 s say the topic               “Olha a diferença entre essas duas animações aqui.”
PASS   words per second (captions)           max 7 in 1 s                 target ≤ 10
WARN   pauses over 0.25 s inside speech      10 (longest 2.56 s)          target 0
CHECK  re-hook in the middle                 no turn word at 35–60 %      target ≈ 40–55 %
PASS   end after the last word               0.14 s                       target ≤ 1.5 s
```
<sub>The posted "calendário 2030" reel (sources column omitted here). The 2.56 s pause is the hook's deliberate
"watch this" hold — a WARN on a heuristic is a question to answer in the hand-off, not a failure.</sub>

Full rules, sources and how the agent applies them: [`retention.md`](../../skills/clideo/references/retention.md).
