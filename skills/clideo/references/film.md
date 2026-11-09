# Film — isolated Cinetic motion inside CLIdeo

Read [direction-motion.md](direction-motion.md) first. The agent owns direction; this command validates and renders its resolved choices. It does not run another LLM or infer true claims from a prompt. Existing `create`, `animate`, `motion`, Blender, captions and mixing remain available.

## Commands

```bash
clideo film list
clideo film new source/film --spec artifacts/film-spec.json
clideo film setup source/film
clideo film check source/film
clideo film check source/film --manifest-only
clideo film still source/film review/settled.png --frame 45
clideo film still source/film review/guides.png --frame 45 --guides
clideo film render source/film renders/scene-preview.mp4 --scale 0.5
clideo film render source/film renders/scene.mp4
clideo film render source/film renders/overlay.mov --alpha
clideo film inspect source/film renders/scene.mp4
clideo film inspect source/film renders/overlay.mov --alpha
clideo film events source/film --out artifacts/picture-events.json
clideo film cues source/film --at 2 --trim-frames 30 --out artifacts/film-sfx.json
```

These paths/times are illustrative. The target of `new` must not exist; it never overwrites/merges a project. Output paths must be new; inspect them or use a new take name for another render. Input assets must be local files: `new` copies them into `public/assets/` by SHA-256 and keeps source/hash metadata. No asset browsing, generation or downloads happen during scaffold. Asset paths in a generated manifest are relative to its `public/`; public symlink/path escapes fail.

`setup` installs the project's exact lock with `npm ci`, then typechecks. It needs Node 22+ and network for the initial dependencies, not another CLIdeo engine setup. Use a configured `REMOTION_BROWSER` or `CHROMIUM_PATH` when appropriate; rendering uses a headless process, never the user's interactive browser profile. The starter may otherwise download Remotion's headless shell. Follow the host's browser/background-use restrictions. FFmpeg/ffprobe must be available for decoded inspection. No earshot or upstream music/SFX provider is required by this adapter.

`check` validates the manifest/local assets and runs the local TypeScript compiler. Missing dependencies fail explicitly. `--manifest-only` is intentionally partial (`typecheck: not-run`), never a completed render check. It does not certify custom layouts, GL mode or source facts.

`render` typechecks, renders the fixed `ClideoFilm` composition from `src/clideo-index.tsx`, decodes it and compares dimensions, fps and frame count against the manifest. A failed required stage returns nonzero. MP4 is H.264/yuv420p; MOV alpha uses ProRes 4444 and decoded alpha inspection. `--scale` accepts a finite value above zero through one; choose a scale that produces even output dimensions. `inspect` uses the same scale/alpha expectation as the rendered file. Technical reports retain `visual: not-reviewed` and `editorial: not-reviewed` until the agent records its actual review separately.

## Resolved manifest

Start with [examples/film/spec.json](../examples/film/spec.json). The agent writes actual subject-specific copy and source facts before scaffolding.

| Field | Contract |
|---|---|
| `schemaVersion` | `1` |
| `mode` | `edit`, `create`, `mixed` |
| `clock` | `voice`, `music`, `reference`; agent resolves it before timeline work |
| `width`, `height` | Positive even integer pixel dimensions |
| `fps`, `durationInFrames` | Positive integer frame rate and total frames; choose from the intended edit |
| `safeZone` | Explicit `instagram-reels`, `tiktok`, `youtube-shorts`, `all-platforms` or `none` |
| `transparent` | Optional boolean, required true for `--alpha` |
| `theme` | Optional `background`, `foreground`, `accent` CSS colors and `fontFamily`; loaded font availability remains the agent's responsibility |
| `scenes` | Nonempty ordered array, covering the full duration without gaps/overlaps |

Each scene has unique `id`, integer `from`, positive `durationInFrames`, nonempty `purpose` and `source`, and `type` (`title`, `image`, `video`, `custom`). `title` scenes require `title`; optional `body` is illustrative/explanatory copy, never a substitute for faithful transcript captions. `image`/`video` need `asset`; these display supplied media with contain framing, preserving actual product states. Video is muted and uses scene-local frames. For complex layouts, implement a custom scene in the editable source.

`textPreset` selects an upstream `TypeLine` preset, default `crisp`. The adapter supports `crisp`, `calm`, `mask`, `build`, `assemble`, `decode`, `punch`; others can be deliberately authored in custom code. `transition` selects `cut` (default), `exitEnter`, `textSwap`, `matchCut`, `velocityCut`, `blurThrough` or `zoomThrough`, applied at this scene's `from`. Their duration is derived from upstream timing at the actual composition fps. Leave sufficient scene time and inspect both neighboring scenes; a valid timeline alone does not establish a good transition. Shared-element transitions need actual from/to boxes and a custom scene.

Optional `slot` and `reservedRects` use `{x,y,width,height}` in final film pixels. Supply measured face, caption and proof exclusions for a mixed edit. The default adapter uses the canonical CLIdeo safe-zone source, a conservative content band, measured single-line title widths and protected-region checks. Adapt composition separately for each aspect ratio; do not claim an automatic wide-to-mobile redesign. A custom scene must retain and verify those rules itself.

Scene `events` contain integer scene-local `frame`, nonempty `type`, optional positive `durationInFrames` and optional `sound`. Events must stay within their scene. They are planning declarations, not an automatic visual/audio detector; authored picture actions must actually use the same frames. `events` exports global film frames and exact seconds. `cues` applies `--at` (final-composition seconds) and `--trim-frames` (source-head frames), excludes fully trimmed sounds and keeps straddling intervals for the existing mixer's head trimming.

`sound` uses the existing mixer selector (`path`, `sfx`, `find`, `category`) and optional `seed`, `align` (`onset`, `peak`, `end`), `gainDb`/`peakDb`, `rate`, `fadeInS`, `fadeOutS`. A local sound is resolved relative to the input spec, checked before scaffold and copied into the film's `audio/sources/`; project checks reject missing declared sounds. Event duration becomes `durS`; the adapter owns `atS`. Events without `sound` are silent. Cue export filters source-trimmed events before applying the composition offset and adds `clipStartS`/`clipEndS` bounds. The mixer trims actual sample heads/tails against those bounds, including intervals straddling the inserted picture. Append exported cues to the outer `audio-plan.json`'s `sfx`; do not send them as a complete audio plan. Inspect actual encoded audio alignment after source trimming/composition.

## Editable source and deeper craft

The project contains the complete Remotion starter (`src/fx/`, `src/lib/`, `src/kit/`, scene bank), copied upstream scripts and a CLIdeo-authored entry/adapter. Keep `clideo-film.json` as composition metadata and source/event plan. Modify `src/ClideoFilm.tsx` for bespoke scenes; import only the needed primitives. `FilmProvider` supplies the actual composition fps/size so upstream timeline defaults do not dictate geometry/timing. Do not run upstream scaffold/setup over this project or replace its pinned CLIdeo package/lock.

The source-backed toolkit also retains template assets and direction references under the installed `cinetic/`. Their availability is not certification of every template. Use `film list` to find the relevant family, then read its source/reference. Cinetic's broader house QA/audio/scaffold commands are study material; CLIdeo owns project acceptance and final audio. Browser 3D may fall back to 2D under `gl="auto"`; explicitly assert/record the observed mode if 3D is promised. Blender stays the route for physical simulation and realistic bespoke objects.

## Acceptance and versioning

Inspect settled frames, transitions, extreme positions and actual playback, with the existing face/caption/platform rules. Run the outer reel's `check`, audio QA and delivery workflow. A silent scene, partial manifest check or existing event JSON is not a finished narrated video. Required failures remain failures; no upstream style score or missing dependency can turn them into a pass.

Source versions/hashes: [cinetic/UPSTREAM.json](../cinetic/UPSTREAM.json). CLIdeo adapter timing/layout defaults are production heuristics; canonical platform geometry keeps its source in [safe-zones.md](safe-zones.md). The isolated runtime's `package.json` and `package-lock.json` pin its dependencies without migrating the shared engine.
