# Releases and updates

CLIdeo AI ships as GitHub releases of `matheusbgodoi/CLIdeo-AI`: tags `vX.Y.Z`, each with its CHANGELOG section as the
notes. A release is a version that passed the repository checks and is documented; `main` between releases is work in
progress.

## For the agent using the skill
- At the start of a session (preflight), run `clideo version --check`. When a newer release exists, tell the user in one
  line (installed → available, the notes link) and offer `clideo update`; run it only after they agree, never in the
  middle of a render or an edit. The new skill is loaded by the next agent session.
- Every other `clideo` command prints a one-line notice when the daily background check (cached in
  `~/.cache/clideo/update-check.json`) found a newer release. `CLIDEO_NO_UPDATE_CHECK=1` silences it;
  `CLIDEO_AUTO_UPDATE=1` applies releases without asking (off by default).
- `clideo update [vX.Y.Z]` installs the latest (or that) release with the bundled installer and refreshes the engine
  (`clideo setup --skip-pip`). Projects, the engine workspace, the venv and private profiles are kept.

## Cutting a release (maintainers)
1. Versions agree: `package.json` and `skills/clideo/VERSION` (the test suite fails otherwise); the top CHANGELOG
   section is `## X.Y.Z — date`.
2. `npm test` passes; `node skills/clideo/scripts/setup.mjs --skip-pip` type-checks; a contact sheet of a real render
   was looked at.
3. Tag and publish from `main`: `git tag vX.Y.Z && git push origin vX.Y.Z`, then
   `gh release create vX.Y.Z --title "CLIdeo AI vX.Y.Z" --notes-file <the CHANGELOG section>`.
4. Semantic versions: a patch fixes, a minor adds commands or behaviour, a major breaks a spec/plan format (with a
   migration note).
