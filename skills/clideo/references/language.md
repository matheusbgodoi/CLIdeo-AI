# Language — any spoken language, Brazilian Portuguese first

CLIdeo AI's instructions, code and docs are English; the video is not. Captions show exactly what was said, in the language it was said. File names for the user and the hand-off message use the user's language (Matheus: Portuguese).

## 1. Set the language explicitly
1. Identify the spoken language from the request and the first seconds of the take. Mixed speech (Portuguese with English product names) counts as the main language.
2. Transcribe with an explicit language, never auto-detect on short takes: `clideo transcribe … --lang pt` / `--lang en` (ISO 639-1).
3. Put the BCP-47 tag in the caption spec: `"language": "pt-BR"` (required; `make-plan` stops without it). Every block inherits it; a block may override it (`{"mode": "editorial", "language": "en-US", ...}`) for a line spoken in another language.
4. `check-plan` warns when a language has no connector lists (below) or when a plan predates the field (read as `pt-BR`).

## 2. What the language changes
| Part | Language-dependent? | Where |
|---|---|---|
| Caption text | Yes — what was spoken | transcript + `fixes` |
| Connectors (rendered small, stick to the next word) | Yes | `engine/.../lib/language.ts` |
| Trailing connectors (never end a card; move to the next one) | Yes | `lib/language.ts` |
| Card limits, timing, holds, placement, hooks, safe zones | No | `lib/segmentation.ts`, `lib/captionTrack.ts` |
| Fonts | Must cover the alphabet (accents) | `lib/fonts.ts` |

Lists exist for `pt` and `en`. Another language still captions every word correctly; only the connector rules are off. To add one: add its lists in `lib/language.ts` (function words that should shrink; the subset that must not end a card — articles, prepositions, conjunctions), add a case to `tests/plan.test.mjs` ("language picks the connector lists"), run `npm test`.

Why it matters: `no` is a connector in Portuguese (`em + o`) and a negation in English. With the wrong language, "I said **no**" renders the key word small.

## 3. Brazilian Portuguese (pt-BR)
- **"Legenda" means two things.** Burned captions (`captions.md`) or the post caption — the text pasted into Instagram or TikTok with hashtags and CTA (`post-caption.md`). "Legenda pro post" (caption for the post), "legenda do TikTok", "legenda viral pro vídeo que você editou" (a viral caption for the video you edited), "descrição" (description), "copy", "hashtags" → the post caption. Write it in pt-BR, with the community's English terms where those are the usual words.
- **Speech as spoken.** Keep colloquial forms — `pra`, `pro`, `tá`, `tô`, `né`, `cê` — do not normalise them to `para`/`está`. Fix only mishearings.
- **English inside Portuguese tech speech** is where Whisper fails most. Check every product and repo name against its source page and fix by index (`fixesAt`). Seen in the example reel: `Cloud Code` → `Claude Code`, `vibe code` → `vibe coding` (two of three transcriptions + the script agreed), `capture` → `CAPTCHA`, `super` + `poderes` → `superpoderes` (`join`), `repôs` → `REPOS`.
- **Numbers** as spoken, Brazilian format: thousands with a dot (`323.849`), decimals with a comma (`2,5`). Do not convert to English format.
- **Accents in caps** (`VOCÊ`, `AÇÃO`): render a still of every hook and editorial card with `ç ã õ ê` and check the glyphs; Chamberi, Redaction and Playfair carry them.
- **Editorial lines**: transitions are never editorial — `então`, `e aí`, `tipo`, `né`, `beleza`. Impact lines in pt-BR reels are often a negation (`não é X, é Y`), a number (`mais de 60`) or a contrast (`antes… agora…`).
- **Connectors** (pt list): articles, `de/da/do`, `em/na/no`, `por/pra/pro`, `com/sem`, `e/ou/mas`, `que/se/como/quando`, plus `isso/esse/já/só/mais/é`. English function words common in pt tech speech (`the`, `of`, `to`…) are in the pt list too.

## 4. English
- Transitions never editorial: `so`, `anyway`, `like`, `basically`, `okay`.
- Connectors (en list): articles, prepositions, `and/or/but/so/if`, `that/this/these/those`, `is/are/was/were/be`, `it/its`. Negations (`no`, `not`, `never`) and pronouns stay content words.
- Numbers: `323,849`, `2.5`.

## 5. Status
The pt-BR path is proven on a real, posted reel ("5 repos", `examples/five-repos/`). The English path is covered by unit tests (`npm test`), not yet by a real English take — check the first one's contact sheet with extra care.
