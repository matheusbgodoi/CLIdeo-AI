# Cutting — from raw take to tight reel

Tags: [OM] OpenMontage, [PM] personal-media MCP, [H] unsourced heuristic. Where sources conflict, the **default** below is the rule; the alternatives are listed so a brief can override them.

## 1. You cannot watch the take — derive every cut

Never guess a cut. Every in/out comes from measured evidence: word timestamps, speech blocks, or a measured silence valley [PM]. Build the content model (§2) before choosing anything.

## 2. Content model (before cutting)

1. **Probe**: duration, fps, resolution, rotation flag, audio streams. Never add a rotation on top of the stored flag [PM].
2. **Transcribe** with word times + probabilities (OpenMontage `transcriber`, `language` set explicitly, `model_size: "medium"`+; `large-v3` for final timing). Flag words with probability < 0.7 (names, brands, jargon) and build a `corrections` map.
3. **Speech/silence map**: personal-media `edit_detect_speech` / `edit_probe_audio` (10–20 ms RMS) when available; else `silence_cutter` with `mode: "mark"` (−35 dB, 0.5 s).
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

Several clips from a long source (clip-factory) [OM]:
- Score each candidate 1–5 on `hook`, `coherence`, `value`, `energy`, `platform_fit` [OM criteria; weights H]. Require hook ≥ 4 and coherence ≥ 4; rank by sum; diversify families (`hook`, `insight`, `story`, `proof`, `opinion`).
- **Standalone test**: reject or widen a clip with unresolved pronouns, references to earlier context, a long lead-in, or an end before the payoff.
- Yield: 3–6 clips per 15–30 min of source, 5–10 per 30–60 min, 8–15 per 60+ min. Never pad.

Duration (sources conflict — choose by goal and say which):
- **Reach** (default for hooks/teasers): 15–30 s [OM].
- **Value/education**: 45–90 s; over ~105 s cut the most explanatory block, not the shortest [PM].
- Third-party completion stats in OpenMontage are unverified — do not quote them as fact.

## 4. Cut rules (defaults)

1. Cut only at **speech-block edges or measured silence valleys**, never mid-word. A valley ≤ −38 dB lasting ≥ 0.10 s in a 10–20 ms envelope is a clean cut [PM]. Use **one threshold per project** for probe and build.
2. **Handles**: 50 ms before the first syllable, 40 ms after the last [PM]. **Block heads often start with a breath** (−25 to −37 dB for 0.3–0.6 s, above the silence threshold, so speech-block tools include it): scan the head and start at the valley after the breath, or drop the first word when the breath runs straight into it (no valley) [H, "calendário 2030"].
3. **Pauses**: remove gaps ≥ 0.5 s; keep sentence-end breaths of 0.3–0.6 s (about 5–6 per 100 s — zero pauses sound robotic) [PM]; the hook is gapless [H].
4. **Filler** (pt "é…", "tipo", "né"; en um/uh, "like"): cut on word timestamps; Whisper often omits fillers, so confirm the gap on the envelope [OM/H].
5. **Restarts/repeats**: keep the final clean take; detect by text overlap between adjacent blocks [PM].
6. **Frame accuracy**: final cuts must re-encode. `video_trimmer` with `codec: copy` and its `concat` snap to keyframes — never use them for final cuts [OM gotcha]. `silence_cutter` `remove` re-encodes but joins without an audio crossfade: add a 5–10 ms `afade` in/out per segment to avoid clicks [H].
7. **Lip sync**: audio and video share every in/out. After a speed change, caption/overlay time = t / speed factor [OM].
8. **J/L cuts**: only when the picture cuts to B-roll/overlay (single camera) — J: next audio ~0.5 s early; L: current audio ~0.5 s past the cut; hard cuts at topic changes [OM].
9. **Jump-cut mitigation**: alternate scale per block 1.00× / 1.10–1.20× centred on the face — `SpeakerStage` does it at render time (a zoom change on a cut point; layouts.md §4), so nothing is baked into the cut. Never the same scale on both sides of a cut [H]. Or hide the jump with an overlay/B-roll cutaway anchored to block edges (an overlay ending 8 frames early flashes the face for 0.27 s) [PM].
10. **Reframing**: `auto_reframe` for 16:9 → 9:16 (it may fall back to a Haar cascade: verify the face stays in frame; downgrade to 4:5 honestly if it fails) [OM].

## 5. Pacing

- **Hook (first 1–2 s)**: frame 1 already interesting (no logo, no "fala galera" / "hey guys"); voice starts immediately; hook text on screen ≤ 0.5 s (the caption track's `hook` block). A cold-open hook may be lifted from later in the take [PM/H].
- **Rhythm**: some visual change every ~2–4 s at uneven intervals (cut, punch-in, caption card, overlay); semantic re-hook every 6–10 s; no static hold > ~4 s [OM/H].
- **Speed**: 1.2–1.5× is acceptable for setup, 1.0× for the payoff; 1.25× is the safe tightening ceiling for speech [OM].
- **Ending**: one CTA (editorial caption), no trailing silence, hard cut — no fade-out; for loops the last line connects back to the first [OM/H].
- **30 s template** [OM]: hook 0–1 s · problem 1–5 s · solution 5–22 s · result 22–28 s · CTA 28–30 s.

## 6. Cut list → captions

All caption and overlay times live on the **post-cut timeline**. After cutting, re-transcribe the cut (simplest, also verifies the edit) or remap word times through the cut list. No caption card may straddle a cut; overlays start/end on block edges; keep hook and CTA free of overlays.

## 7. Engines for cutting

| Engine | When | Notes |
|---|---|---|
| personal-media MCP (`edit_guide` first, then `edit_plan` → `edit_build_sequence` → `edit_render_final`, or `edit_autocut`) | Optional local MCP (on the author's machine); Premiere XML hand-off | Most rigorous cut-point rules; on any error surface it — never install fallbacks |
| OpenMontage `silence_cutter` + FFmpeg re-encode | Portable path | −35 dB / 0.5 s / 0.08 s padding defaults; add afades |

Hand-off note after cutting [PM]: block table (in/out in s and frames), unused takes with reasons, what the footage is missing, 2–3 optional extra cuts with their cost.
