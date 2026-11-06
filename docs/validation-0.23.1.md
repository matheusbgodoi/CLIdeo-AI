# Private release discovery validation — 2026-11-06

## Failure and correction

The anonymous GitHub latest-release endpoint returned 404 for the private repository even though `v0.23.0` was published. A deterministic regression reproduced the exact incorrect message, `0.23.0 — no release published yet`, before the fix.

Discovery now keeps the anonymous API path for public access and falls back to `gh api --hostname github.com` with existing authentication on unsuccessful requests or network errors. It does not inspect credentials, configure Git, change repository visibility or start a browser. The fallback disables interactive prompts, caps output and has a bounded timeout. Only successful release metadata replaces the cache.

Release metadata can now come from a private repository, so new and existing cache files use owner-only permissions (`0600`). Regression coverage checks both paths.

## Checks

- The regression passed after the fix. Additional tests cover public success without invoking `gh`, HTTP 401/403 fallback, network errors, unavailable/denied `gh`, cached update notices, preservation of an older cache after failure, invalid authenticated responses, and refusing a false up-to-date claim from `update` without a known release.
- Full repository suite after the owner-only cache regression: 197 tests passed, zero failures or skips, using the existing isolated engine from the 0.23.0 release validation.
- A real `version --check` with an isolated cache successfully discovered published `v0.23.0` through the machine's existing `gh` authentication. This was checked before publication of `v0.23.1`; no model, browser or shared-engine setup was needed.
- The coordinating release agent separately verified `npm pack github:matheusbgodoi/CLIdeo-AI#v0.23.0 --ignore-scripts` using the existing Git/npm access. The package download mechanism remains unchanged.
- `package.json` and the skill's `VERSION` agree at `0.23.1`; the CHANGELOG contains the matching release section.

## Scope

These checks prove authenticated metadata discovery and the existing local package-download boundary, not a fresh-machine login, a full installed update or a clean dependency installation. Git/npm private-source access remains independently necessary. The patch changes no video, caption, audio or engine sources; the real native render/contact-sheet inspection recorded for 0.23.0 remains the most recent visual smoke test. Publishing, installing and refreshing shared engine sources are separate coordinated release steps.
