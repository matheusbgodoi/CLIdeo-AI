# User and brand profiles

A profile holds what one user or brand always wants, so the agent stops asking: brand (name, colours, fonts, logo,
slogan, approved claims, forbidden claims), channels and CTAs, voice (engine, voice, language, pronunciations),
caption tone, music preferences, machines (GPU host, browser for website tools), delivery habits.

## Where
- `$CLIDEO_PROFILE` (a .md or .json path), else `~/.config/clideo/profile.md` (+ optional `profile.json`).
- Outside the skill on purpose: installs replace the skill folder, and a profile is private — never commit one.
- `profiles/example.json` in the skill shows the fields.

## How to use
Read it at the start of every create (and edit) task. It sets defaults, not orders: the current request wins, and
a profile never authorises publishing, paid generations or account changes. When the user corrects something that
will recur ("no heart emojis, we are a company"), offer to add it to the profile.
