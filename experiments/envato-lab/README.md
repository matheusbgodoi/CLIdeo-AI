# Envato absorption review lab

This directory preserves the initial Envato investigation and its review prototypes. Matheus subsequently approved eight exact clips in `review-decisions.json`; the shipped implementation and selection guide now live under `skills/clideo/library/approved-motion.json` and `skills/clideo/references/approved-motion.md`. Pending variants remain review-only.

The source archive is read only. The private delivery is `~/Desktop/Clideo - Laboratorio Envato/ABRA AQUI.html`. It contains playable studies, native After Effects reference renders, source-media/audio auditions, a searchable MOGRT/GIF contact book, a font atlas and a separate Motion Bro preview player. Source commercial assets and their derivatives remain outside this MIT repository.

## Investigation coverage

- Every one of the 1,645 loose regular files was SHA-256 hashed; 1,616 byte-unique identities. 29 extra copies in 13 duplicate groups. 11.80 GB in total; Apple resource metadata excluded.
- All 393 loose audio/video containers were ffprobed; 234 audio, 116 video assets and 43 tutorials. No probe errors. Probe coverage is not a claim of watching every clip.
- 360 loose MOGRT packages expose 9,823 controls; 58 loose AEP projects and 44 ZIP files were inventoried. ZIP tables contain 1,844 member records.
- A Motion Bro `.mbr` is another ZIP carrier: 895 members including 301 MP4 previews, 301 AEP projects and 13 WAVs. Its scripts were not executed. Nested counts are distinct from loose-file totals.
- Of 227 unique loose source audio hashes, 117 match the active SFX library and 110 do not. Transcoded duplicates can remain among those 110.
- The font study found 369 unique TTF/OTF byte identities across 55 family names and 1,767 occurrences, counting packaged occurrences. Every font specimen was rendered without installing fonts. These are font files/styles, not 369 families.

See `inventory/README.md` for method and limits; private JSON catalogs preserve exact identities, paths, archive members, metadata and read errors. See `template-analysis/` for observed template controls, source appearance and selected native AE renders. See `integration/README.md` for current Clideo overlap, candidate recipes and exact future engine seams.

## Review questions

1. Which original motion studies should become reusable Clideo components or presets?
2. Which existing source overlays/sounds should be referenced privately rather than recreated?
3. Which source-template behaviors deserve a closer reproduction after review?

A proposed study does not establish fidelity to the source template. Several studies deliberately simplify a family to isolate its useful behavior. The actual native AE renders and packaged previews are separately identified. A favorable visual judgment does not establish safe placement over a real face/transcript; the integration stage must apply the existing safe zones and audio/timing model.

## Reproduce the original studies

With existing Python 3 + Pillow and FFmpeg on PATH:

```sh
python3 experiments/envato-lab/prototypes/render.py --out /absolute/review/demos
python3 experiments/envato-lab/prototypes/gallery.py /absolute/review
python3 experiments/envato-lab/prototypes/verify_outputs.py /absolute/review
```

The 17 studies are deterministic frame functions, 1080×1920 at 24 fps for six seconds. Their sample texts and motion timings are original creative hypotheses, not recovered AE keyframes. They are isolated prototype code. The source auditions and native AE renders use their own recorded dimensions/frame rates. Render and source extraction commands are documented beside each tool.

Run verification only once all renderers have finished and filenames are frozen. The verifier fully decodes each delivered study/audition/native render, records the exact SHA, dimensions, duration and streams, and extracts five frames across time. Visually inspect those sheets as well; decode success alone does not prove a good composition.

## Approval and future integration

The main HTML gallery exports `clideo-envato-escolhas.json`; the Motion Bro player exports its own choices. They express review preferences tied to preview hashes, not an automatic install instruction. An agent must read Matheus's explicit approval and map exact gallery IDs to semantic recipe IDs before changing the registry. There is no automatic approval importer; the shipped `motion import` command only caches source bytes for an already approved private ID.

`integration/catalog.json` names 25 candidate recipes. Seventeen are bound to original studies; the remainder are explicit backlog or already-covered capabilities. The selection prototype excludes pending/rejected entries by default, invalidates changed approved content, verifies actual preview bytes and excludes local-only media from repository selection. Only `search-answer` was approved from this original-study catalog. The other seven approved clips have separate exact identities in the shipped motion catalog; they do not approve similarly named prototypes.

After approval, implement only selected adapters in the existing Clideo engine, connect event cues to its current SFX mixer, retain face/safe-zone/caption constraints, and add on-demand agent documentation. This is retrieval of approved recipes and reusable code, not model training and not a guarantee of viral reach.

## Validation

The existing repository suite passed 91/91 tests. The isolated catalog suite passed 9/9 tests including changed actual preview bytes and stale approval revisions. Python syntax and the source-preservation/output boundaries are reviewed independently. Private delivery QA records the exact rendered files verified; do not infer that all source projects or packaged previews were natively rendered from the loose-file inventory alone.

No setup refresh was run against the shared engine because another active Clideo task uses it. The original review stage made no remote push or production integration. The subsequent approved integration is documented in the shipped motion guide; these historical laboratory tools remain outside the installed skill.

The subsequent integration passed 120 repository tests and the nine catalog tests, plus setup/type-check in an isolated engine. See `integration/approved-validation.json` for rendered-file hashes, sampled visual inspection, real mixer measurements and the limits of this standalone trial.
