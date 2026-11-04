# Noir Cut — experimental style candidate

Status: **awaiting Matheus's visual and listening approval**. This directory is a local study, not an installed preset, not an `animate` STYLE registration, and not a release. Do not promote it merely because the technical checks pass.

The study reconstructs a provided 14.208-second motion artwork with independently drawn shapes, a substitute typeface, procedural grain and original synthesized sound. No source video frames or source sound samples occur in the standalone outputs. Measured timing and geometry are in `nucleus-profile.json`; this is numerical feature data, not reference pixels.

## Run

Requires Python 3 with Pillow, NumPy and OpenCV, FFmpeg, and a locally installed `~/Library/Fonts/Montserrat-Black.ttf`. The local machine has these dependencies in system `python3`; its Clideo venv lacks Pillow. The font stays local and is not redistributed. Versions used by this local experiment are recorded in `requirements-local.txt`; these are not installed by Clideo setup. No browser is launched.

```sh
python3 render.py --word matheus --out renders/matheus-picture.mp4
python3 render.py --word cria --out renders/cria-picture.mp4
python3 render.py --scene demo --frames 432 --out renders/usecases-picture.mp4
python3 render.py --still 8 --width 1280 --out renders/check.png
python3 sound.py --out renders/audio
python3 sound_usecases.py --out renders/audio
python3 -m unittest test_noir_cut.py
```

Default output is 1920×1080 at 24 fps, 341 frames. Width must be a multiple of 32. The title accepts 1–24 ASCII letters/digits, without spaces. Long titles fit within a reduced type size; this is not a full multilingual title engine.

Mux the picture with the corresponding WAV, then use `clideo finalize INPUT OUTPUT`. `clideo analyze` and `clideo sheet` support review. See `STYLE.md` for the look contract and `SKILL-CANDIDATE.md` for the proposed future agent workflow. Do not run setup on a customized engine workspace: the current setup replaces local `src/clideo` components/lib and only preserves projects/fonts.

## Local proof

The complete private study, extracted reference frames, measurements, review sheets, renders and QA live in `~/Developer/clideo-engine/reels/noir-cut-study/`. Delivery lives in `~/Desktop/Noir Cut - estudo de estilo/`. Those media are not committed here.

The reference is recognizable in palette, layout, beat timing, on-twos motion, inversion, letter collage, isolated transforming letter and lightning exit. Exact font, original brush paths, original audio timbre and exact original simulation are **not matched**. There is no defensible numeric “100% style fidelity” score. This is an editable recreation and a demonstrated reusable candidate, not a certified perfect clone.

## Integration boundary

Approval can promote a subsequent implementation into the main Clideo pipeline. Before that: implement the `animate` STYLE hooks or a supported native backend, expose props/timing cues, prove transparency/compositing and caption safe areas on actual footage, add font fallback and multilingual support, and audition the sound. This experiment does not implement alpha overlays or claim production use over talking-head footage.
