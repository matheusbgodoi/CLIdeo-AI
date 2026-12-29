# Cutting — from raw take to tight reel

Tags: [PM] personal-media MCP, [H] heuristic. Where sources conflict, the **default** below is the rule; the alternatives are listed so a brief can override them.

## 1. You cannot watch the take — derive every cut

Never guess a cut. Every in/out comes from measured evidence: word timestamps, speech blocks, or a measured silence valley [PM]. Build the content model (§2) before choosing anything.

## 2. Content model (before cutting)

1. **Probe**: duration, fps, resolution, rotation flag, audio streams. Never add a rotation on top of the stored flag [PM].
2. **Transcribe** with word times + probabilities (`clideo transcribe`, `--lang` set explicitly, `model_size: "medium"`+; `large-v3` for final timing). Flag words with probability < 0.7 (names, brands, jargon) and build a `corrections` map.
3. **Speech/silence map**: personal-media `edit_detect_speech` / `edit_probe_audio` (10–20 ms RMS) when available; else `clideo silences` (−35 dB, 0.5 s).
4. **Visual map**: 5–8 stills (setup, light, framing) with `frame_sampler`; the speaker's face box on stills at several timestamps (used by overlays); `scene_detect` only for multi-cam or screen content.
5. **Per block, extract**: topic and claims · numbers, comparisons, lists, jargon (overlay cues) · hook candidates (surprising claim, question, result, contrarian take) · the payoff of each setup · the CTA · restarts (a short block repeating the start of the next) · repeats (same argument twice) · off-topic material · doubtful facts.
6. **Doubtful facts** go to the hand-off with options (re-record / cover / leave). Never fix them silently.

## 3. Choosing the best moments

Single reel from one take [PM]:
- Best take = no stumble > more concrete > shorter. False starts out.
- For a repeated argument, keep the version that flows into what follows. Keep source order.
- One CTA. Material that belongs to another video is cut whole (it may become the cold-open hook).
- **Story order beats source order when the hook's payoff comes late**: blocks are independent sentences, so move the one that answers the hook forward. "Calendário 2030": the hook says "look at the difference"; the answer ("this evolution took six months") moved from ~50 s to ~32 s by putting the context block (video/image AIs) after it, not before. Keep a block's internal order; reorder only whole sentences [H, approved by the author 2026-11-02].
- **A stalled phrase** ("…o Google Veo… ou… Sora…"): look for a cleaner retake of the same idea elsewhere in the take and splice its first half to the next phrase at a valley ("IAs de vídeo, tipo o Veo, | ou IAs de imagem como…") [H].

Several clips from a long source [H]:
- Score each candidate 1–5 on `hook`, `coherence`, `value`, `energy`, `platform_fit` [H]. Require hook ≥ 4 and coherence ≥ 4; rank by sum; diversify families (`hook`, `insight`, `story`, `proof`, `opinion`).
- **Standalone test**: reject or widen a clip with unresolved pronouns, references to earlier context, a long lead-in, or an end before the payoff.
- Yield: 3–6 clips per 15–30 min of source, 5–10 per 30–60 min, 8–15 per 60+ min. Never pad.

Duration (sources conflict — choose by goal and say which):
- **Reach** (default for hooks/teasers): 15–30 s [H].
- **Value/education**: 45–90 s; over ~105 s cut the most explanatory block, not the shortest [PM].
- Third-party completion stats are unverified — do not quote them as fact.

## 4. Cut rules (defaults)

1. Cut only at **speech-block edges or measured silence valleys**, never mid-word. A valley ≤ −38 dB lasting ≥ 0.10 s in a 10–20 ms envelope is a clean cut [PM]. Use **one threshold per project** for probe and build.
2. **Handles**: 50 ms before the first syllable, 40 ms after the last [PM]. **Block heads often start with a breath** (−25 to −37 dB for 0.3–0.6 s, above the silence threshold, so speech-block tools include it): scan the head and start at the valley after the breath, or drop the first word when the breath runs straight into it (no valley) [H, "calendário 2030"].
3. **Pauses**: remove gaps ≥ 0.5 s; keep sentence-end breaths of 0.3–0.6 s (about 5–6 per 100 s — zero pauses sound robotic) [PM]; the hook is gapless [H].
4. **Filler** (pt "é…", "tipo", "né"; en um/uh, "like"): cut on word timestamps; Whisper often omits fillers, so confirm the gap on the envelope [H].
5. **Restarts/repeats**: keep the final clean take; detect by text overlap between adjacent blocks [PM].
6. **Frame accuracy**: final cuts must re-encode. Stream-copy trims (`-c copy`) and the concat demuxer snap to keyframes — never use them for final cuts. Joined segments need a 5–10 ms `afade` in/out each to avoid clicks [H].
7. **Lip sync**: audio and video share every in/out. After a speed change, caption/overlay time = t / speed factor [H].
8. **J/L cuts**: only when the picture cuts to B-roll/overlay (single camera) — J: next audio ~0.5 s early; L: current audio ~0.5 s past the cut; hard cuts at topic changes [H].
9. **Jump-cut mitigation**: alternate scale per block 1.00× / 1.10–1.20× centred on the face — `SpeakerStage` does it at render time (a zoom change on a cut point; layouts.md §4), so nothing is baked into the cut. Never the same scale on both sides of a cut [H]. Or hide the jump with an overlay/B-roll cutaway anchored to block edges (an overlay ending 8 frames early flashes the face for 0.27 s) [PM].
10. **Reframing**: 16:9 → 9:16 by tracking the face (measure it per segment, layouts.md §3); `clideo reframe` does it, across cuts, and `clideo faces` verifies it; downgrade to 4:5 honestly if it cannot hold [H].

## 5. Pacing

- **Hook (first 1–2 s)**: frame 1 already interesting (no logo, no "fala galera" / "hey guys"); voice starts immediately; hook text on screen ≤ 0.5 s (the caption track's `hook` block). A cold-open hook may be lifted from later in the take [PM/H].
- **Rhythm**: some visual change every ~2–4 s at uneven intervals (cut, punch-in, caption card, overlay); semantic re-hook every 6–10 s; no static hold > ~4 s [H].
- **Speed**: 1.2–1.5× is acceptable for setup, 1.0× for the payoff; 1.25× is the safe tightening ceiling for speech [H].
- **Ending**: one CTA (editorial caption), no trailing silence, hard cut — no fade-out; for loops the last line connects back to the first [H].
- **30 s template** [H]: hook 0–1 s · problem 1–5 s · solution 5–22 s · result 22–28 s · CTA 28–30 s.

## 6. Cut list → captions

All caption and overlay times live on the **post-cut timeline**. After cutting, re-transcribe the cut (simplest, also verifies the edit) or remap word times through the cut list. No caption card may straddle a cut; overlays start/end on block edges; keep hook and CTA free of overlays.

## 7. Engines for cutting

| Engine | When | Notes |
|---|---|---|
| personal-media MCP (`edit_guide` first, then `edit_plan` → `edit_build_sequence` → `edit_render_final`, or `edit_autocut`) | Optional local MCP (on the author's machine); Premiere XML hand-off | Most rigorous cut-point rules; on any error surface it — never install fallbacks |
| `clideo deadtime --render` | Long recordings, or a first pass on any take | finds and cuts the waiting by itself (§8) |
| `clideo silences` + FFmpeg re-encode | Portable path | −35 dB / 0.5 s / 0.08 s padding defaults; add afades |

Hand-off note after cutting [PM]: block table (in/out in s and frames), unused takes with reasons, what the footage is missing, 2–3 optional extra cuts with their cost.

## 8. Long recordings: `clideo deadtime`

An hour with ten good minutes needs no hand work: `clideo deadtime REC.mp4 decisions.json --lang pt --render rough.mov`. With words already made, use `--words words.json` instead of `--lang`. Without either it works from sound and picture alone.

A silence is not dead by itself: somebody may be showing something. Every 0.1 s gets a score from three signals, and only stretches where they agree go. All numbers are heuristics [H], checked on synthetic recordings (`tests/deadtime.test.mjs`), not yet tuned on hours of real footage.

| Signal | Weight | How it is measured |
|---|---|---|
| quiet | 0.45 | below a level between this recording's own room noise and voice (−50 to −28 dB). Not used, with a warning, when music or noise leaves less than 12 dB between them |
| still picture | 0.30 | change in the busiest of 60 tiles, five times a second, against the movement there is while talking: a person is never still |
| no words | 0.25 | words count only where there is sound: transcribers stretch a word over the silence next to it |

- **Cut**: score ≥ 0.76 for at least 1.2 s (`--min`), leaving 0.25 s after a sound and 0.15 s before the next (`--pad`), so a pause becomes a breath of about 0.4 s. Before the first and after the last words everything goes. Edges sit on the quietest 10 ms nearby and on whole frames.
- **Kept**: breaths under 1.2 s; quiet moments with more movement than while talking; a loud sound that is not a word (laughter, a clap) with 0.8 s before and 1.2 s after. A quiet stretch over 30 s with movement keeps its busiest 30 s (`--max-quiet`, 0 keeps all: use it for a silent demonstration).
- **`decisions.json`**: `blocks` (kept ranges in source seconds, the same shape as `clideo silences`), `cuts` with score and reason, `kept` and why, `chapters`, `shorts` (whole phrases, 20 to 60 s, ranked by dense speech, reactions, picture changes, a question or number at the start, a finished last sentence), `warnings`. `decisions.words.json` has the words on the new timeline: `clideo plan --words decisions.words.json --media rough.mov`.
- **`--render`**: frame-exact re-encode, a 20 ms crossfade of the room sound at every join, chapters in the file (from 2 minutes on; at least three, 10 s or longer, YouTube's own rule). `.mov` keeps the voice as 24-bit PCM for the mix.
- With nothing but the picture to go by (no sound track, or music all along and no words), only a frozen picture of 5 s or more goes.
- It removes waiting, nothing else. False starts, repeats and weak arguments are still an editor's choice: work through §2 and §3 on the rough cut.

## Lines lifted from long takes (Graffiti Cut reel, 2026-11-11) [practice]
- Keep the word's own decay: ~0.25 s after the measured out-point with a fade; a short tail (≤ 0.07 s) only where the
  speaker goes straight on. A line cut on the last consonant sounds chopped; he hears it.
- If another voice comes in under the end of a line, trim before it or drop the line; never let its first words ride in.
- A shot never continues after its line with the sound pulled down. Back-time the line so its end (with its breath)
  lands on the next bar, or end the shot with the line.
- A line that is a punchline needs its set-up sentence in the cut, or it is left out.
- A rotation flag can be wrong (a landscape clip carried −90°). If the picture contradicts the flag, decode with
  `-noautorotate` and switch off auto-orientation in any frame reader; never stretch or band a clip to make it fit.
