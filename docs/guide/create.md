[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Create mode: an ad from a brief


No footage? Ask for an ad, a product film or "a Reels for X" and the agent switches to **create mode** — it infers edit vs create from the request and asks one short question when it is unclear. The example below is a 34 s product ad the author approved after three review rounds (Keymatic, an Instagram comment → DM automation): eight deliveries from one picture — Reels narrated and sound-only, YouTube narrated and sound-only, Shorts, site narrated, with sound and muted — each with its own CTA.

![Twelve moments of the product ad: the hook, comments pouring in, the laptop opening, the real app as a browser card (keyword, post, DM preview, live), the keyword flying to the phone, the DM arriving, everyone getting it, the offer line, the CTA end card](../images/create-ad-strip.png)

<p align="center">
  <img src="../images/create-walkthrough.gif" width="420" alt="The real app as a flat browser card: the keyword QUERO is typed, the post is picked, the DM with its link button is written, a step row with one orange progress line advances">
</p>

| Stage | How |
|---|---|
| Brief → script | The brand's real claims only (its free-tier line kept verbatim), the product steps named in the order they happen on screen, a CTA per channel (comment keyword on Instagram, URL on YouTube, an action line on the site) on one shared body |
| Voice | `clideo create tts` (ElevenLabs API incl. v4, a macOS draft voice, or any local TTS) or `clideo create eleven_web` (the website in the user's own browser when the plan's API cannot reach the voice); each take transcribed and checked before use |
| Picture | A deterministic HTML/Three.js timeline: 3D devices with screens as textures (`kit/devices.js`), the **real product** (captured app states played as a flat browser card with eased crops, a real cursor and a step row), kinetic type with blur-in, one stroke weight for every line |
| Fit | The take is placed by adding silence **only in its own pauses** until each product step has its time on screen — the picture's schedule asks for each 0.1 s (`clideo create retime --fit`) |
| Music + mix | `clideo create music` generates instrumental takes (ACE-Step 1.5) on this machine or a GPU box over ssh, installed only on request; the pick is extended by whole bars, mixed as a constant bed 16 LU under the voice (no ducking), SFX on picture events, −14 LUFS |
| Deliver | 240 fps → motion blur → 60 fps, a soft grade, `_upload.mp4` per channel + the post caption as `.txt`; QC prints size, loudness, black stretches and transcribes the ending |

Each format is composed on its own — on 16:9 the app card grows and zooms out to show as much of the page as the vertical cut:

![The same moment in 9:16 and 16:9](../images/create-formats.png)

The method, the look and everything that was rejected on the way: [`create.md`](../../skills/clideo/references/create.md), [`create-direction.md`](../../skills/clideo/references/create-direction.md); the example's beat map and fit script: [`examples/create-ad/`](../../skills/clideo/examples/create-ad). Your brand, voice and tone live in a private profile (`~/.config/clideo/profile.md`, [`profiles.md`](../../skills/clideo/references/profiles.md)), never in the repo.
