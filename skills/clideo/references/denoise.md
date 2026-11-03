# Denoise — clean the voice before the voice chain

`clideo denoise IN OUT [--engine deepfilter|rnnoise] [--strength DB] [--report]` (`scripts/denoise.py`) lowers background noise (room tone, fans, AC, street hiss, computer hum) in a voice take, locally, without touching the words.

## When to use
- **Order: `adeclip` (if the take clips, `audio.md`) → `denoise` → cut → `clideo mix` (voice chain).** Denoise before leveling: `dynaudnorm` and the compressor lift whatever is in the pauses, so noise left in becomes louder after the chain.
- Use it when the pauses hiss or hum audibly, when a b-roll/music bed would sit on top of room noise, or when two takes from different rooms must match. Measure first with `--report`. If the pause floor is already ≤ −60 dB (a Lark M2S with its on-device noise cancelling), the default is enough, or skip it.
- Run it on the whole take's audio (or `cut_voice.wav`), then point `voice.path` in the audio plan at the result. IN can be a video. With a video OUT the picture is stream-copied and the denoised voice replaces the audio.
- Output: 48 kHz, mono unless IN is stereo. WAV is written as 32-bit float, so the leveling that follows still sees peaks above 0 dBFS.

## Strength (`--strength DB`, default 12)
The most the noise floor may drop. What the engine removes is mixed back at −DB, so pauses keep a quiet, natural room tone. Pure silence makes cuts and the music bed sound gated, and full suppression is where neural denoisers start to sound processed. Heuristic starting points: **6** light touch-up · **12** default (already-cleaned mics) · **18–24** noisy room · **100** everything the engine can remove (check by ear). There is no separate dry/wet: the attenuation limit already is one (DeepFilterNet mixes it per frequency bin, rnnoise in time).

## Engines
| Engine | What | Install (first use, printed) | Speed on the test take |
|---|---|---|---|
| `deepfilter` (default) | DeepFilterNet3 speech-enhancement network, CPU | Own venv `$CLIDEO_DENOISE_VENV` (default `~/.cache/clideo/venv-denoise`, ≈ 420 MB): `deepfilternet==0.5.6 torch==2.5.1 torchaudio==2.5.1 numpy==1.26.4` on Python 3.11 (via `uv` when present, else `python3.11/3.10/3.9 -m venv`). Model 8 MB → `~/.cache/clideo/models/DeepFilterNet3` (sha256-checked) | 207 s take in 6.2 s (Apple M5) |
| `rnnoise` (fallback) | ffmpeg `arnndn` (RNNoise), model "somnolent-hogwash" (speech in recording noise) | 300 KB model → `~/.cache/clideo/models` (sha256-checked) | 207 s in 1.1 s |

Why a separate venv: `deepfilterlib` 0.5.6 has wheels for CPython 3.8–3.11 only and `deepfilternet` needs numpy < 2, while the CLIdeo venv runs Python 3.14 with numpy 2. `clideo denoise --install` sets the engine up ahead of time. `--install --engine rnnoise` fetches the fallback model.

ffmpeg's `afftdn` was measured as a no-download fallback and rejected: on pink room noise it removed only 1–4 dB, and spectral flatness in the pauses fell from 0.26 to about 0.06, which is tonal "musical noise" (the metallic sound to avoid).

## Measured (2026-11-02, this repo, Apple M5, ffmpeg 6.0)
Take: "calendário 2030" `raw_mono.wav` (Lark M2S, 16 kHz mono, 207 s). Noisy copies: the same take plus pink + ½ brown noise (`anoisesrc`, fixed seeds) at 10 and 20 dB SNR against the active speech level. Pauses = the quietest 10 % of 20 ms frames of the original take. Speech = the loudest 30 %. Flatness is measured in the pauses, 100 Hz–8 kHz: it should stay close to the input's, and a large drop means tonal residue. "SNR vs original" is a strict waveform comparison with the untouched take: any small gain or phase change counts as error.

| Input | Engine, strength | Pause floor in → out (dB) | Speech level change | Pause flatness in → out | SNR vs original |
|---|---|---|---|---|---|
| Real take | deepfilter 12 | −61.5 → −72.2 (**−10.7**) | −0.3 dB | 0.026 → 0.044 | — |
| Real take | deepfilter 24 | −61.5 → −81.7 (−20.1) | −0.4 dB | 0.026 → 0.083 | — |
| Real take | rnnoise 12 | −61.5 → −66.0 (−4.5) | −0.6 dB | 0.026 → 0.028 | — |
| +noise, 10 dB SNR | deepfilter 12 | −22.4 → −34.1 (**−11.7**) | −1.1 dB | 0.264 → 0.263 | 4.9 → 12.2 dB |
| +noise, 10 dB SNR | deepfilter 24 | −22.4 → −45.1 (−22.7) | −1.4 dB | 0.264 → 0.258 | 4.9 → 13.0 dB |
| +noise, 10 dB SNR | rnnoise 12 | −22.4 → −33.6 (−11.2) | −1.1 dB | 0.264 → 0.249 | 4.9 → 10.5 dB |
| +noise, 20 dB SNR | deepfilter 12 | −32.4 → −43.7 (−11.3) | −0.9 dB | 0.264 → 0.261 | 14.9 → 15.7 dB |
| +noise, 20 dB SNR | rnnoise 12 | −32.4 → −42.5 (−10.1) | −0.4 dB | 0.264 → 0.228 | 14.9 → 14.8 dB |

Reading it: the floor drop tracks `--strength`, and the speech level barely moves. The −1 dB on the noisy copies is the added noise leaving the speech frames, not speech loss. DeepFilterNet leaves residue with the same character as the input (flatness unchanged), and at 10 dB SNR it beats rnnoise by 1.7 dB of waveform SNR. On the already-clean Lark take rnnoise barely acts (−4.5 dB), while DeepFilterNet still takes its full 12 dB. Neither engine added clipping: the real take arrives with 1135 samples at full scale, and DeepFilterNet's output has 15. Both engines keep timing: rnnoise's 10 ms frame delay (480 samples at 48 kHz) is shifted back, and `tests/denoise.test.mjs` checks that the voice stays in sync.

## `--report`
One JSON line: `noise_floor_in/out_db` and `noise_floor_change_db` (pauses = quietest 10 % of the input's 20 ms frames, a heuristic), `speech_level_*` (loudest 30 %), `gap_flatness_in/out`, `peak_in/out_dbfs`, `clipped_samples_in/out`. It needs numpy, which the CLIdeo venv provides. Treat these as listening proxies: still listen to a pause and a sibilant passage before shipping.

## What it does not fix
- **Reverb / room echo**: DeepFilterNet3 is trained to remove noise, not reflections. Record closer, or treat the room.
- **Clipping**: run `adeclip` first (`audio.md`). Denoising a clipped take keeps the flat tops.
- **Music or other voices** under the speech: those are not stationary noise. Use a source-separation tool instead.
- **Plosives, mouth clicks, breaths**: breaths are speech to the model. The voice chain's breath gate handles them.
- **Band limits**: a 16 kHz recording stays band-limited at 48 kHz output.

## Licences
- DeepFilterNet (code and the DeepFilterNet3 weights in its repository): dual **MIT or Apache-2.0**. Commercial use is allowed. PyPI `deepfilternet` declares MIT. https://github.com/Rikorose/DeepFilterNet (LICENSE, LICENSE-MIT, LICENSE-APACHE) · https://pypi.org/project/deepfilternet/
- PyTorch / torchaudio: BSD-3-Clause. https://github.com/pytorch/pytorch/blob/main/LICENSE
- RNNoise model "somnolent-hogwash-2018-09-01" by Gregor Richards: the author states the models are "not creative and thus … not subject to copyright". Trained on LibriVox (public domain) speech and Xiph's RNNoise noise contributions. https://github.com/GregorR/rnnoise-models (pinned to commit 3eee541). ffmpeg's `arnndn` is part of ffmpeg (LGPL/GPL, already a CLIdeo dependency).
