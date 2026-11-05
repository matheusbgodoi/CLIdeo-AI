# Farm Aura — the approved, posted founder reel (Keymatic, 2026-11-04/05)

The first "edit farm aura": a cinematic, letterboxed, build-in-public reel for Matheus (founder of Keymatic), approved and
posted, plus the Keymatic logo sting he keeps for all his videos. The recipe is `references/farm-aura.md`; this folder is
the full archive of how it was made — every script, plan, spec and timing — so the next one can be produced the same
way with a **new script and new b-roll**.

- `source/` — the Python that produced it (compositor, grading, audio, sting, storyboard). Paths are relative to the reel
  folder (`$CLIDEO_ENGINE/reels/founder-aura/`); camera takes were read from his card folder. Archive, not a library.
- `artifacts/` — edit plans (`shots_v*.json`), caption specs/plans, word timings, the narration script, the Sonilo
  segment map, the post caption, the edit plan.
- Private media (not in the repo): `~/.config/clideo/farm-aura/` with `manifest.json` (sha256 + use of every file): the
  sting with/without sound, its engineered sound, the raw Sonilo passes (sting, notification pop, single shutter), the
  Noir title render, the original S-Log3 → Cineon LUT, the approved voice take and script.

## 1. Format and arc (`references/farm-aura.md` §1–2)
1080×1920 frame, picture in a 1080×608 16:9 window (y 656–1264), black bars. 46.1 s. Acts:

| film time | act | picture | sound |
|---|---|---|---|
| 0.0–6.07 | raw arrival | his iPhone walk (feet, crosswalk light, metro), walking in, laptop out of the backpack, opening it — plain Rec709, Snapchat roast caption from frame 0 | only the takes' own sound |
| 6.07–6.81 | B&W burst | 5 × 0.148 s high-contrast B&W shots | one shutter per shot |
| 6.81–7.55 | blackout | black | silence |
| 7.55–27.1 | 0,01 % | cut-paper cobalt counter over archive idols → idols → paper-cut newspaper crowd → eye #1 (side) → his trajectory | voice + music enters dry on the horns |
| 27.1–30.05 | build-up | 0.296 → 0.148 s cuts, flashes | a quiet synced shutter on every cut |
| 30.05–34.75 | climax | eye #2 (frontal); music stops dead after "e se der certo?" (reverb wash); "Ninguém vê os anos." in silence; film burn | silence + reverb |
| 34.75 | **drop** | "Só o resultado." — landing, dashboard, map, logo on screen | the music's own drop only |
| 38.9–46.1 | sting | the approved Keymatic logo sting | its engineered sound |

Cuts snap to the music's half-beat grid (quarter beat in the final burst); the grid is re-anchored after the dead stop
(`source/plan_v4.py`).

## 2. Script and voice
- Script (`artifacts/script_v3.txt`): motivational, **third person**, in the spirit of his reference ("0,01 % … o resto
  assiste … ninguém vê os anos, só o resultado") — never first person, never narrating what he does on screen, no factual
  claims about the idols (they are only shown). His feedback killed a first-person draft and a facts-about-Jobs draft.
- Voice: his own, **ElevenLabs instant voice clone** ("Matheus (clone)") made through the API from ~2.5 min of clean voice
  tracks of three of his earlier reels (high-pass 70 Hz, loudnorm −18). Eleven v4 with `[serious, slow]` direction tags
  and `language_code: pt` (language detection checked: pt 98.6 %). He chose v4 for "more technology, more fidelity".
  Stock voices were rejected ("cara de comercial").
- Voice cuts at **sustained silence** (≥ 150 ms under −45 dBFS) found in the take, never at aligner word ends: the aligner
  clipped "diferen|te" and "realmen|te" (a stop consonant's closure is not an edge); glued lines share their quietest
  point; a line never carries the start of the next (`source/build_audio_v5.py: quiet_edges`).

## 3. Footage, b-roll and selection
- His Sony a6700 S-Log3 takes: always the **last** of repeated takes, each take used once, only him on screen (a take with
  a colleague and a take looking at the camera were cut on his request), action moments not the camera-waiting heads.
  Two eye close-ups only, far apart (side at ~16 s, frontal at the climax).
- His trajectory clips came from Apple Photos: the selection exported as **originals** via AppleScript (`export … with using
  originals`, one item at a time with a long timeout — iCloud downloads), HLG tonemapped to SDR
  (`zscale … tonemap=hable`), portrait clips banded to 16:9, colour-matched to the neighbouring a6700 look (Lab mean/std).
- Archive b-roll downloaded with yt-dlp: Apollo 11 launch at 500 fps and ISS Earth (NASA, public domain — crop the corner
  credit), Jobs 1984 keynote, Jordan, Kobe, SpaceX Falcon 1 (third-party: rights risk stated to him). Always check the
  exact in-point visually (a title card and an astronaut slipped in once).

## 4. Picture
- **Grading**: static LUTs — Cinema Life *FilmGreens* (S-Log3 variant) for the body, Sony LC-709 Type A for the raw
  opening. A Resolve DRX graph (S-Log3 → Cineon → Kodak 2383 print at timeline level, CDL per shot class, luma-qualifier
  highlight roll, circle window) **flickered**: frame-to-frame luma jitter 1.08 vs 0.03 on the source; the static LUT
  measured 0.06 (`source/grade_v4.py`).
- Finish: fine grain, light halation, vignette (none on the raw opening); flashes only on the build-up and the drop.
- Snapchat caption: full-width translucent black bar (alpha ~0.55), Helvetica Neue 40 px white + Apple Color Emoji, from
  frame 0 (`compose_v4.snap_caption`).
- 0,01 % counter: Montserrat Black digits in cobalt `#342DDF` on torn white paper with an ink shadow, a yellow `#F7C50B`
  scribble, glyphs **baseline-aligned** (centring each glyph made the comma float), on twos (`compose_v3.counter`).
- Paper-cut newspaper: posterised halftone on newsprint with crumpled paper/stain textures, torn mask, 10 fps jitter.
- Speech captions: Clideo `CaptionTrack` in a transparent ProRes 4444 layer anchored inside the picture
  (`src/clideo/projects/founder-aura-captions.tsx`, baseline 1230), editorial cards on the impact lines, **fixed place**
  (the card no longer drifts as it fills — fixed in `CaptionCard`). Headlines ("acompanhe a construção.") use a separate
  editorial track so headline copy never enters the transcript words.

## 5. The sting — Noir Cut as a style, not a template (`source/ending_16x9.py`)
1. `clideo noir-cut render --scene title --word keymatic` (calibrated), cobalt recoloured to Keymatic orange (HSV hue
   remap), from 4.2 s: burst → explosion → the word **assembling itself** — Noir's own flow is kept.
2. Hand-off on the frame where the word is complete. The word is **locked** in Noir's measured box (x 550–1369, centre
   line y 550 at 1920×1080): nothing grows or moves. Noir's letters stay as Noir's own pixels until their turn; each letter
   (0.05 s stagger) swaps **in place** through Bebas on a torn orange tile → Chamberi italic white paper → Inter on an
   orange tile (0.12 s each) → the official wordmark letter in orange (`#E86E2C`); A and T share one drawn piece.
   Erased letters reveal Noir's background **inpainted** (a flat fill left a visible box).
3. TV look (bloom, scanlines, ±2 px RGB split, flicker) over the whole sting; as the slogan arrives, grain and TV dissolve
   (0.6 s) into a **solid** resting frame.
4. Lockup in the **golden ratio**, measured on ink: slogan width = wordmark / φ (measured 1.609), gap = wordmark ink height
   / φ² (2.609), centred on the wordmark's ink axis; Inter Medium ~28.6 px, +2 % tracking, with a measured optical
   calibration for small-type antialiasing. The slogan holds to the last frame; no symbol, no "free / no card" line.

## 6. Sound design (`source/sting_sfx.py`, `source/build_audio_v7.py`)
Method: measure the picture's events frame by frame → one **Sonilo** pass with a segmented action map on those times
(`artifacts/sting_segments.json`; Sonilo CLI, account on his Google, free trial) → keep what lands, re-engineer what does
not → linear gain + limiter. The Noir title's own track was not reused: its impact landed 0.6 s before this explosion.

Sting events and momentary loudness (final, 400 ms):

| t (s) | event | source | level |
|---|---|---|---|
| 0–1.0 | riser into the flash | Sonilo, gain ramp −11 → −5 dB | −28 → −12 dB RMS |
| 1.03 | explosion (peak 1.05) | Sonilo | −9.6 LUFS |
| 1.50–1.65 | post-flash static | Sonilo, ducked 20 dB | −34.6 dB |
| 1.65–2.8 | Noir letter pops | Sonilo snaps | −19.4 LUFS |
| 3.20–3.91 | morph: 8 letters × 3 swaps | Sonilo's own snaps re-cut, ±10 % pitch, −13 to −16 dB; a 70 ms tuned tick per official letter (E5 … F#6 rising, −27 dB) | −22.6 LUFS |
| 4.14 | wordmark settles | Sonilo stamp moved +0.16 s onto the measured settle | −15.9 LUFS |
| 4.31 | slogan | **notification pop** (Sonilo pop body E4, −20.5 dB) + glass ping E6 → B6 (85 ms apart, −22.5/−23.5 dB) — the brand's sound identity | −19.2 LUFS |
| 5.2– | rest | silence | — |
Sting master: −16.7 LUFS, −1.2 dBTP. No CRT/hiss bed (he heard it as noise).

Reel mix: voice placed line by line; music (Over instrumental) a **constant bed** 12 LU under the voice (one gain); the
dead stop is a cut with a reverb wash; one Sonilo single shutter (trimmed ≤ 0.85 × the shot, ±6 % pitch) per fast cut —
27 cuts, all within 21 ms; −15 dB on the B&W burst, −16/−19 dB in the build-up; the drop is the music's own (no sub, no
camera hit); a soft sub (−21 dB) on the climax eye; the sting's sound at −3 dB; peak limiter; finalize −14 LUFS
(measured −14.3 LUFS, −3.2 dBTP).

## 7. Mistakes worth not repeating
Flicker from per-frame qualifier keys · captions drifting as they fill · ducking music · a flash on an ordinary cut ·
first-person narration with a voice that is not his · voice cut at aligner word ends · a hiss bed · single-pass loudnorm
(flattens dynamics) · reusing a calibrated title's own soundtrack on a different picture · the Noir clip cut away from its
own flow · the wordmark growing or moving during the morph · a flat fill where a letter was erased · two slogans on the
end card (the old v5 card left enabled) · taking a b-roll in-point from a contact-sheet guess.

## 8. Deliverables
Desktop `Founder Aura Keymatic/`: `instagram/founder-aura_upload.mp4` + `legenda_instagram.txt`, `others/` (no-music
version, earlier versions), `FINAL - Keymatic sting/` (16:9 sting with/without sound, its WAV, the lockup PNG, `fonte/`),
storyboard and asset sheets reviewed before each final render.
