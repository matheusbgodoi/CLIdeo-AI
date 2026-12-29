# Engine — the `clideo` render workspace (React on HyperFrames) + the `clideo` CLI

## Setup
```bash
npx github:matheusbgodoi/CLIdeo-AI install     # skill -> ~/.agents/skills/clideo + links in ~/.claude/skills and ~/.codex/skills
clideo setup                                # engine workspace + fonts + Python venv + tsc (+ animation runtime)
clideo doctor --for render --json           # later: inspect dependencies without modifying the workspace
clideo setup --skip-pip                     # only for an engine-source update, in a safe workspace (add --skip-animate to skip animation runtime)
```
- `clideo` = `node <skill-dir>/scripts/clideo.mjs` (the CLI ships inside the skill; `bin/clideo.mjs` in the repository only forwards to it). A global `clideo` binary: `npm i -g github:matheusbgodoi/CLIdeo-AI`.
- Engine workspace: `$CLIDEO_ENGINE` (default `~/Developer/clideo-engine`, `setup --engine DIR`) — made from `engine/remotion/` (`package.json` with pinned `hyperframes`, `react`, `three`, `typescript`, `esbuild`; `tsconfig.json`). Compositions live in `src/clideo/`. They import a small frame API as `"remotion"`, which resolves to CLIdeo's own `src/compat/remotion.tsx`: no Remotion package is installed. The rest: media in `public/`, reel work folders in `reels/<reel-id>/`. `src/clideo/projects/` (per-reel compositions) and `public/` are preserved on every setup; `npm install` runs only when the pinned dependencies change.
- `setup --from-old DIR` copies compositions (with their `projects/index.ts`), `public/clideo/` and `public/fonts-local/` from a previous render workspace once (APFS clones on macOS); the source is not touched.
- Python: a venv at `$CLIDEO_VENV` (default `~/.cache/clideo/venv`) with numpy, faster-whisper, yt-dlp, opencv-python-headless and `av==15.1.0` (av 19 breaks faster-whisper 1.2.x). Python commands use it when present, else `python3`. Create-mode tools run with `python3` (mlx-whisper, Playwright).
- Fonts: Playfair Display Italic (SIL OFL 1.1) is downloaded from Google Fonts into `src/clideo/fonts/` once; licensed local faces are copied into `public/fonts-local/` when installed on the machine (Chamberi Display Bold Italic, Redaction Italic).
- Animation runtime: `setup` installs `playwright-core@1.63.0` into `~/.cache/clideo/animate` (once); `clideo animate` puts a shim first on `NODE_PATH` so the vendored toolkit's `require("playwright")` drives the installed Chrome/Chromium (`CHROME_BIN` overrides). No Playwright browser download.
- Needs: ffmpeg/ffprobe, Node ≥ 18 with npm (≥ 22.19 to render), Python ≥ 3.10, Google Chrome or Chromium for `capture` and drawn panels. Nothing else is cloned or installed.

The `reverse` workflow additionally uses the existing Pillow dependency and runs entirely through native Python/FFmpeg; no browser or HyperFrames package is used. Its JSON layer renderer is separate from the React compositions (reverse.md).

## Update and uninstall
- Update: pull the repository (or use npx) and run `install` again, then `clideo setup --skip-pip`. `install` refuses to run from the installed copy itself.
- `clideo uninstall` removes `~/.agents/skills/clideo` and its links; the engine workspace and the venv stay. Install options: `--agents-dir`, `--claude-dir`, `--codex-dir`.

## CLI (every command and flag)
| Command | Script | Arguments and flags (defaults) |
|---|---|---|
| `style` | `style.mjs` | `setup-three`, `layers OUT`, `three JSON OUT`, `anime JSON OUT [FRAMES] [VARIANT]`, `pastel OUT [FRAMES]`, `curves OUT [FRAMES]`, `bake OUT`, `vfx EFFECT OUT [FRAMES] [ABC]`, `painterly\|brush-normal\|voronoi\|character\|organic OUT [FRAMES] [VARIANT]`, `brushes OUT [SIZE]`, `paint-normals FILE.blend OBJECT OUT [--size N] [--stroke K] [--density K] [--seed N] [--normal-only] [--for-animation]`, `hygiene FILE.blend NAME [COPY.blend]`, `angles FILE.blend SUBJECT OUT`, `hair-check FILE.blend HAIR OUT --head MESH [--attach A,B] [--scalp GROUP] [--frames N,N] [--cut layered]`, `views REFS RENDERS OUT [LIMIT]`, `pairs ART RENDER OUT [GRID]`, `scan VIDEO\|FOLDER OUT [DETAIL]` (macOS), `hair-motion FILE.blend HAIR OUT FRAMES [--head OBJECT] [--collide A,B] [--metre UNITS]`. Fresh paths, one-based CSV or all. Blender runs in its own profile, away from the user's. [Paint](studio-painterly.md) · [Character](studio-character.md) · [Organic](studio-organic.md) · [Effects](studio-vfx-2d.md) · [GP](studio-anime.md) · [WebGL](studio-three.md) |
| `studio` | `studio.mjs` | `MODE` (brief, edit, asset, film-2d, film-3d, create, score, sound, vfx, color, pastel, vfx-2d, curves, anime, three, hardware), `plan TIMELINE`, `queue TIMELINE FLEET`, `sheet VIDEO N,N,... OUT.jpg`, `audit SCENE.blend CHECKS`, `stem TIMELINE TRACK OUT.wav`, `sample TIMELINE SCORE OUT.wav` ([clock](studio-clock.md), [sampler](studio-sampler.md)) |
| `score` | `score/score.py` | `check SCORE.json` · `render SCORE.json OUT_DIR [--bank DIR]` (stems, `mix.wav`, `master.wav`, `report.json`, `notes.json`) · `master IN.wav OUT.wav [--lufs -14] [--peak -1] [--limit 3]` · `measure FILE` · `bank list \| show NAME \| fetch NAME[,NAME] \| index FOLDER NAME ARTICULATION held\|struck\|drum` `[--to DIR]` — original music from recorded instruments (studio-score.md, score-format.md, studio-sampler.md) |
| `lips` | `lips.mjs` + `lips/` | `WORDS.json OUT.json [--audio dry.wav] [--fps 24] [--lang pt\|en] [--lead 1.25] [--duration S]` · `check LIPS.json` (exit 1 when a p, b or m does not close) · `apply FILE.blend OBJECT LIPS.json OUT.blend [--map MAP.json] [--start 1]` — word times to mouth shapes, ARKit names and nine 2D drawings (studio-voice.md) |
| `setup` | `setup.mjs` | `[--engine DIR] [--from-old DIR] [--skip-npm] [--skip-pip] [--skip-animate]` |
| `plan` | `make-plan.mjs` | `--words W --spec S --out P [--media M]` — spec fields: captions.md §2; resolved intent and independent opening: dual-hook.md |
| `check` | `check-plan.mjs` | `PLAN` — prints caption/headline timing, validates supplied headline geometry and, with `stage`, that every zoom keeps the face in the safe zone (layouts.md §4); exit 1 on violations |
| `transcribe` | `transcribe.py` | `IN OUT.json --lang pt [--model medium] [--prompt TEXT] [--engine faster\|mlx]` — `[{word, start, end, probability}]`; lists words under 0.5 probability |
| `silences` | `silences.py` | `IN OUT.json [--db -35] [--min 0.5] [--pad 0.08] [--words words.json]` — silences with their measured valley (`cutAt`), every clean gap ≤ −38 dB from 30 ms (`valleys`, labelled with the words around) and speech blocks; never inside a word |
| `denoise` | `denoise.py` | `IN OUT [--engine deepfilter\|rnnoise] [--strength 12] [--report]` / `--install` — AI voice noise reduction (DeepFilterNet3 in its own venv `$CLIDEO_DENOISE_VENV`, default `~/.cache/clideo/venv-denoise`; RNNoise fallback); video in → video out with the cleaned voice (denoise.md) |
| `reframe` | `reframe.py` | `IN OUT.mp4 [--aspect 9:16\|4:5\|1:1] [--platform reels\|tiktok\|shorts\|all\|none] [--captions 920:1000\|none] [--zoom auto\|Z] [--max-zoom 2.0] [--no-fill] [--face-y 0.38] [--subject auto\|largest\|center\|left\|right\|speaking] [--smooth 0.35] [--deadzone PX] [--hold 1.0] [--bridge 4.0] [--no-cuts] [--size native\|1080x1920] [--path p.json] [--path-only] [--from-path p.json]` — crop that follows the face, shot by shot, and keeps the whole face in the safe zone; horizontal or vertical takes (reframe.md) |
| `faces` | `faces.py` | `VIDEO [--platform reels\|tiktok\|shorts\|all\|none] [--every 0.25] [--captions 920:1000\|none] [--plan PLAN.json] [--ignore 12.5-15,40-42] [--min-face 0.08] [--min-span 0.5] [--json OUT.json] [--sheet OUT.jpg]` — every span where the main face is cut by the frame, under the interface or behind the captions, with a suggested fix; exit 1 when there is one (qa.md) |
| `deadtime` | `deadtime.py` | `VIDEO OUT.json [--words W.json \| --lang pt [--model medium]] [--render OUT.mp4\|.mov] [--min 1.2] [--pad 0.25] [--max-quiet 30] [--shorts 5] [--crf 18] [--preset medium]` — long recording → cut list with reasons, words on the new timeline, chapters, short candidates and a finished rough cut (cutting.md §8) |
| `reverse` | `reference.py` + `reference/` | `start VIDEO PROJECT` · `events VIDEO --out JSON [--roi x,y,w,h]` · `frames VIDEO OUTDIR --range A,B [--roi]` · `ink VIDEO --out JSON [--frame 0] [--roi]` · `extract VIDEO OUT.mp4 --range A,B [--roi]` · `check PROJECT` · `render PROJECT OUT.mp4` · `compare REFERENCE CANDIDATE OUTDIR [--roi] [--side 320]` — native local reconstruction; see reverse.md |
| `analyze` | `analyze.py` | `VIDEO OUTDIR [--lang en] [--no-transcript] [--no-ocr] [--model medium] [--cut-score 0.2] [--sample-fps 2] [--vision 256m\|500m]` — shots, pace, palette, motion, on-screen text, loudness/BPM, transcript and optional local visual descriptions → report.md + analysis.json + sheets (analyze.md) |
| `dub` | `dub.py` | `prepare VOICE segments.json --lang pt --to en` · `voice segments.json OUTDIR --engine say\|elevenlabs\|command [--voice] [--lang]` · `words dub.wav words_dub.json --lang en --segments segments.json` · `mix ORIGINAL dub.wav OUT.wav [--separate \| --plan audio-plan.json --root DIR]` (dub.md) |
| `version` / `update` | `update.mjs` | `version [--check]` · `update [vX.Y.Z]` — releases (releases.md) |
| `doctor` | `doctor.mjs` | `[--for plan\|render\|transcribe\|mix] [--media] [--transcriber faster\|mlx] [--json]` — read-only dependency preflight; default `plan`; `--media` additionally checks ffprobe. Exit 0 passes, 1 means missing/broken dependencies, 2 invalid arguments. Never installs, renders, checks releases, opens browsers or downloads models. Does not prove project, model, GPU or font readiness. |
| `render` | `render.mjs` | `COMPOSITION PLAN OUT [--frame N \| --frames A-B] [--scale K] [--muted] [--crf N] [--workers N] [--entry FILE]` — `CaptionTrackVideo`, `Screen3D`, `Typewriter` (b-roll clips sized by their props) or a project id. OUT decides the format: `.mp4`, `.webm` / `.mov` (alpha: VP9 / ProRes 4444), `.png` (one frame) or a folder (PNG sequence). Frames are 0-based and inclusive. Prints one JSON line. Local only |
| `hyperframes` | `hyperframes.mjs` | `init\|add\|catalog\|lint\|check\|snapshot\|render\|…` — native HTML motion projects with the pinned CLI, telemetry off, local commands only (studio-motion.md) |
| `film` | `scripts/film.mjs` | `list`; `new DIR --spec SPEC`; `setup DIR`; `check DIR [--manifest-only]`; `render DIR OUT [--scale N] [--alpha]`; `still DIR OUT --frame N [--guides]`; `inspect DIR VIDEO [--scale N] [--alpha]`; `events\|cues DIR [--at S] [--trim-frames N] [--out JSON]`. Isolated source-backed motion; see `film.md` and `direction-motion.md` |
| `key` | `key-clip.py` | `IN OUT.webm [--mode green\|white\|black (green)] [--start S (0)] [--end S] [--strength K (1.0)] [--no-despill] [--black-until S (0)] [--black-strength K (2.0)] [--preview PNG]` |
| `capture` | `capture-page.sh` | `URL OUT.png [css_height (3600)] [css_width (1100)] [light]` — 2× density, dark unless `light`; Chrome from `$CHROME_BIN`, else Google Chrome / chromium on PATH |
| `sfx` | `sfx.py` | `whoosh\|impact\|pop OUT.wav [--dur S (0.45 / 0.7 / 0.12)] [--seed N (1)]` |
| `sfx gen` | `sfx_gen.py` | `"PROMPT" OUT.wav \| --cues CUES.json [--out-dir DIR] [--plan AUDIO_PLAN.json]` `[--dur S (0.5–30)] [--influence 0–1 (0.5)] [--loop] [--takes 1–4 (1)] [--no-trim] [--model eleven_text_to_sound_v2] [--library DIR] [--dry-run]` — ElevenLabs sound generation: lead trimmed, takes measured and the cleanest kept, copied to the generated-SFX library, cues appended to the audio plan (sfx.md §1, sfx-design.md) |
| `sfxlib` | `sfxlib.py` | `index DIR...` · `find QUERY [--n 8] [--max-dur S]` (`-word` excludes) · `pick CATEGORY [--seed N]` · `stats` · `[--lib PATH]` — private catalogue of the user's SFX (sfx.md) |
| `broll-sfx` | `broll-sfx.mjs` | `screen3d\|typewriter PROPS.json [--at S] [--out CUES.json \| --plan AUDIO_PLAN.json]` — sound cues from a b-roll effect's props (broll-effects.md) |
| `motion` | `motion.mjs` | `list [--intent INTENT]` · `render SPEC OUT [--check \| --frame N --still PATH]` · `import grunge-shutter\|ui-click\|keyboard SOURCE` · `resolve ID` · `cues EVENTS [--at S] [--out CUES.json]` — approved procedural scenes, exact-hash private assets and mixer cues (`approved-motion.md`) |
| `lut` | `lut.py` | `index DIR...` · `list [--kind log\|normal] [--camera C]` · `detect IN` · `apply IN OUT --look NAME [--log CAMERA] [--strength 1] [--prores]` · `compare IN OUT.png --look NAME [--log CAMERA] [--strength S] [--at 1]` (lut.md) |
| `beatgrid` | `beatgrid.py` | `SONG [--min 90] [--max 150] [--json OUT]` — BPM, first beat, bar starts, full-level start (morph-ui.md §3) |
| `blender` | `blender.mjs` | `probe` · `render SCENE.py OUT_DIR [--hdri FILE\|polyhaven:NAME[@2k]] [--preview] [--frames A-B\|N,N] [--resume]` · `encode FRAMES_DIR OUT.mov [--fps 30] [--audio F] [--premultiplied]` · `comp BACKGROUND OVERLAY OUT [--at S] [--audio F] [--keep-audio] [--crf 16] [--premultiplied]` — 3D b-roll in Blender Cycles on this machine's best GPU (OptiX/CUDA/HIP/Metal), RGBA frames → ProRes 4444 with alpha → over the take (blender-broll.md) |
| `noir-cut` | `noir-cut.mjs` | `check` · `render --out FILE [--scene title\|demo\|story\|pulse] [--word TEXT] [--width 1920] [--frames N] [--still SECONDS]` · `sound --out DIR [--scene title\|demo\|story\|pulse] [--seed N] [--duration S]` — native 16:9 at 24 fps; seed unavailable for demo, duration only for title; interpreter/font overrides and pinned packages in noir-cut.md |
| `typewriter-pack` | `typewriter-pack.py` | `SOURCE_DIR [--name typewriter] [--width 1920] [--strike-x F]` — a typewriter template's assets → `$CLIDEO_ENGINE/public/clideo/packs/<name>/pack.json`, with each strike sequence's impact frame and the strike point measured (`--strike-x` overrides it; broll-effects.md §2) |
| `retention` | `retention.py` | `VIDEO [--words W.json] [--lang pt] [--json OUT]` — content-engineering check of a finished reel (retention.md) |
| `mix` | `mix.py` | `AUDIO_PLAN OUT.wav` — fields: audio.md; `voice` optional; `sfx` entries by `path`, catalogue `sfx` id, or `find`/`category` + `seed`, aligned by `align` with `peakDb`, `rate`, `durS`, fades (sfx.md §4) |
| `finalize` | `finalize.sh` | `IN OUT.mp4 [lufs (−14)] [--copy-video]` (copy only previously checked H.264 yuv420p picture, stop on incompatible input) — a measured gain to −14 LUFS (spiky audio: + tanh soft clip and a 4×-oversampled limiter), the encoded AAC re-measured and corrected until TP ≤ −1 dBTP (≤ 5 rounds, best kept); H.264 yuv420p, AAC 256k (AudioToolbox `aac_at` when available), faststart |
| `sheet` | `contact-sheet.sh` | `VIDEO OUT.png [every_n (10)] [crop_y:crop_h]` |
| `post-caption` | `post-caption.mjs` | `CAPTION.txt [--platform instagram\|tiktok (instagram)] [--lang pt\|en (pt)] [--keyword WORD] [--search "TERM"] [--dm-verified] [--allow-trend-tag] [--json]` — per-platform caption rules (post-caption-instagram.md §7, post-caption-tiktok.md §12); exit 1 on errors |
| `animate` | `animate/tools/<tool>.mjs` | `TOOL [args]` — `build PIECE`, `still PIECE T1,T2 OUT.png [--scale 0.5]`, `tile PIECE OUT.png FRAMES...`, `export PIECE [--no-audio] [--no-captions] [--share] [--from N --to N]`, `review PIECE`, `storyboard`, `gallery`, `capture`, `beats`, `voice`, `textcheck`, `compare`, `framehash` (flags: each tool's header and `animate/ANIMATE.md`) |
| `paint` | `paint.mjs` | `new PIECE_DIR` · `render PIECE_DIR [--clip --out=… \| --sheet=T,… --out=… \| --stills=… \| --strip=A:B \| --frames --workers=N \| --encode] [--range=A:B] [--fps=24] [--audio=F] [--chrome=PATH]` · `install` — painted storybook kit (paint/ANIMATION_GUIDE.md); runtime `$CLIDEO_PAINT_RUNTIME` (default `~/.cache/clideo/paint`) |
| `create align` | `scripts/create/align.py` | `TAKE SCRIPT.txt OUT.json [--lang pt] [--prompt TEXT] [--model REPO]` — script words with Whisper times (mlx-whisper, else openai-whisper) |
| `create retime` | `scripts/create/retime.py` | `--take W --words J --out-wav W --out-words J [--lead .25] [--pads JSON] [--fit CMD] [--tail-take W --tail-words J --tail-from WORD] [--tail-gap .35] [--hold 3]` — silence only in existing pauses |
| `create extend_music` | `scripts/create/extend_music.py` | `SRC OUT --end S [--bpm N] [--content-end S] [--at S] [--beats-per-bar 4]` |
| `create tts` | `scripts/create/tts.py` | `--text FILE --out OUT [--engine elevenlabs\|say\|command] [--voice NAME\|ID] [--model eleven_v4] [--lang pt] [--list] [--stability .5 --similarity .75 --speed 1] [--format mp3_44100_128] [--cmd '…{text}…{out}']` |
| `create music` | `scripts/create/music.py` | `--prompt TEXT --duration S --out DIR [--bpm N] [--seeds 11 22] [--host local\|SSH_HOST] [--wsl] [--home ~/ace-step] [--model xl-sft\|turbo] [--steps N] [--install] [--force]` — ACE-Step 1.5; aborts on a busy GPU |
| `create eleven_web` | `scripts/create/eleven_web.py` | `--voice "Name - Description" --text FILE --out DIR [--v4] [--wait 40]` — macOS Safari, user's session; API key only for `/v1/history` |
| `create frames` | `scripts/create/frames.py` | `URL OUTDIR --dur S [--w 1080 --h 1920] [--fps 240] [--scale 1] [--workers 3] [--fn seek] [--step 1]` — resumable; loop until `complete` |
| `create finish` | `scripts/create/finish.sh` | `FRAMES FPS_IN MIX.wav OUT.mp4 [GRADE]` — tmix → 60 fps → grade → master + `_upload.mp4` |
| `create qc` | `scripts/create/qc.sh` | `VIDEO... [--lang pt]` — fps/size/duration, LUFS/peak, black stretches, last 9 s transcribed |
| `install` / `uninstall` | — | `[--agents-dir D] [--claude-dir D] [--codex-dir D]` |

## Transcription and the speech map
- `clideo transcribe take.wav words_raw.json --lang pt --model medium` (large-v3 for final timing; `--engine mlx` on Apple silicon when mlx-whisper is installed). Save the cut's transcript as `words_cut.json`.
- `clideo silences take.wav silences.json --words words_raw.json` → silences ≥ 0.5 s under −35 dB with the quietest 10 ms (`cutAt`), and `valleys`: every clean gap (≤ −38 dB, ≥ 30 ms) — most cuts land in these short gaps between phrases. Whisper word edges can be ~0.3 s off: the envelope decides where a cut lands, the words only label it.
- Gotchas: stream-copy trims and concat snap to keyframes (never for final cuts — re-encode); burn captions only through this engine (fixed place, safe zones).

## Entry `src/clideo/`
```
index.ts              registerRoot (separate entry)
Root.tsx              CaptionTrackVideo + PROJECTS compositions (fps/duration from props, default 30 fps)
CaptionTrackVideo.tsx video/audio + overlay children + caption track
components/
  CaptionTrack        timeline of cards; `anchor` for the fixed caption place; SafeZoneOverlay
  CaptionCard         simple/editorial card          HookCard   glow/caps/serif/swap hooks
  SpeakerStage        full/split stage + top panels  PageBroll  page pan + spotlight highlight
  GitHubBadge         GitHub mark + owner/name       SafeSlot   overlay regions with face avoidance
  PaperCard           drawn animation taped in the split panel (animated-broll.md §6)
  BrushTitle          cinematic title card: blurred frame, dry-brush strokes, serif words on their spoken times (viral-split.md §6)
  SpotCanvas          canvas repainted every frame by a Spot Ink scene (spot-ink.md)
  ScalpelTitle        title made of weights, cut by a scalpel of light (tech lines)   ImpactTitle  manga impact title drop
  PunchCaptions       cartoon caption cards for a few attention-grabbing words (Akira / Big Shoulders)
lib/
  stage           layout geometry (full/split poses, caption top)   captionTrack  blocks -> card timeline
  segmentation    card splitting, roles, rows                        language      connector lists per language
  legacyNames     Clideo 0.2 Portuguese option names -> English      safeZones, fonts, metadata, resolveAsset
  spotink, spotink3d, spotinkEnergy, spotinkMotion   the Spot Ink kit v2 (spot-ink-api.md)   displayFonts  Akira / Big Shoulders / Bebas
projects/  per-reel compositions (agent-written, preserved): index.ts registers them
```
Render: `clideo render <CaptionTrackVideo|project-id> plan.json out.mp4` (rendered locally by HyperFrames). Media paths in props are relative to the workspace's `public/` (use `public/clideo/<reel-id>/…`) or absolute.

## Per-reel composition (layouts + b-roll)
1. Copy `examples/five-repos/five-repos.tsx` (full + split stage, keyed clips, page b-roll, badges) or `templates/ReelWithOverlays.tsx` (overlays in full frame) to `src/clideo/projects/<reel-id>.tsx`.
2. Register it in `src/clideo/projects/index.ts` (id: letters, digits and `-`):
   ```ts
   import { Reel as MyReel } from "./<reel-id>";
   export const PROJECTS: ProjectComposition[] = [{ id: "<reel-id>", component: MyReel }];
   ```
3. Render that id with the caption `plan.json`. A composition receives every plan prop but uses only what it passes on: the current starter examples forward the plan to `CaptionTrack`, including `openingHook`, `captionReservedHeight`, `safeZone`, `heroSize`, `sansFont`, `enterFrom` and `color`. Older custom compositions that destructure a subset must forward these props explicitly, or a requested headline will not render. Their stage-specific anchor remains authoritative; measure exclusions after that stage transform. Stage and panel props: layouts.md §5; `PageBroll`/`GitHubBadge`: broll.md; `SafeSlot`: motion-overlays.md §5.

## Delivery pipeline (what produced the example reel)
1. Cut (personal-media `edit_build_sequence` frames) → frame-exact FFmpeg trim from the 4K source → `cut_video.mp4` 1620×2880 (zoom headroom) + `cut_voice.wav` (pcm_s24le).
2. `clideo render <reel-id> plan.json video-muted.mp4 --muted --crf=16` (QA first with `--scale=0.4` and `"showSafeZones": true`). `SpeakerStage` always plays the speaker video muted; the voice comes from the mix.
3. `clideo mix audio-plan.json mix.wav`.
4. `ffmpeg -i video-muted.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a pcm_s24le muxed.mov` → `clideo finalize muxed.mov final.mp4`.

## Props (`CaptionTrackVideo`, `CaptionTrack`)
| Prop | Default | Notes |
|---|---|---|
| `blocks` | — | `[{mode, language, words, style?, palette?, accentColor?}]` from `clideo plan` |
| `videoSrc` / `audioSrc` | — | `CaptionTrackVideo` only; the video's own audio plays unless rendered `--muted` |
| `backgroundColor` | `#000000` | `CaptionTrackVideo` only; behind a missing or letterboxed video |
| `safeZone` | `instagram-reels` | `tiktok`, `youtube-shorts`, `all-platforms` (the intersection) or `none` (safe-zones.md) |
| `showSafeZones` | `false` | paints the dead zones (QA renders) |
| `heroSize` / `hookKeywordSize` | 170 / 230 | maxima; cards shrink to fit |
| `color` | `#FFFFFF` | caption text colour |
| `serifFont` | `playfair` | `chamberi` (author's look) or `redaction`, when installed |
| `sansFont` | Helvetica Neue stack | set explicitly on Linux |
| `enterFrom` | `bottom` | `top`, `left`, `right` (word entrance direction) |
| `shadow` | on when there is a video | soft text shadow over footage |
| `anchor` | none | `{baselineY, minTopAt?(ms)}` — the fixed caption place (layouts.md §2); compositions set it |
| `openingHook` / `captionReservedHeight` | absent | independent visual headline and protected placement (`dual-hook.md`); absent keeps legacy behavior |
| `editingIntent` / `hookStrategy` | legacy when absent | planning metadata: viral-short/long-form/ad/standard; complementary/verbatim/none (`dual-hook.md`) |
| `fps` / `durationInSeconds` | 30 / max(last word + 1 s, headline end) | `clideo plan --media` sets the duration from the take |

Option names are English; plans written by Clideo 0.2 with Portuguese values (`simples`, `laranja`, `baixo`…) still render (`lib/legacyNames.ts`).
