# Analyze — measure a reference video before copying it

For frame-faithful reconstruction, use the complete CLIdeo workflow in [reverse.md](reverse.md): native-rate frame/ROI/ink measurement, editable layers, local rendering and every-frame comparison. `analyze` remains the editorial/palette/OCR/speech overview; it does not reconstruct or validate a remake.

When the user sends a reference ("make it like this"), measure it first and quote the numbers, not impressions. Read `report.md`, then open `contact-sheet.png` yourself before you describe the film.

```bash
python scripts/analyze.py VIDEO OUTDIR [--lang en] [--no-transcript] [--no-ocr] [--model medium]
#   clideo analyze VIDEO OUTDIR ...
#   --words words.json      reuse a transcript instead of transcribing
#   --cut-score 0.2 --cut-ratio 3   cut thresholds (see Limits)
#   --sample-fps 2          frames per second handed to OCR
```
Runs with the CLIdeo venv (numpy, OpenCV; faster-whisper through `transcribe.py`). The source is only read. A 60 s 720p film takes about 25–35 s on an M-series Mac with the transcript, under 10 s without.

## Outputs (OUTDIR)

| File | What it holds |
|---|---|
| `report.md` | Measurements (shots and pacing, colour, motion, text on screen, audio, speech, structure by time), then a separate **How to recreate this** section derived from them, then method and limits |
| `analysis.json` | Everything in the report plus per-shot data, every cut with its kind and score, the per-frame change score, the pacing curve, OCR lines per sample, the 100 ms loudness envelope, beat times, transcript lines |
| `contact-sheet.png` | One frame per shot (its middle), labelled `#n start-end`, background tone, camera, text kind, and a bar of the shot's palette |
| `strip-1fps.png` | One frame per second, labelled |
| `timeline.png` | Shot colours with cut ticks, cuts/min (5 s window), loudness, speech, captions and type over time |
| `words.json` | Word timestamps (when transcribed) |

What each measure is:
- **Shots** — edits found by spikes in frame change (colour histogram, grey difference, edge swap, each over the whole frame and per half frame, so a split-screen panel cutting on its own counts). Kinds: `cut` (one frame), `fast transition` (a burst up to 0.4 s: whip, flash, wipe), `dissolve`. Pacing: median/mean shot, cuts per minute, shots under 1 s, cuts in the first and last 5 s, the fastest and slowest 5 s, a curve every second.
- **Colour** — k-means in Lab on downscaled frames: 4 colours per shot, 8 overall weighted by duration (hex, share, lightness, chroma). Background tone from the frame border: light ≥ 0.70 luma, dark ≤ 0.30, else mid. Brightness = mean luma, contrast = luma SD.
- **Motion** — energy = mean frame difference (% of full scale); camera from a similarity fit of optical flow on textured pixels: `push in`/`pull out`, `pan`/`tilt`, `static hold`, `static frame, motion inside`.
- **Text on screen** — macOS Vision OCR (`scripts/ocr.swift`) on 2 frames per second plus each shot's middle. Lines are sorted into recurring text (logo bug, watermark, a prop), captions (text matching the words spoken around it, over a picture) and type (the rest, including type that speaks the voice-over on a flat ground). Shot kinds: `kinetic type` (headline text in most of the shot, ≥ 6 % of the short side, flat background), `text over picture`, `captions only`, `no text`. Type beats = times the headline text changes. Without macOS/Swift the OCR is skipped and said so; shots get a `likely type card` heuristic (flat background, still camera, contrast).
- **Audio** — EBU R128 integrated loudness, range and true peak (ffmpeg `ebur128`); tempo from the autocorrelation of a spectral-flux onset envelope with a log-normal prior at 120 BPM, its pulse clarity and beat grid; share of cuts within 70 ms of a beat against chance; the level floor under the voice (10th percentile of 100 ms RMS). Without a transcript, speech is not measured (a voice-band heuristic tried on the test films could not tell the voice-over from the music, so it was left out).
- **Speech** — transcript lines (split at sentence ends or 0.6 s gaps), words per minute overall and while speaking, the hook line and the first 3 s, a CTA line found by keyword in the last 30 % (en, pt, es), the closing line, and the end-card text from OCR.

## Local visual descriptions

On Apple silicon, `--vision 256m` or `--vision 500m` adds English descriptions of visible subjects and actions. CLIdeo loads SmolVLM2 once per video, passes chronological frames from each measured shot, and splits longer shots into windows of up to six seconds. It samples up to eight frames per window, in the same decode used for the contact sheet and OCR, and sends one 512-pixel tile per frame to SmolVLM2. Short events can fall between samples. The descriptions are suggestions for finding footage, with the actual analysis-frame indices and timestamps recorded in `analysis.json`. Review claims against the source before using them in an edit. The model can miss gestures, confuse people or invent details.

Set up the optional MLX environment and cache the desired weights once. From the installed skill directory:

```sh
vision="${XDG_CACHE_HOME:-$HOME/.cache}/clideo/vision-venv"
uv venv --python 3.12 "$vision"
uv pip install --python "$vision/bin/python" 'mlx-vlm==0.8.0'
"$vision/bin/python" -I scripts/analyze_vision.py 256m --download
# Optionally cache 500m for a side-by-side comparison.
"$vision/bin/python" -I scripts/analyze_vision.py 500m --download
```

```sh
clideo analyze VIDEO OUTDIR --lang pt --vision 256m
# Reuse already aligned timestamps when analysing a cut:
clideo analyze CUT OUTDIR --lang pt --words WORDS.json --vision 500m
```

The vision worker loads its pinned weights from the local cache in offline mode. Set `CLIDEO_VISION_PYTHON` to the absolute Python executable if you use a custom MLX environment. Explicit vision requests fail if the model or runtime is unavailable. Compare `visual.segments` across runs, keeping the same source and cut settings. `visual.elapsedSeconds` includes model loading and frame inference; `visual.mlxPeakBytes` is peak active MLX memory. The original measurements, OCR and speech analysis continue to use their own sources.

## Measured accuracy (labelled test films)

Cut detection against hand labels (4 fps contact sheets, each detection and doubtful window checked frame by frame; a label is a picture or layout change, including a type card swapped in place; type building word by word and continuous camera moves are not edits). Labels and checks by the CLIdeo AI maintainer, 2026-11-02; heuristic tuning was done on these same two films, so treat them as training accuracy.

| Film | Labelled edits | Detected | Right | Missed | Extra | Precision | Recall |
|---|---|---|---|---|---|---|---|
| ClickUp 4.0 launch film (1280×720, 59.5 s; kinetic type on light grounds, cuts every 1–2 s) | 30 | 28 | 26 | 4 — two type cards swapped through a fade (17.1, 23.7 s), two UI-card swaps inside a moving transition (27.6, 33.5 s) | 2 — a word added to a headline (0.57 s), a type build (40.7 s) | 0.93 | 0.87 |
| calendário-2030 reel (1080×1920, 54.9 s; pt-BR talking head, split screen, b-roll inserts) | 27 | 28 | 25 | 2 — a top panel sliding in 0.2 s after a flash (18.1 s), the return from a 0.17 s text card (19.8 s) | 3 — a ring animation in a b-roll (13.8 s), a panel dimming (43.2 s), a chart graphic (45.7 s) | 0.89 | 0.93 |

Key numbers the tool reported: ClickUp — 29 shots, median 1.90 s, 28.2 cuts/min, light backgrounds 70 % of the runtime, palette `#F5F7FB` 58 %, `#DBD4E6`, `#181325`, accents `#7658F1` and `#DE3CCD`, kinetic type 69 % of the runtime, −13.8 LUFS, 123 BPM (pulse clarity 0.22, cuts not locked to the beat), 121 words/min while speaking. Calendário — 29 shots, median 1.43 s, 30.6 cuts/min, 45 % of shots under 1 s, captions over picture centred at 43 % of the height, −14.0 LUFS, no usable pulse (0.05), 229 words/min while speaking. Both read correctly against the films; the synthetic tests (`tests/analyze.test.mjs`) pin three colour segments to exactly three shots with the right palette, and a pan to one shot labelled as a pan.

## Limits

- Every threshold is a heuristic tuned on the two films above (cut score 0.2 and 3× the local median within ±0.5 s; bursts ≤ 0.4 s are one transition; edits < 0.12 s apart, or < 0.3 s apart with the picture moving between them, merge; dissolve = colour distance ≥ 0.35 across ±0.5 s between two steady states). Lower `--cut-score` / `--cut-ratio` for a film with soft cuts and check the contact sheet.
- Type that fades out before the next card pops in, and animated layout changes inside a moving transition, can be missed; word-by-word type builds are not edits by design (they are type beats). A shot with a long animated graphic stays one shot.
- Camera labels read graphic motion (a layer sliding) as a camera move and flat frames as static; they say how the frame moves, not how it was shot.
- OCR misreads stylised type and small UI text; only lines ≥ 3.5 % of the short side count as headlines. Captions vs type is decided by matching the transcript and the background, so without a transcript all text is type.
- Tempo is estimated on the whole mix: under a voice the pulse clarity drops; below 0.1 the BPM is reported but not used. A level floor close to the median means a bed **or** an edit with no pauses — listen when speech covers most of the runtime.
- The transcript inherits Whisper's limits (proper nouns: "Cloud" for "Claude", "WorkSpral"); confirm words before quoting them as a hook or CTA.
- The recipe section restates the numbers as instructions; it is a starting point to agree with the user, not a measurement.
