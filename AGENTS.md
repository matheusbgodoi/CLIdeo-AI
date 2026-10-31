# Working on this repository

This repo is the source of the `crias-video` agent skill (`skills/crias-video/`). To *use* the skill, read `skills/crias-video/SKILL.md`. These notes are for *changing* it.

## Conventions
- Everything in English (the skill, code, comments, docs). Captions rendered for the user stay in the language spoken.
- `SKILL.md` is the router: keep it short (≈ 100 lines), rules and commands only; details go to `references/*.md`, one topic per file, linked from the "Read when" table.
- Every number in a reference states its source in `references/sources.md` or is marked as a heuristic.
- Engine code (`engine/remotion/crias/`) is original and MIT: never copy code from OpenMontage (AGPL) or from skills without a license; import from OpenMontage at runtime only (the bundled Playfair font).
- Engine changes must keep `src/crias` self-contained: a separate Remotion entry, no edits to OpenMontage files, `projects/` preserved by `setup.mjs`.

## Validate a change
```bash
npm test                                                               # make-plan + timeline/segmentation (needs OpenMontage for the timeline part)
node skills/crias-video/scripts/setup.mjs --skip-make --skip-pip       # copies the engine and runs tsc
node skills/crias-video/scripts/make-plan.mjs --words <words.json> --spec skills/crias-video/examples/spec.json --out /tmp/plan.json --media <take.mp4>
node skills/crias-video/scripts/check-plan.mjs /tmp/plan.json          # must print OK
cd "${OPENMONTAGE_DIR:-$HOME/Developer/OpenMontage}/remotion-composer" && npx remotion render src/crias/index.ts CaptionTrackVideo /tmp/out.mp4 --props=/tmp/plan.json
bash skills/crias-video/scripts/contact-sheet.sh /tmp/out.mp4 /tmp/sheet.png 10
```
Look at the contact sheet (and a `showSafeZones` render) before claiming a visual change works. Record behaviour changes in `CHANGELOG.md`.
