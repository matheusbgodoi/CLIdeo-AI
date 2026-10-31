# Audio — voice, music, SFX, loudness

## Defaults
- **Voice first**: the speaker stays dry and intelligible; everything else ducks under it.
- **Cleanup**: OpenMontage `audio_enhance` preset `clean_speech` (HPF 80 Hz, LPF 13 kHz, 3:1 compression) or `noise_reduce` (adds `afftdn`) for noisy rooms. Its built-in loudnorm targets −16; that is fine as an intermediate.
- **Final loudness (reels)**: normalize **once, at the end**, to **−14 LUFS integrated, true peak ≤ −1 dBTP, LRA ≈ 7** with `scripts/finalize.sh` (two-pass loudnorm; it targets TP −1.5 because AAC encoding overshoots peaks by ~0.1–0.5 dB — measured −0.9 dBFS with a −1 target). Sources conflict (OpenMontage defaults −16; short-form docs and personal-media −14): reels use −14.
- **Clicks at cuts**: 5–10 ms `afade` in/out on every joined segment.

## Music
- Decide music in the edit plan (Gate 1): user's track, `music_library/`, royalty-free search (`pixabay_music`), generated (only if a provider is configured), or none. Never surprise the user at render time.
- Ducking: `audio_mixer` `duck` (sidechain, attack 200 ms, release 500 ms, music ≈ 0.15 under speech ≈ −12 to −16 dB) or a fixed bed −18 to −22 dB under dialogue. Music-only stretches may come up to ~−9 dB below the voice level.
- Start the music with the reel (no fade-up from silence on a hook); `audio_energy` finds where a track gets interesting and whether it must loop.
- Tempo guide [H]: 120–140 BPM energetic, 90–110 explainers. Cut music phrases on beats when the edit allows; beat frames = `round(i · fps · 60 / BPM)` (never accumulate rounded intervals).

## SFX
| Effect | Duration | Level | Placement |
|---|---|---|---|
| Whoosh | 400–500 ms | −18 to −12 dB | starts 10–20 ms before the visual change, peaks on it |
| Subtle whoosh | 200–400 ms | −20 to −15 dB | caption card swaps that need weight (sparingly) |
| Impact / pop | < 300 ms | −12 to −6 dB | stat landing, reveal, hook keyword landing |
| Ticks | per step | low | counters |

- Every SFX belongs to a visual event; thin them out during reading stretches; never on every jump cut.
- Align the perceptual onset, not the peak: if an asset's audible hit is at `a` s and must land at `t`, start it at `t − a`.
- Keep a cue sheet: `id | event | frame | file | asset ref (s) | mix pos (s) | gain`.

## Verify
- `visual_qa` `audio_levels` (or `ffmpeg -af ebur128`) on the final file: integrated ≈ −14 LUFS, TP ≤ −1.
- Decode the final MP4 and spot-check sync at 3 SFX cues (codecs add padding).
- Speech louder than music-only parts.
