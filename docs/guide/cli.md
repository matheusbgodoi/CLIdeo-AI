[← CLIdeo AI](../../README.md) · [All guides](README.md)

# CLI, agent references and repository layout


The CLI ships inside the skill: `node <skill-dir>/scripts/clideo.mjs <command>` (agents use this form), or `clideo <command>` after `npm i -g github:matheusbgodoi/CLIdeo-AI`.

```bash
clideo studio brief|edit|asset|film-2d|film-3d|create|score|sound|vfx|color  # print one guide
clideo studio pastel|painterly|painterly-normal|painterly-voronoi|character|character-from-art|organic
clideo studio vfx-2d|curves|anime|motion|three|hardware
clideo style pastel OUT [FRAMES]
clideo style curves OUT [FRAMES]
clideo style painterly OUT [FRAMES] [paint|smooth] [DIFFUSE.png NORMAL.png]
clideo style brush-normal OUT [FRAMES] [paint|smooth|tangent|ceramic|smooth-ceramic]
clideo style voronoi OUT [FRAMES] [paint|plain]
clideo style character OUT [FRAMES] [final|clay]
clideo style angles FILE.blend SUBJECT OUT [--close A,B] [--size N]        # ten sides and close-ups on one sheet
clideo style hair-motion FILE.blend HAIR OUT FRAMES [--head OBJECT] [--collide A,B] [--guides N] [--wind X,Y,Z] [--metre UNITS]
clideo style hair-check FILE.blend HAIR[,HAIR] OUT --head MESH [--attach A,B] [--scalp GROUP] [--frames 1,12] [--cut layered]
clideo style pairs ART.png RENDER.png OUT [GRID]            # the same tiles side by side, enlarged
clideo style views REFS RENDERS OUT [LIMIT]                 # outlines compared from every side
clideo style scan VIDEO|FOLDER OUT [preview|reduced|medium|full]   # macOS: a turn becomes a rough model and its cameras
clideo style organic OUT [FRAMES] [alive|still]
clideo style brushes OUT [512|1024|2048|4096]           # seamless diffuse and normal strokes
clideo style paint-normals FILE.blend OBJECT OUT [--size 2048] [--stroke 0.055] [--density 1] [--seed N] [--normal-only] [--for-animation]
clideo style hygiene FILE.blend NAME [COPY.blend]       # report, or fix a copy
clideo style vfx EFFECT OUT [FRAMES] [ABC]
clideo style bake OUT
clideo style layers OUT
clideo style anime JSON OUT [FRAMES] [hero|focus|plates]
clideo style setup-three
clideo style three JSON OUT
clideo studio plan timeline.json
clideo studio queue timeline.json fleet.json
clideo studio sheet video.mp4 0,23,47 review.jpg
clideo studio audit shot.blend checks.json
clideo studio stem timeline.json track.json effects.wav
clideo studio sample timeline.json score.json part.wav
clideo score bank list|show NAME|fetch NAMES|index FOLDER NAME ARTICULATION KIND     # recorded instruments, CC0
clideo score check score.json                        # read a score, print its clock
clideo score render score.json OUT_DIR               # play, mix and master it: stems, mix, master, report
clideo score master IN.wav OUT.wav [--lufs -14] [--peak -1] [--limit 3]
clideo score measure FILE                            # loudness, peaks, mono, phone speaker, clicks, holes
clideo lips words.json lips.json [--audio dry.wav] [--fps 24] [--lang pt|en]          # word times to mouth shapes
clideo lips check lips.json
clideo lips apply face.blend OBJECT lips.json out.blend [--map map.json] [--start 1]
clideo setup [--skip-pip] [--engine DIR]
clideo doctor --for plan|render|transcribe|mix [--media] [--transcriber faster|mlx] [--json]  # read-only dependency checks, no setup/render/browser/model download
clideo transcribe IN words.json --lang pt [--model medium]  # word timestamps
clideo silences IN silences.json [--words words.json]      # silences, valleys, speech blocks
clideo deadtime IN OUT.json [--words words.json | --lang pt] [--render ROUGH.mov]   # long recording: dead time out, chapters, short candidates
clideo plan --words W --spec S --out P [--media M]   # caption plan from word timestamps
clideo check P                                      # validate the caption timeline
clideo render COMPOSITION P OUT [--frame N | --frames A-B] [--scale K] [--muted]    # .mp4, .webm/.mov with alpha, .png or a PNG folder
clideo hyperframes init|add|catalog|lint|check|snapshot|render ...                  # native HTML motion projects, local only
clideo key IN OUT.webm [--mode green|white|black] [--start S] [--black-until S] [--preview PNG]
clideo capture URL OUT.png [css_height] [css_width] [light]
clideo sfx whoosh|impact|pop OUT.wav [--dur S]
clideo sfxlib index DIR... | find QUERY | pick CATEGORY | stats   # private catalogue of your SFX library
clideo broll-sfx screen3d|typewriter PROPS.json [--at S] [--plan AUDIO_PLAN]   # sound cues for a b-roll effect
clideo motion list [--intent INTENT] | render SPEC OUT [--check | --frame N --still PATH] | import ID SOURCE | resolve ID | cues EVENTS [--at S] [--out CUES.json]   # approved scenes, private media, sound events
clideo film list | new DIR --spec SPEC | setup DIR | check DIR [--manifest-only] | render DIR OUT [--scale N] [--alpha] | still DIR OUT --frame N [--guides] | inspect DIR VIDEO [--scale N] [--alpha] | events|cues DIR [--at S] [--trim-frames N] [--out JSON]   # source-backed isolated motion
clideo lut index DIR | list | detect IN | apply IN OUT --look NAME [--log CAMERA] | compare IN OUT.png --look NAME
clideo blender probe | render SCENE.py FRAMES/ [--preview] [--frames A-B] | encode FRAMES/ OUT.mov | comp TAKE OVERLAY OUT [--at S]   # 3D b-roll in Blender
clideo retention VIDEO [--words W.json] [--lang pt]  # content-engineering check of a finished reel
clideo mix AUDIO_PLAN OUT.wav                       # voice leveling + constant music bed + clips + SFX
clideo finalize IN OUT.mp4 [lufs] [--copy-video]                   # -14 LUFS, H.264 yuv420p, faststart
clideo sheet VIDEO OUT.png [every_n] [crop_y:crop_h]
clideo post-caption CAPTION.txt [--platform instagram|tiktok] [--lang pt|en] [--keyword WORD] [--search "TERM"]   # per-platform caption rules
clideo animate TOOL [args]                          # drawn b-roll: build, still, export, review...
clideo paint new|render PIECE [render flags]         # painted storybook characters
clideo noir-cut check|render|sound [flags]          # approved native 16:9 paper-cut animation; no browser
clideo beatgrid SONG [--min 90] [--max 150] [--json OUT]   # BPM, first beat, bar starts (Morph UI, beat edits)
clideo typewriter-pack SOURCE_DIR [--name typewriter]      # a typewriter template's assets → a local pack
clideo denoise IN OUT [--strength 12]              # AI noise reduction
clideo reframe IN OUT.mp4 [--platform reels|tiktok|shorts|all] [--zoom auto]   # vertical crop that follows the face and keeps it in the safe zone
clideo faces VIDEO [--platform reels|tiktok|shorts|all] [--plan P] [--sheet OUT.jpg]   # is the face safe? exit 1 when not, with a fix
clideo analyze VIDEO OUTDIR                         # measured breakdown of a reference
clideo dub prepare|voice|words|mix ...              # localization
clideo version --check · clideo update              # releases
clideo create TOOL [args]                           # create mode: tts, eleven_web, music, align, retime, extend_music, frames, finish, qc
```

Every flag and default: [`references/engine.md`](../../skills/clideo/references/engine.md).

Autonomous direction and capability mixing: [`direction-motion.md`](../../skills/clideo/references/direction-motion.md). The agent chooses motion by narrative function and retains the current brief/profile/style. [`film.md`](../../skills/clideo/references/film.md) documents the isolated locked Cinetic runtime, editable scene contract, silent outputs, event cues and explicit technical/visual acceptance. Existing editing, ElevenLabs, Blender and audio workflows remain available; no competing global skill is installed.

Run `clideo doctor --for <workflow> --json` before a costly stage or when diagnosing an installation. The default workflow is `plan`, which needs no engine or Python. Add `--media` when planning with media duration. Transcription defaults to the `faster` backend; select `--transcriber mlx` for that engine. Exit status is 0 for dependency checks passed, 1 for missing/broken dependencies, 2 for invalid arguments. This does not validate project inputs, model weights, GPU support, fonts or browser authorization. Resolve only the reported dependencies; do not repeat setup over an active shared workspace.

## Documentation map

| Topic | File |
|---|---|
| Entry point for agents (hard rules, defaults, workflow, commands) | [`SKILL.md`](../../skills/clideo/SKILL.md) |
| Default preset | [`viral-split.md`](../../skills/clideo/references/viral-split.md) |
| Stage-by-stage workflow and delivery | [`workflow.md`](../../skills/clideo/references/workflow.md) |
| Spoken language, pt-BR, adding a language | [`language.md`](../../skills/clideo/references/language.md) |
| Cutting rules and pacing | [`cutting.md`](../../skills/clideo/references/cutting.md) |
| Full/split stage, face measurement, fixed caption place | [`layouts.md`](../../skills/clideo/references/layouts.md) |
| Caption track and spec fields | [`captions.md`](../../skills/clideo/references/captions.md) |
| Post caption: which platform gets which caption, shared method, delivery | [`post-caption.md`](../../skills/clideo/references/post-caption.md) |
| Instagram Reels caption | [`post-caption-instagram.md`](../../skills/clideo/references/post-caption-instagram.md) |
| TikTok caption, its acceptance cases and pt-BR examples | [`post-caption-tiktok.md`](../../skills/clideo/references/post-caption-tiktok.md), [`post-caption-tiktok-evals.md`](../../skills/clideo/references/post-caption-tiktok-evals.md) |
| B-roll, keying, page captures, badges | [`broll.md`](../../skills/clideo/references/broll.md) |
| Drawn/animated b-roll | [`animated-broll.md`](../../skills/clideo/references/animated-broll.md) |
| 3D screen camera, typewriter, their SFX cues | [`broll-effects.md`](../../skills/clideo/references/broll-effects.md) |
| Morph UI · Mono / · Flood (one shape through app states) | [`morph-ui.md`](../../skills/clideo/references/morph-ui.md) |
| Noir Cut (dark paper, electric fragments and organic type) | [`noir-cut.md`](../../skills/clideo/references/noir-cut.md) |
| SFX library: catalogue, categories, alignment, levels | [`sfx.md`](../../skills/clideo/references/sfx.md) |
| LUTs: log vs normal, looks | [`lut.md`](../../skills/clideo/references/lut.md) |
| Content engineering: retention rules and the check | [`retention.md`](../../skills/clideo/references/retention.md) |
| Safe zones | [`safe-zones.md`](../../skills/clideo/references/safe-zones.md) |
| Motion overlays | [`motion-overlays.md`](../../skills/clideo/references/motion-overlays.md) |
| Approved motion: choose what/why/when, original scenes, private assets, approval scope | [Human guide](approved-motion.md) · [Agent reference](../../skills/clideo/references/approved-motion.md) |
| Audio plan, voice, music, SFX, loudness | [`audio.md`](../../skills/clideo/references/audio.md) |
| QA and hand-off | [`qa.md`](../../skills/clideo/references/qa.md) |
| Setup, CLI, components, props | [`engine.md`](../../skills/clideo/references/engine.md) |
| Create mode (ads/product films from a brief) | [`create.md`](../../skills/clideo/references/create.md), [`create-direction.md`](../../skills/clideo/references/create-direction.md), [`create-voice.md`](../../skills/clideo/references/create-voice.md), [`create-music.md`](../../skills/clideo/references/create-music.md) |
| User/brand profile | [`profiles.md`](../../skills/clideo/references/profiles.md) |
| Noise reduction · reframing · reference analysis · dubbing | [`denoise.md`](../../skills/clideo/references/denoise.md), [`reframe.md`](../../skills/clideo/references/reframe.md), [`analyze.md`](../../skills/clideo/references/analyze.md), [`dub.md`](../../skills/clideo/references/dub.md) |
| Releases and updates | [`releases.md`](../../skills/clideo/references/releases.md) |
| Provenance of every rule | [`sources.md`](../../skills/clideo/references/sources.md) |

## Repository layout

```
skills/clideo/
  SKILL.md                   entry point: hard rules, defaults, workflow, commands, reference map
  agents/openai.yaml         Codex display metadata
  references/                one topic per file: viral-split, workflow, cutting, layouts, captions, broll,
                             broll-effects, animated-broll, audio, sfx, lut, retention, create*, engine, sources…
  engine/remotion/clideo/    composition entry: caption track, hook cards, stage (full/split), page b-roll,
                             Screen3D, Typewriter, GitHub badge, paper card, safe slots, eases, language lists
  animate/                   vendored cth9191/animate (MIT): canvas animation kit, 7 styles, tools
  scripts/                   clideo.mjs (CLI), setup, make-plan, check-plan, transcribe, silences, key-clip,
                             capture-page, sfx, sfxlib, broll-sfx, mix, finalize, lut, retention, analyze,
                             denoise, reframe, faces, deadtime, dub, create/, contact-sheet, animate-runtime
  templates/                 ReelWithOverlays.tsx
  examples/                  spec.json, five-repos/ and calendario-2030/ (composition + spec + audio plan),
                             animated-broll/ (superpoderes, calendario, codigo, resultados, trofeu: drawn panels)
bin/clideo.mjs               npm/npx entry, forwards to the skill's CLI
docs/                        guide/ (one page per topic), use cases, images, short videos with sound
tests/                       node --test (plan, timeline, stage, create, broll, sfxlib, lut, retention, …)
```

## Reference reconstruction

```bash
clideo reverse start reference.mp4 project/
clideo reverse events reference.mp4 --out events.json
clideo reverse frames reference.mp4 frames/ --range 79,88 --roi 100,200,800,180
clideo reverse ink reference.mp4 --frame 83 --out ink.json
clideo reverse extract reference.mp4 project/assets/crop.mp4 --range 40,90 --roi 100,200,400,300
clideo reverse check project/
clideo reverse render project/ rebuilt-v1.mp4
clideo reverse compare reference.mp4 rebuilt-v1.mp4 comparison-v1/
```

The agent authors/reviews editable layers in project.json before check/render. Start alone is an unfinished inventory. Local native-rate measurement, cropped asset provenance, Pillow/FFmpeg rendering and every-frame visual/audio comparison: [workflow](../../skills/clideo/references/reverse.md). No HyperFrames runtime/account required.
