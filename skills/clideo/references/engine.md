# Engine — OpenMontage + the `clideo` Remotion entry + the `clideo` CLI

## Setup
```bash
npx github:matheusbgodoi/CLIdeo-AI install     # skill -> ~/.agents/skills/clideo + links in ~/.claude/skills and ~/.codex/skills
clideo setup                                # first time: OpenMontage + venv + Remotion entry + fonts + tsc
clideo setup --skip-make --skip-pip         # later: refresh the engine only (add --skip-animate to skip the animation runtime)
```
- `clideo` = `node <skill-dir>/scripts/clideo.mjs` (the CLI ships inside the skill; `bin/clideo.mjs` in the repository only forwards to it). A global `clideo` binary: `npm i -g github:matheusbgodoi/CLIdeo-AI`.
- OpenMontage location: `$OPENMONTAGE_DIR` for every command (default `~/Developer/OpenMontage`); `setup` and `check` also take `--openmontage DIR`. `setup` clones it and runs `make setup PYTHON_VERSION=3.12` when it is missing.
- Engine copied to `remotion-composer/src/clideo/` (separate Remotion entry; OpenMontage files never patched; listed in `.git/info/exclude`). `src/clideo/projects/` (per-reel compositions) is preserved on reinstall.
- Python pins: `av==15.1.0` (av 19 breaks faster-whisper 1.2.x), plus yt-dlp, faster-whisper, youtube-transcript-api, opencv-python-headless. Python tools run with the OpenMontage venv (`.venv/bin/python -I`) when present, else `python3`.
- Licensed local fonts are copied into `public/fonts-local/` when installed on the machine (Chamberi Display Bold Italic, Redaction Italic); otherwise use the bundled Playfair.
- Animation runtime: `setup` installs `playwright-core@1.63.0` into `~/.cache/clideo/animate` (once); `clideo animate` puts a shim first on `NODE_PATH` so the vendored toolkit's `require("playwright")` drives the installed Chrome/Chromium (`CHROME_BIN` overrides). No Playwright browser download.
- Needs: git, ffmpeg/ffprobe, Node ≥ 18 (OpenMontage's optional HyperFrames runtime needs Node ≥ 22), Python 3.12, Google Chrome or Chromium for `capture`.

## Update and uninstall
- Update: pull the repository (or use npx) and run `install` again, then `clideo setup --skip-make --skip-pip`. `install` refuses to run from the installed copy itself.
- `clideo uninstall` removes `~/.agents/skills/clideo` and its links; OpenMontage and `src/clideo` stay. Install options: `--agents-dir`, `--claude-dir`, `--codex-dir`.

## CLI (every command and flag)
| Command | Script | Arguments and flags (defaults) |
|---|---|---|
| `setup` | `setup.mjs` | `[--openmontage DIR] [--skip-make] [--skip-pip] [--skip-animate]` |
| `plan` | `make-plan.mjs` | `--words W --spec S --out P [--media M]` — spec fields: captions.md §2 |
| `check` | `check-plan.mjs` | `PLAN [--openmontage DIR]` — prints the card timeline; exit 1 on violations |
| `render` | `npx remotion render` | `COMPOSITION PLAN OUT [remotion flags]` — `CaptionTrackVideo` or a project id; flags go to Remotion (`--muted`, `--crf=16`, `--scale=0.4`, `--frames=0-90`) |
| `key` | `key-clip.py` | `IN OUT.webm [--mode green\|white\|black (green)] [--start S (0)] [--end S] [--strength K (1.0)] [--no-despill] [--black-until S (0)] [--black-strength K (2.0)] [--preview PNG]` |
| `capture` | `capture-page.sh` | `URL OUT.png [css_height (3600)] [css_width (1100)] [light]` — 2× density, dark unless `light`; Chrome from `$CHROME_BIN`, else Google Chrome / chromium on PATH |
| `sfx` | `sfx.py` | `whoosh\|impact\|pop OUT.wav [--dur S (0.45 / 0.7 / 0.12)] [--seed N (1)]` |
| `mix` | `mix.py` | `AUDIO_PLAN OUT.wav` — fields: audio.md |
| `finalize` | `finalize.sh` | `IN OUT.mp4 [lufs (−14)]` — two-pass loudnorm, TP −1.5 target, H.264 yuv420p, AAC 192k, faststart |
| `sheet` | `contact-sheet.sh` | `VIDEO OUT.png [every_n (10)] [crop_y:crop_h]` |
| `post-caption` | `post-caption.mjs` | `CAPTION.txt [--lang pt\|en (pt)] [--keyword WORD] [--json]` — post-caption rules (post-caption.md §7); exit 1 on errors |
| `animate` | `animate/tools/<tool>.mjs` | `TOOL [args]` — `build PIECE`, `still PIECE T1,T2 OUT.png [--scale 0.5]`, `tile PIECE OUT.png FRAMES...`, `export PIECE [--no-audio] [--no-captions] [--share] [--from N --to N]`, `review PIECE`, `storyboard`, `gallery`, `capture`, `beats`, `voice`, `textcheck`, `compare`, `framehash` (flags: each tool's header and `animate/ANIMATE.md`) |
| `create align` | `scripts/create/align.py` | `TAKE SCRIPT.txt OUT.json [--lang pt] [--prompt TEXT] [--model REPO]` — script words with Whisper times (mlx-whisper, else openai-whisper) |
| `create retime` | `scripts/create/retime.py` | `--take W --words J --out-wav W --out-words J [--lead .25] [--pads JSON] [--fit CMD] [--tail-take W --tail-words J --tail-from WORD] [--tail-gap .35] [--hold 3]` — silence only in existing pauses |
| `create extend_music` | `scripts/create/extend_music.py` | `SRC OUT --end S [--bpm N] [--content-end S] [--at S] [--beats-per-bar 4]` |
| `create eleven_web` | `scripts/create/eleven_web.py` | `--voice "Name - Description" --text FILE --out DIR [--v4] [--wait 40]` — macOS Safari, user's session; API key only for `/v1/history` |
| `create frames` | `scripts/create/frames.py` | `URL OUTDIR --dur S [--w 1080 --h 1920] [--fps 240] [--scale 1] [--workers 3] [--fn seek] [--step 1]` — resumable; loop until `complete` |
| `create finish` | `scripts/create/finish.sh` | `FRAMES FPS_IN MIX.wav OUT.mp4 [GRADE]` — tmix → 60 fps → grade → master + `_upload.mp4` |
| `create qc` | `scripts/create/qc.sh` | `VIDEO... [--lang pt]` — fps/size/duration, LUFS/peak, black stretches, last 9 s transcribed |
| `install` / `uninstall` | — | `[--agents-dir D] [--claude-dir D] [--codex-dir D]` |

## OpenMontage tools (Python)
```bash
cd "$OPENMONTAGE_DIR" && PATH=$PWD/.venv/bin:$PATH .venv/bin/python -c "
from tools.tool_registry import registry; registry.discover()
r = registry._tools['transcriber'].execute({'input_path': 'voice.wav', 'model_size': 'medium', 'language': 'pt', 'output_dir': 'projects/<id>/artifacts/stt'})
print(r.success, r.error)"
```
- `transcriber` → `data['word_timestamps']` (`word`, `start`, `end`, `probability`): save that array as `words_raw.json` / `words_cut.json`.
- Gotchas: always prefix `PATH=$PWD/.venv/bin:$PATH`; `video_trimmer` copy/concat is keyframe-snapped (not for final cuts); `remotion_caption_burn` forces 30 fps and draws OpenMontage's boxed captions (not this style); `TalkingHead` overlay positions violate the Reels dead zones.

## Remotion entry `src/clideo/`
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
lib/
  stage           layout geometry (full/split poses, caption top)   captionTrack  blocks -> card timeline
  segmentation    card splitting, roles, rows                        language      connector lists per language
  legacyNames     Clideo 0.2 Portuguese option names -> English      safeZones, fonts, metadata, resolveAsset
projects/  per-reel compositions (agent-written, preserved): index.ts registers them
```
Render: `clideo render <CaptionTrackVideo|project-id> plan.json out.mp4` (= `npx remotion render src/clideo/index.ts …` in `remotion-composer`). Media paths in props are relative to `remotion-composer/public/` (use `public/clideo/<reel-id>/…`) or absolute.

## Per-reel composition (layouts + b-roll)
1. Copy `examples/five-repos/five-repos.tsx` (full + split stage, keyed clips, page b-roll, badges) or `templates/ReelWithOverlays.tsx` (overlays in full frame) to `src/clideo/projects/<reel-id>.tsx`.
2. Register it in `src/clideo/projects/index.ts` (id: letters, digits and `-`):
   ```ts
   import { Reel as MyReel } from "./<reel-id>";
   export const PROJECTS: ProjectComposition[] = [{ id: "<reel-id>", component: MyReel }];
   ```
3. Render that id with the caption `plan.json`. A composition receives every plan prop but uses only what it passes on: the example forwards `videoSrc`, `blocks`, `serifFont`, `showSafeZones` to `SpeakerStage`/`CaptionTrack` — forward `heroSize`, `sansFont`, `enterFrom`, `color` too when the plan sets them. Stage and panel props: layouts.md §5; `PageBroll`/`GitHubBadge`: broll.md; `SafeSlot`: motion-overlays.md §5.

## Delivery pipeline (what produced the example reel)
1. Cut (personal-media `edit_build_sequence` frames) → frame-exact FFmpeg trim from the 4K source → `cut_video.mp4` 1620×2880 (zoom headroom) + `cut_voice.wav` (pcm_s24le).
2. `clideo render <reel-id> plan.json video-muted.mp4 --muted --crf=16` (QA first with `--scale=0.4` and `"showSafeZones": true`). `SpeakerStage` always plays the speaker video muted; the voice comes from the mix.
3. `clideo mix audio-plan.json mix.wav` (and a plan without `music` for the no-music version).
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
| `fps` / `durationInSeconds` | 30 / last word + 1 s | `clideo plan --media` sets the duration from the take |

Option names are English; plans written by Clideo 0.2 with Portuguese values (`simples`, `laranja`, `baixo`…) still render (`lib/legacyNames.ts`).
