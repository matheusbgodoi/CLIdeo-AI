# Engine — OpenMontage + the `clideo` Remotion entry + the `clideo` CLI

## Setup
```bash
npx github:matheusbgodoi/clideo install     # skill -> ~/.agents/skills/clideo + links in ~/.claude/skills and ~/.codex/skills
clideo setup                                # = node <skill>/scripts/setup.mjs ; add --skip-make --skip-pip to refresh only the engine
```
- OpenMontage location: `--openmontage <dir>` / `$OPENMONTAGE_DIR` / `~/Developer/OpenMontage` (cloned + `make setup PYTHON_VERSION=3.12` if missing).
- Engine copied to `remotion-composer/src/clideo/` (separate Remotion entry; OpenMontage files never patched; listed in `.git/info/exclude`). `src/clideo/projects/` (per-reel compositions) is preserved on reinstall.
- Pins: `av==15.1.0` (av 19 breaks faster-whisper 1.2.x), plus yt-dlp, faster-whisper, youtube-transcript-api, opencv-python-headless.
- Licensed local fonts are copied into `public/fonts-local/` when present (Chamberi Display Bold Italic, Redaction Italic).
- Needs: git, ffmpeg, Node ≥ 18 (HyperFrames 22), Python 3.12, Google Chrome or Chromium for `capture`.

## CLI (`bin/clideo.mjs`; run as `node <repo>/bin/clideo.mjs …` or via npx)
| Command | Does |
|---|---|
| `clideo plan --words W --spec S --out P [--media M]` | caption plan from word timestamps (`make-plan.mjs`) |
| `clideo check P` | timeline validation (`check-plan.mjs`), exit 1 on violations |
| `clideo render COMP P OUT [--muted --crf=16 --scale=0.4 …]` | Remotion render of `CaptionTrackVideo` or a project id |
| `clideo key IN OUT.webm [--mode green] [--start S] [--black-until S] [--preview PNG]` | background removal → transparent WebM |
| `clideo capture URL OUT.png [h] [w] [light]` | headless page capture for page b-roll |
| `clideo sfx whoosh|impact|pop OUT.wav` | synthesized SFX |
| `clideo mix AUDIO_PLAN OUT.wav` | voice leveling + ducked music + clips + SFX |
| `clideo finalize IN OUT.mp4 [lufs]` | −14 LUFS, H.264 yuv420p, faststart |
| `clideo sheet VIDEO OUT.png [every] [y:h]` | contact sheet for review |

Python tools run with the OpenMontage venv (`.venv/bin/python -I`) when present.

## OpenMontage tools (Python)
```bash
cd "$OPENMONTAGE_DIR" && PATH=$PWD/.venv/bin:$PATH .venv/bin/python -c "
from tools.tool_registry import registry; registry.discover()
r = registry._tools['transcriber'].execute({'input_path': 'voice.wav', 'model_size': 'medium', 'language': 'pt', 'output_dir': 'projects/<id>/artifacts/stt'})
print(r.success, r.error)"
```
- `transcriber` → `data['word_timestamps']` (`word`, `start`, `end`, `probability`).
- Gotchas: always prefix `PATH=$PWD/.venv/bin:$PATH`; `video_trimmer` copy/concat is keyframe-snapped (not for final cuts); `remotion_caption_burn` forces 30 fps and draws OpenMontage's boxed captions (not this style); `TalkingHead` overlay positions violate the Reels dead zones.

## Remotion entry `src/clideo/`
```
index.ts              registerRoot (separate entry)
Root.tsx              CaptionTrackVideo + PROJECTS compositions (duration/fps from props)
CaptionTrackVideo.tsx video/audio + overlay children + caption track
components/
  CaptionTrack        timeline of cards; `anchor` for the fixed caption place; SafeZoneOverlay
  CaptionCard         simples/editorial card        HookCard   glow/caps/serif/swap hooks
  SpeakerStage        full/split stage + top panels  PageBroll  page pan + spotlight highlight
  GitHubBadge         GitHub mark + owner/name        SafeSlot   overlay regions with face avoidance
lib/  segmentation, captionTrack, stage (layout geometry), safeZones, fonts, metadata, resolveAsset
projects/  per-reel compositions (agent-written, preserved): index.ts registers them
```
Render: `cd $OPENMONTAGE_DIR/remotion-composer && npx remotion render src/clideo/index.ts <CaptionTrackVideo|project-id> out.mp4 --props=plan.json`. Media paths in props are relative to `remotion-composer/public/` (use `public/clideo/<reel-id>/…`) or absolute.

## Per-reel composition (layouts + b-roll)
Copy `examples/cinco-repos/cinco-repos.tsx` (full + split stage, keyed clips, page b-roll, badges) or `templates/ReelWithOverlays.tsx` (overlays in full mode) into `src/clideo/projects/<reel-id>.tsx`, register it in `projects/index.ts`, render that id with the caption `plan.json` (its `blocks`, `serifFont`, `showSafeZones` are passed through).

## Delivery pipeline (what produced the example reel)
1. Cut (personal-media `edit_build_sequence` frames) → frame-exact FFmpeg trim from the 4K source → `cut_video.mp4` 1620×2880 (zoom headroom) + `cut_voice.wav` (pcm_s24le).
2. `clideo render <reel-id> plan.json video-mudo.mp4 --muted --crf=16` (QA first with `--scale=0.4` and `"showSafeZones": true`).
3. `clideo mix audio-plan.json mix.wav` (and a no-music plan).
4. `ffmpeg -i video-mudo.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a pcm_s24le muxed.mov` → `clideo finalize muxed.mov final.mp4`.

## Props (CaptionTrackVideo)
| Prop | Default | Notes |
|---|---|---|
| `blocks` | — | `[{mode, words, style?, palette?, accentColor?}]` from `clideo plan` |
| `videoSrc` / `audioSrc` | — | video's own audio plays unless rendered `--muted` |
| `safeZone` / `showSafeZones` | `instagram-reels` / false | QA overlay of dead zones |
| `heroSize` / `hookKeywordSize` | 170 / 230 | maxima; cards shrink to fit |
| `serifFont` | `playfair` | `chamberi` for Matheus's look |
| `sansFont` | Helvetica Neue stack | set explicitly on Linux |
| `enterFrom` | `baixo` | `cima`, `esquerda`, `direita` |
| `fps` / `durationInSeconds` | 30 / last word + 1 s | `make-plan --media` sets the duration from the take |
