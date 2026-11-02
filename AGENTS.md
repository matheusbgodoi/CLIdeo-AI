# Working on this repository

This repo is the source of the `clideo` agent skill (`skills/clideo/`). To *use* the skill, read `skills/clideo/SKILL.md`. These notes are for *changing* it.

## Conventions
- Everything in English (the skill, code, comments, docs, option names and identifiers). Captions rendered for the user stay in the language spoken; quote speech in another language only as data, with an English gloss.
- Language-dependent behaviour lives in `engine/remotion/clideo/lib/language.ts` (connector lists per language); add a language there with a case in `tests/plan.test.mjs`. Renamed option values keep working through `lib/legacyNames.ts`.
- The CLI is `skills/clideo/scripts/clideo.mjs` (inside the skill, so installed copies run on their own); `bin/clideo.mjs` only forwards to it. A new command or flag goes there and into the `references/engine.md` CLI table.
- `SKILL.md` is the router: keep it short (≈ 100 lines), rules and commands only; details go to `references/*.md`, one topic per file, linked from the "Read when" table.
- Every number in a reference states its source in `references/sources.md` or is marked as a heuristic.
- Engine code (`engine/remotion/clideo/`) is original and MIT: never copy code from OpenMontage (AGPL) or from skills without a license; import from OpenMontage at runtime only (the bundled Playfair font).
- `skills/clideo/animate/` is vendored from cth9191/animate (MIT): keep its `LICENSE`, change nothing there except what `animate/UPSTREAM.md` lists, and update it by copying upstream again. CLIdeo AI code that drives it lives outside (`scripts/animate-runtime/`, `PaperCard`, `references/animated-broll.md`).
- Engine changes must keep `src/clideo` self-contained: a separate Remotion entry, no edits to OpenMontage files, `projects/` preserved by `setup.mjs`.

## Validate a change
```bash
npm test                                                               # make-plan + timeline/segmentation (needs OpenMontage for the timeline part)
node skills/clideo/scripts/setup.mjs --skip-make --skip-pip       # copies the engine and runs tsc
node skills/clideo/scripts/make-plan.mjs --words <words.json> --spec skills/clideo/examples/spec.json --out /tmp/plan.json --media <take.mp4>
node skills/clideo/scripts/check-plan.mjs /tmp/plan.json          # must print OK
cd "${OPENMONTAGE_DIR:-$HOME/Developer/OpenMontage}/remotion-composer" && npx remotion render src/clideo/index.ts CaptionTrackVideo /tmp/out.mp4 --props=/tmp/plan.json
bash skills/clideo/scripts/contact-sheet.sh /tmp/out.mp4 /tmp/sheet.png 10
```
Look at the contact sheet (and a `showSafeZones` render) before claiming a visual change works. Record behaviour changes in `CHANGELOG.md`.
