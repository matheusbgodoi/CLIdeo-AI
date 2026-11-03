# Post caption — the text published with the video (shared method + platform routing)

The post caption is the description the user pastes into the platform with the video. It is **not** the burned
captions (`captions.md`). In pt-BR both are called "legenda"; "legenda pro post", "legenda viral", "descrição",
"copy", hashtags or CTA mean the post caption. Write it in the user's language (pt-BR for Matheus) from the video the
skill just made. Platform rules live in their own files:

| Target | Read | Checker |
|---|---|---|
| Instagram Reels | `post-caption-instagram.md` | `clideo post-caption FILE --platform instagram` (default) |
| TikTok | `post-caption-tiktok.md`; examples and acceptance cases in `post-caption-tiktok-evals.md` | `clideo post-caption FILE --platform tiktok` |
| YouTube Shorts | not researched yet: write title + short description with §2–§4 below, say it follows no platform research | — |

## 1. Which caption(s) to write — decided by the delivery target
The target comes from the request or the caption spec's `"safeZone"` (`safe-zones.md`):

| `safeZone` / request | Post caption(s) to deliver |
|---|---|
| `instagram-reels` (the default), "pro Instagram", "reels" | Instagram |
| `tiktok`, "pro TikTok" | TikTok |
| `all-platforms`, "pra todas as redes" | Instagram **and** TikTok, each written for its platform — never one text pasted on both |
| `youtube-shorts` | Shorts title + description (unresearched, see table above) |
| create mode, one picture per channel (`create.md`) | one caption per channel that gets an `_upload.mp4` |

A video edited for one platform and later posted on another gets a new caption for the second platform (adaptation
rules: `post-caption-tiktok.md` §11).

## 2. Text surfaces — never mix them
| Surface | What it is for | Where it is made |
|---|---|---|
| Post caption | context, search terms, one action, hashtags | this file + the platform file |
| Burned captions | the speech, readable without sound | `captions.md` |
| On-screen hook text (first frame) | makes the first frame self-explanatory | the hook card (`captions.md`) |
| Spoken hook | the first sentence said | the cut (`cutting.md`) |
| Cover text | the grid/profile thumbnail | on request |
| Pinned comment | links or details the caption should not carry | on request |

The post-caption hook complements the spoken and on-screen hook; it does not repeat them word for word unless that
helps search or clarity. A caption cannot fix a weak first frame.

## 3. Evidence — label every claim about a platform
`[official]` current platform documentation · `[official, historical]` an older platform statement (useful against
myths, may be outdated) · `[ads guidance]` advertising creative advice (a hypothesis for organic posts, never proof of
organic ranking) · `[practice]` editorial heuristic to test · `[unverified]` anything without evidence — reject it or
call it speculation. Sources: `sources.md` and each platform file's source table.

## 4. Shared procedure
Inputs (from the edit, never invented): the transcript (`words_cut.json`), the edit plan (what is on screen), names
and numbers as spoken and checked, the pages and products shown, the user's profile (voice, CTAs, automations that
really exist per platform). Internal fields: `platform`, `topic`, `format`, `audience`, `video_promise`,
`verified_claims`, `unknowns`, `primary_goal`, `primary_keyword`, `secondary_keywords`, `cta_mechanism`.

1. **Promise** — complete "this video helps [audience] [specific gain] through [real content]".
2. **One primary goal** — the platform file lists them; the goal picks the CTA, it does not steer an algorithm.
3. **Hooks** — draft 6–10 first lines from different mechanisms; keep 2–3 finalists that are not paraphrases.
4. **Body** — 1–3 concrete facts or benefits, each checked against the video.
5. **CTA** — one action that exists on that platform (a DM automation on Instagram is not one on TikTok).
6. **Discovery** — the literal subject in the prose, the way people search it; a few topical hashtags.
7. **Review** — the platform rubric, then `clideo post-caption` until it prints OK.

Never: guaranteed views/sales/followers; a heuristic presented as a platform rule; invented names, numbers, tests,
links, features, trends or tag popularity; "I tested" without the video showing it; clickbait the video does not pay;
Markdown (both platforms show `**` as typed); claims a medical, security or AI demo cannot back.

## 5. Pipeline and delivery
- After the video is delivered (`workflow.md` §8; `create.md` delivery), write one file per target platform:
  `artifacts/post-caption-instagram.txt`, `artifacts/post-caption-tiktok.txt` — plain text, ready to paste.
- Check each: `clideo post-caption artifacts/post-caption-<platform>.txt --platform <platform> [--lang pt|en]
  [--keyword WORD] [--search "TERM"]` until it prints OK; fix warnings or explain them in the hand-off.
- Copy to the Desktop with names in the user's language: `<title> - legenda instagram.txt`,
  `<title> - legenda tiktok.txt` (only one platform → `<title> - legenda.txt`).
- Hand-off: each caption **first**, exactly as it will be pasted, labelled by platform; then ≤ 3 lines of diagnosis
  (goal · hook · CTA) and one alternative angle.
- Response modes (any video, even one not edited here): **caption only** ("só a legenda", "só o texto") → only the
  text, no preface · **variants** → 2–3 versions with different goals (search / saves or shares / conversation), same
  facts · **complete** → caption + spoken hook + first-frame text + cover text + keywords + hashtags with their role +
  CTA + one test hypothesis · **research** (trending tags) → only with a dated, regional source checked live;
  otherwise say the tags are relevant, not verified trends.
- Results shared later: platform-specific metrics and method in each platform file; compare similar topics and
  lengths, one variable at a time, never causality from one video.
