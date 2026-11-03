# Dub — the same reel in another language

An edited reel re-voiced in another language (pt-BR → en, es, …): a translated voice on the original timeline, the original music, b-roll audio and SFX kept, captions in the new language. **You (the agent) translate; `scripts/dub.py` handles timing and audio.** No lip sync: the picture is not changed, so the dub follows the phrases, not the mouth. Prefer it for reels where the speaker is not on screen all the time, or say so to the user.

## 1. Flow
| Step | Command | Output |
|---|---|---|
| 1. Segments | `python dub.py prepare cut_voice.wav segments.json --lang pt --to en --words words.json` | phrases with `start/end/duration`, `gapBefore/gapAfter`, `text`, empty `target`, `maxChars` |
| 2. Translate | you fill every `target` (§2) | same file |
| 3. Voice | `python dub.py voice segments.json dub/ --engine say\|elevenlabs\|command --voice NAME --lang en` | `dub/dub.wav` (48 kHz, original timeline), `dub/fit.json`, `dub/clips/` |
| 4. Background | `python dub.py mix audio-plan.json dub/dub.wav mix_en.wav --root PROJECT` or `python dub.py mix mix.wav dub/dub.wav mix_en.wav --separate` | `mix_en.wav` at −14 LUFS, `mix_en_parts/` |
| 5. Captions | `python dub.py words dub/dub.wav words_dub.json --lang en --segments segments.json` → spec `"language": "en-US"` → `clideo plan` | `words_dub.json` |

Run the scripts with the CLIdeo venv's Python (`$CLIDEO_VENV/bin/python -I`; `paths.mjs`). `prepare` without `--words` transcribes the voice first (`transcribe.py`, `--model medium`). Use the edit's **cut** voice (`cut_voice.wav`), so the dub lands on the cut's timeline. Then mux `mix_en.wav` under the muted render and `clideo finalize` as usual (`audio.md`).

## 2. Translating (step 2)
- **Fit `maxChars`.** It is `duration × cps`: what the voice says at natural speed inside the segment's slot. Up to ~12 % more is absorbed by tempo; more than that spills into neighbouring silence or comes back as too long. `cps` defaults per target language (en 15, es 15.5, pt 14.5 — heuristic); after the first `voice` run, re-run `prepare --cps <the voice's measured rate>` (printed by `voice`) and re-check the long segments.
- **Spoken, not written.** Natural phrasing a native speaker would say on camera; contractions in English; short words over long ones. One sentence per segment; no ellipses, no parentheses.
- **Keep** names, brands, product and model names (check spelling against the source: Whisper's `Cloud` is `Claude`), numbers and the **CTA keyword** (the word the viewer comments) unless the user asks to localise it. Numbers in the target language's format (language.md).
- **Same meaning per segment**, so b-roll, editorial cards and SFX that sit on a phrase still match it. Never move content between segments; shorten instead (drop fillers like `cara`, `tipo`, `né` — they have no equivalent worth the time).
- A segment `voice` reports **too long**: rewrite that target to the `fitsChars` it prints and run `voice` again (only changed segments are re-synthesized).

## 3. Fitting rules (step 3)
Each target goes through `create/tts.py` (same engines and flags as create mode, `create-voice.md`), its leading/trailing silence is trimmed, then it is placed, in order:
1. fits its slot at natural speed → as is, from the original phrase's start (`--fill` slows short clips to fill the slot, never below `--min-tempo` 0.9);
2. fits with a tempo ≤ `--max-tempo` **1.12** → sped up (ffmpeg `atempo`, pitch kept) to end on the slot's end;
3. else tempo 1.12 and the rest goes into the silence **after**, then **before** the slot — at most `--max-shift` 0.6 s per side, keeping 80 ms from the neighbours;
4. else **too long** (exit code 3): placed as early as allowed, reported with `overflowS` and `fitsChars`.

Tempo limits 0.9–1.12 and the 0.6 s shift are heuristics (beyond them speech sounds rushed or drifts off the picture). Clips are cached per text and engine settings: a re-run synthesizes only what changed — it matters on paid engines.

**Engines.** `say` is free and robotic: timing drafts. ElevenLabs premade voices work on the Free plan through the API, but the Free plan grants **no commercial licence** (sources.md); paid plans do. `command` runs any local TTS (`--cmd '… {text} … {out}'`); check its model licence.

## 4. Background (step 4)
**A CLIdeo edit (preferred).** The edit's `audio-plan.json` keeps the voice separate from music, b-roll audio and SFX. `mix` copies the plan with absolute paths (`--root` = the project folder the plan's paths are relative to), swaps `voice.path` for the dub — first matched to the original voice's loudness (stereo LUFS, as `mix.py` plays it) — and runs `mix.py`: same voice chain, ducking, music offset, clips and SFX as the original. `--extend` lengthens the mix if the dub ends later.

**Only a finished mix (`--separate`).** The voice is estimated by **MossFormer2_SE_48K** (a 48 kHz speech-enhancement model, through the `clearvoice` pip package) on the mono downmix, scaled by its least-squares gain, and subtracted from each channel; the dub goes on top at the separated voice's loudness. The model lives in its own venv (`$CLIDEO_SEPARATE_VENV`, default `separate-venv/` next to the CLIdeo venv; Python 3.11/3.12, because `clearvoice` pins `numpy<2`), installed on first use (~1.3 GB venv + 211 MB checkpoints). Outputs `mix_en_parts/bed.wav` and `voice.wav` — listen to the bed first.

**A bed without voice** (a music/SFX stem): `mix bed.wav dub.wav out.wav --voice-ref cut_voice.wav` puts the dub at the reference voice's loudness (without `--voice-ref`, 13 LU over the bed — heuristic, inside audio.md's 12–14 LU).

Every path ends with a gain to `--lufs` (−14) and a limiter at −1.5 dBFS; true peak ≤ −1 dBTP.

### Separation licences (checked 2026-11-02)
| Model | Code | Weights | Used |
|---|---|---|---|
| MossFormer2_SE_48K via `clearvoice` 0.1.2 | Apache-2.0 ([ClearerVoice-Studio](https://github.com/modelscope/ClearerVoice-Studio); the PyPI page states no licence) | Apache-2.0 ([model card](https://huggingface.co/alibabasglab/MossFormer2_SE_48K); "open-sourced and private data") | **default** |
| Demucs `htdemucs` (`demucs` 4.1.0) | MIT | **unclear**: trained on MUSDB (research-only data) + Meta internal songs; the maintainer cannot grant a licence ([README](https://github.com/adefossez/demucs#license)) | no |
| Spleeter | MIT (code only, [README](https://github.com/deezer/spleeter)) | not stated; TensorFlow, old Pythons | no |
| Open-Unmix `umxl` | MIT | CC BY-NC-SA 4.0, non-commercial ([README](https://github.com/sigsep/open-unmix-pytorch)) | no |

A speech-enhancement model removes the voice less cleanly than a music separator (below). When the edit's own stems exist, use the plan path.

## 5. Captions (step 5)
`words` runs `transcribe.py` on the dub (`--model small`, TTS is clean) with the targets as Whisper's prompt (spelling of names), and prints the word match against the targets. The result is the same `[{word,start,end,probability}]` format on the reel's timeline, so the caption track is built exactly as for a recorded take (`captions.md`, `language.md`):
- copy the original spec, set `"language": "en-US"` (connector lists switch to English);
- **re-index every block** (`from`/`to`, `fixesAt`, `join`) against `words_dub.json` — indices are per language. Map each block to the same phrase in the new language: hook → the translated hook, editorial/CTA → the translated impact line, with `hero`/`serif` words picked again in the new language;
- `join` the split numbers (`5` + `.5`), fix casing/names with `fixesAt`;
- `make-plan` → `check-plan` → render; check the contact sheet as for any first English take (language.md §5).

## 6. Measured (calendário 2030, 2026-11-02)
Source: the posted cut voice (54.9 s, pt-BR, 187 words) translated to English by the agent, `say` voice Samantha.

| What | Value |
|---|---|
| Segments | 15 (1.5–5.6 s), every target within `maxChars` at 15 cps |
| Fit (`say` Samantha, measured 15.8 chars/s) | 2 / 15 tempo-changed (1.02, 1.12), 1 shifted 0.19 s earlier, 0 too long |
| Fit (ElevenLabs premade "Liam", eleven_v4, 2 segments, 97 characters) | 2 / 2 tempo-changed (1.036, 1.055), 0 too long; 13.4 chars/s — slower than `say`, so ~10 % shorter targets |
| Dub transcript vs targets (no prompt) | 98.6 % word match (`leap` → `leak`, `AIs` → `AIS`) |
| Plan path | −14.0 LUFS, TP −1.5 dBTP; dub matched to the original voice (−20.6 LUFS stereo) |
| `--separate` on the posted mix vs the edit's true stems | voice-level match within 0.1 LU (−15.8 vs −15.9 LUFS); bed SDR **5.4 dB**, residual 15.3 dB under the original voice (htdemucs, for comparison only: 7.1 dB / 17.0 dB) |
| `--separate` run time (M-series CPU, 55 s) | ~9 s once installed |

## 7. Limits
- No lip sync; the face keeps speaking Portuguese. Phrase timing only.
- `--separate` leaves a faint trace of the original voice in the bed (§6), audible in the dub's pauses on a quiet bed. It does not recover music the original mix ducked under the voice: the bed keeps the original ducking.
- Translation quality is yours to check: read the targets aloud against their slot; ask a native speaker for anything public.
- Whisper can invent a repeated line on a dub that is mostly silence (seen on a 2-segment test); a full dub transcribed cleanly.
