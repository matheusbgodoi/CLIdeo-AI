# Engine — OpenMontage + the `crias` Remotion entry

## Setup
```bash
node <skill>/scripts/setup.mjs                      # first time: clones OpenMontage if missing, make setup, pip extras, engine, fonts, tsc
node <skill>/scripts/setup.mjs --skip-make --skip-pip   # refresh the engine after updating the skill
```
- OpenMontage location: `--openmontage <dir>`, else `$OPENMONTAGE_DIR`, else `~/Developer/OpenMontage`.
- The engine is copied to `remotion-composer/src/crias/` (own Remotion entry; OpenMontage files are never patched; added to `.git/info/exclude`). `src/crias/projects/` is preserved across reinstalls.
- Requirements: git, ffmpeg, Node ≥ 18 (HyperFrames needs 22), Python 3.12 (via `uv` or system), macOS or Linux.

## Running OpenMontage tools
```bash
cd "$OPENMONTAGE_DIR" && PATH=$PWD/.venv/bin:$PATH .venv/bin/python -c "
from tools.tool_registry import registry; registry.discover()
r = registry._tools['transcriber'].execute({'input_path': 'take.mp4', 'model_size': 'medium', 'language': 'pt', 'output_dir': 'projects/<id>/artifacts'})
print(r.success, r.error)"
```
- Always prefix `PATH=$PWD/.venv/bin:$PATH` (tools such as `piper_tts` check binaries with `shutil.which`).
- Tools return `ToolResult(success, data, error)` via `.execute(dict)`. Discover inputs with `registry.support_envelope()[name]['input_schema']`; the human preflight is `registry.provider_menu_summary()`.
- `transcriber` → `data['word_timestamps']` (`word`, `start`, `end`, `probability`) — feed it to `make-plan.mjs`.
- Known gotchas: `av==15.1.0` is pinned (av 19 breaks faster-whisper 1.2.x: `metadata_errors`); without OpenCV, `video_analyzer` reports `motion_type: unknown`; MediaPipe/PySceneDetect are not installed on this Mac (face tracking and scene detection run degraded fallbacks); `video_trimmer` copy/concat is keyframe-snapped; `remotion_caption_burn` forces 30 fps and uses OpenMontage's boxed captions — do not use it for this caption style.

## Render
```bash
cd "$OPENMONTAGE_DIR/remotion-composer"
npx remotion render src/crias/index.ts CaptionTrackVideo out.mp4 --props=plan.json   # captions only
npx remotion render src/crias/index.ts <reel-id> out.mp4 --props=plan.json            # with overlays (projects/)
npx remotion studio src/crias/index.ts                                               # interactive preview
```
- Then `bash <skill>/scripts/finalize.sh out.mp4 final.mp4` for delivery (Remotion outputs `yuvj420p` and un-normalized audio; measured −19.6 LUFS on a raw take).
- Duration/fps come from the props (`durationInSeconds` set by `make-plan --media`, `fps` default 30).
- Media paths in props are relative to `remotion-composer/public/` (use `public/crias/<reel-id>/…`) or absolute.

## Props (CaptionTrackVideo)
| Prop | Default | Notes |
|---|---|---|
| `blocks` | — | `[{mode, words, style?, palette?, accentColor?}]`, built by `make-plan.mjs` |
| `videoSrc` / `audioSrc` | — | the video's own audio plays; `audioSrc` for extra/standalone audio |
| `backgroundColor` | `#000000` | when there is no video |
| `safeZone` | `instagram-reels` | or `none` |
| `showSafeZones` | `false` | QA overlay of dead zones |
| `heroSize` / `hookKeywordSize` | 170 / 230 | maxima; cards shrink to fit |
| `serifFont` | `playfair` | `chamberi` for Matheus's look |
| `sansFont` | Helvetica Neue stack | set explicitly on Linux |
| `enterFrom` | `baixo` | `cima`, `esquerda`, `direita` |
| `color` | `#FFFFFF` | caption colour |
| `fps` / `durationInSeconds` | 30 / last word + 1 s | composition metadata |

## Punch-in alternation (before captions)
Scale a block by `s` (e.g. 1.12) centred on the face centre `(cx, cy)` in source pixels, keeping 1080×1920:
```bash
ffmpeg -ss <in> -to <out> -i cut.mp4 -vf "crop=iw/1.12:ih/1.12:max(0\,min(iw-iw/1.12\,<cx>-iw/1.12/2)):max(0\,min(ih-ih/1.12\,<cy>-ih/1.12/2)),scale=1080:1920,setsar=1" -c:v libx264 -crf 18 -c:a aac -b:a 192k block_n.mp4
```
Alternate 1.00 / 1.12 per block; never the same scale on both sides of a cut; concatenate with a re-encode (not `-c copy`).

## File layout of the engine
```
src/crias/
  index.ts              registerRoot (separate entry)
  Root.tsx              CaptionTrackVideo + PROJECTS compositions
  CaptionTrackVideo.tsx video/audio + overlay children + caption track
  components/           CaptionCard, HookCard, CaptionTrack (+SafeZoneOverlay), SafeSlot
  lib/                  segmentation, captionTrack (timeline), safeZones, fonts, metadata, resolveAsset
  projects/             per-reel compositions (agent-written; preserved)
```
