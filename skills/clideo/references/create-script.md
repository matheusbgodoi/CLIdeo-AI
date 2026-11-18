# Create mode — topic to script (autonomous scriptwriting)

Use when the user gives only a **topic, niche or goal** ("make a Reels about X", "a week of shorts for my app") and no
finished script. If a script is supplied, skip to `create.md` §1 and only run stage 6 (content QA).
Output of this stage: `script.md` (chosen script + alternates), `claims.md` (every factual claim with its source),
`research.md` (what was learned), and a beat map for `create.md` §1. Nothing here authorises paid generation,
publishing or connecting a new service; those keep their own approval rules.

Method distilled from two public guides (sources.md, "script"): a hook-template vault (Plutus Media, 2026-11) and a
"social media brain" workflow built on a video-search MCP (2026-11). Their numbers are vendor-reported and
unverified; use them as priors to test with `clideo retention`, never as facts to quote.

## 1 · Intake from a theme (ask nothing the profile already answers)
Fill from `~/.config/clideo/profile.md` first: voice, language (pt-BR default), platforms, CTA, approved claims,
audience. Ask only for what is missing AND changes the film: the one thing the video must prove, a real proof asset
(screen recording, number, person, result) and the CTA. "If you didn't say it, it doesn't go in": a brand value,
feature, number or testimonial that is not in the brief, the profile or a cited source is not written.
Voice file: when the user's own writing is available (captions, messages), derive tone rules from it; do not invent a persona.

## 2 · Research the niche (tool-agnostic)
Goal: find what already wins in this niche so the script borrows proven ideas, not generic ones.
- **Outliers, not big accounts.** Compare each post with its own account's average; a small account that reaches
  10x its norm means the idea worked, not the account. Rank by outlier ratio, then by relevance.
- **Competitor teardown.** For 3–5 accounts: latest posts, which beat their own average, then the exact opening
  line, on-screen text, format (faceless, face to camera, slideshow, POV, screen recording), script with timings,
  and the questions in the comments (each comment question is a 30 s video).
- **Hooks, formats, sounds.** Pull real opening lines from real winners. Note each trend's lifecycle: rising is
  worth filming, peaking is late, dead is skipped. Sound: how many videos use it and whether it still climbs.
- **Sources.** Use what is installed: web search, `yt-dlp`/youtube-downloader MCP for transcripts and comments,
  browser capture of public pages. A dedicated social-video search MCP (Virlo: virlo.ai, TikTok/Instagram/Shorts
  database with per-video analysis) would make this faster, but it needs an account and a connection the user must
  approve; offer it, never connect it unasked. Without it, say the research is narrower (fewer videos, no
  outlier ratio) rather than faking coverage.
- Save findings to `research.md` with URL, date, metric and what was observed vs inferred. Anything not retrievable
  is "not found", never reconstructed.

## 3 · Facts and claims ledger
Every statement that a viewer could check goes to `claims.md`: claim · source (brief, profile, URL, user-provided
proof) · status (approved / needs proof / dropped). Only approved claims reach the script. First-person experience
("I tried…", "my dentist said…", "I lost 15 pounds…") is allowed only when the speaker really has it. Health,
finance, legal and income claims need a source and respect platform ad policy; otherwise reword to what is true or drop.

## 4 · Hook candidates and choice
Read `hook-library.md`. Write 6–10 hooks: each from a different anatomy/category, every bracket filled with a verified
fact or the real proof asset, written natively in the target language (not translated) and short enough for the first
second (`dual-hook.md` for spoken line + complementary visual headline; `retention.md` thresholds).
Choose by criteria, record the reason in `script.md`:
1. true and provable in the first 3–5 s of picture; 2. specific (a concrete object, number, time) over generic;
3. matches the product's real situation (category "use when" lines); 4. fits the channel and audience tone;
5. does not depend on a claim in the ledger that is not approved; 6. at least one counter-intuitive or
active-curiosity option among the finalists. Keep the runner-up hooks as alternates for A/B variants.

## 5 · Script structure and beat map
Promise (hook) → proof (the real product moment, in the order it happens on screen) → payoff → CTA per channel
(`create.md` §1). One idea per sentence, written for TTS (`create-voice.md`), numbers and brands spelled as spoken.
Re-hook at the point `retention.md` flags for the length. Then the beat map (time, picture, motion, on-screen text,
voice, SFX); each beat's picture must exist (real capture, approved motion, or a free renderer) before voice is
generated. Paid model generation stays off unless the user authorised that spend in this conversation.

## 6 · Content QA before voice/render
- Every sentence in `script.md` traces to the ledger or is opinion/story the speaker owns.
- No fabricated insider story (fake NDA, boss, leak), fake authority, fake before/after, fake urgency.
- Hook still reads naturally aloud in pt-BR; no machine-translated template wording.
- Script length fits the target range at the profile's speech rate.
Fail any line → rewrite or drop it, then continue. After render, `clideo retention` and `clideo qc` as usual.

## 7 · Learning loop (when the user publishes and shares results)
Keep `~/.config/clideo/script-log.md` (private, never in the skill folder): date, topic, hook text, anatomy/category,
format, result numbers the user gives, verdict. A flop becomes a rule ("generic curiosity opener underperformed"),
a win becomes a reusable format. Review before writing the next batch. Without the user's numbers, record nothing.

## Overnight watch (optional, only if asked and a scheduler is available)
A daily job that collects fresh videos for the niche and appends to `research.md`, with a weekly summary of what is
rising, what died and which search terms were added. Needs explicit user approval for the schedule and the data source.
