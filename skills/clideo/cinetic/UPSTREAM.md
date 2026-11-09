# Vendored Cinetic

Source: https://github.com/Leonxlnx/cinetic/tree/f4bbfc844877891fe92279d47b7874fb44d485ae/skills/cinetic

Commit: `f4bbfc844877891fe92279d47b7874fb44d485ae`. License: MIT, retained in `LICENSE.txt`.

Matheus explicitly requested incorporation on 2026-11-09 after a source review. All upstream files are preserved byte-for-byte except the filename `SKILL.md`, renamed to `UPSTREAM-SKILL.md` so CLIdeo remains the sole automatic entry point. `UPSTREAM.json` records the original paths and SHA-256 digests. This file and that manifest are CLIdeo metadata. Update by replacing the pinned tree and revalidating hashes/adapter/render compatibility; do not patch vendor primitives in place.

CLIdeo integration lives outside this folder in `film/`, `scripts/film.mjs` and its own references. Generated projects are editable copies. Their locked runtime differs from the shared CLIdeo engine and remains isolated.

Inspected limits: upstream gates can mask earlier failures, sound can succeed partially, 3D auto mode can choose 2D, generic vertical insets differ from CLIdeo platform geometry, and creative scoring is not independent evidence of viewer outcomes. CLIdeo does not inherit upstream global routing, house bans, mandatory music or partial-success acceptance. See https://github.com/Leonxlnx/cinetic/blob/f4bbfc844877891fe92279d47b7874fb44d485ae/docs/evaluation.md for upstream evaluation disclosures.
