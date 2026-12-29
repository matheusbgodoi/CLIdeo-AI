# Working on this repository

This repo is the source of the `clideo` agent skill (`skills/clideo/`). To *use* the skill, read `skills/clideo/SKILL.md`. These notes are for *changing* it.

## Route production work

Run only `clideo studio MODE` or open the corresponding studio-MODE.md. Choose brief, edit, asset, film-2d, film-3d, create, score, sound, color or vfx by deliverable. For a named technique jump directly to pastel (NPR), painterly, painterly-normal or painterly-voronoi (paint on 3D), character (skin, eyes, hair, turntable), character-from-art (picture to 3D, hair in motion), organic (motion without a rig), vfx-2d (stylized passes), curves (poses), anime (GP / Line Art), motion (HTML type, UI and alpha overlays), three (layered parallax) or hardware (placement). Use EEVEE for GP and Shader to RGB, Cycles for physically lit cinema. Keep the clean-room studies separate from production.

## Conventions
- `references/short-request.md` is the entry for one-line requests. When a user has to ask for something a good first delivery would have had, add it there in general terms (and the exact lesson to its topic file).
- Everything in English (the skill, code, comments, docs, option names and identifiers). Captions rendered for the user stay in the language spoken; quote speech in another language only as data, with an English gloss.
- Language-dependent behaviour lives in `engine/remotion/clideo/lib/language.ts` (connector lists per language); add a language there with a case in `tests/plan.test.mjs`. Renamed option values keep working through `lib/legacyNames.ts`.
- The CLI is `skills/clideo/scripts/clideo.mjs` (inside the skill, so installed copies run on their own); `bin/clideo.mjs` only forwards to it. A new command or flag goes there and into the `references/engine.md` CLI table.
- `SKILL.md` is the router: keep it short (≈ 100 lines), output routes and shared rules only. A studio mode prints its own studio-MODE.md with no service calls. Keep the guides usable as files, even without Node. For code changes run the full suite and run real renders with `node --test tests/render.integration.mjs`, and exercise optional Blender paths with `node --test tests/blender-studio.integration.mjs`. For style changes run `node --test tests/stylized.integration.mjs` after Three setup, and `node --test tests/cinema.integration.mjs` for the painterly, character and organic modules. Rebuild the README gallery in `docs/assets/` with `node scripts/build_readme_showcase.mjs [NAME,...]` after a visible change to a study, and the tiles and explained figures in `docs/images/` with `node scripts/build_readme_figures.mjs [NAME ...]`. Start Blender from tools with `cleanProfile()` and never call `read_factory_settings`: it deletes the packages of the user's extensions. Details go to `references/*.md`, one topic per file, linked from the "Read when" table.
- Docs are written for agents first: one topic per reference file, a fact's evidence level stated (official / historical / ads guidance / practice), commands and flags exactly as the CLI accepts them. Platform-specific rules get their own file (e.g. `post-caption-instagram.md`, `post-caption-tiktok.md`) behind a shared router file.
- Every number in a reference states its source in `references/sources.md` or is marked as a heuristic.
- CLIdeo-owned code is original (MIT). Foreign source stays only in documented vendored exceptions (`animate/`, `paint/`, `cinetic/`), whose licenses must stay with them. Dependencies are pinned in the respective runtime manifests/locks and `scripts/setup.mjs`.
- `skills/clideo/cinetic/` is pinned Cinetic source, explicitly requested by Matheus on 2026-11-09. Preserve `LICENSE.txt` and the hashes in `UPSTREAM.json`; its skill entry is renamed `UPSTREAM-SKILL.md` to avoid competing automatic routing. Keep adapters in `film/` and `scripts/film.mjs`; generated films use isolated locked dependencies, never the shared engine. Upstream house policies do not override CLIdeo direction, profiles, real UI, narration or acceptance.
- `skills/clideo/animate/` is vendored from cth9191/animate (MIT): keep its `LICENSE`, change nothing there except what `animate/UPSTREAM.md` lists, and update it by copying upstream again. CLIdeo AI code that drives it lives outside (`scripts/animate-runtime/`, `PaperCard`, `references/animated-broll.md`).
- `skills/clideo/paint/` is vendored from JohnHeibel/ClaudeAnimationBase (MIT): keep its `LICENSE`, change nothing there except what `paint/UPSTREAM.md` lists. CLIdeo code that drives it is `scripts/paint.mjs`.
- The render workspace comes from `engine/remotion/` (package.json, tsconfig.json, `clideo/` → `src/clideo/`, `compat/` → `src/compat/`). HyperFrames (Apache-2.0) renders it. `"remotion"` in a composition is CLIdeo's own frame API in `compat/remotion.tsx`: write it from documented behaviour, never from Remotion source, and compare known frames after a change. Only the vendored Cinetic films still install Remotion, in their own project. Keep `projects/` and the workspace's `public/` preserved by `setup.mjs`; machine paths come from `scripts/paths.mjs` (`$CLIDEO_ENGINE`, `$CLIDEO_VENV`).
- Parallel work: use an isolated checkout and `CLIDEO_ENGINE` for setup/type-check/render experiments. `setup.mjs` replaces shared engine source, so never run an older feature tree's setup over another agent's active engine. Integrate the current `dev` changes first, compare installed/shared files against your known base, and deploy only owned, verified changes. Keep unrelated compositions, media, fonts and in-progress work intact.
- Editorial intent and visual style are separate. New viral-short work uses `references/edit-intent.md` and `references/dual-hook.md`; preserve independent `openingHook` props when updating composition wrappers. Never put headline copy into timestamped transcript words. Existing specs without the new fields retain their legacy behavior.
- Character corrections belong in the repository's reusable cast/actions, with a regression and a visual pose study, then in the active film and installed copies. Follow `skills/clideo/references/golden-hour-anime.md` → "Reusable actions and correction persistence" whenever a review identifies an arm, hand, grip or contact defect.

## Validate a change
```bash
npm test                                                               # all suites, incl. docs.test.mjs (every CLI command documented, every reference reachable from SKILL.md, no dead links); engine-bundled tests use the workspace's esbuild
node skills/clideo/scripts/setup.mjs --skip-pip                   # refreshes the engine workspace and runs tsc
node skills/clideo/scripts/make-plan.mjs --words <words.json> --spec skills/clideo/examples/spec.json --out /tmp/plan.json --media <take.mp4>
node skills/clideo/scripts/check-plan.mjs /tmp/plan.json          # must print OK
node skills/clideo/scripts/clideo.mjs render CaptionTrackVideo /tmp/plan.json /tmp/out.mp4
bash skills/clideo/scripts/contact-sheet.sh /tmp/out.mp4 /tmp/sheet.png 10
```
Look at the contact sheet (and a `showSafeZones` render) before claiming a visual change works. Record behaviour changes in `CHANGELOG.md`.

## Releases
Version in `package.json` and `skills/clideo/VERSION` (kept equal by `tests/update.test.mjs`); publish tagged GitHub releases with the CHANGELOG section as notes — the procedure is in `skills/clideo/references/releases.md`.
