# SFX — the user's library, what each sound is for, and placing it on the frame

Sound effects are attention cues: each one marks a picture event (a cut, a panel, a word appearing, a reveal). A sound
with no event on screen is noise. Placement and level matter more than the file.

## 1. Where sounds come from (in this order)
1. **The user's own library**, through a private catalogue (`clideo sfxlib`). The files stay where they are and are
   never copied into the skill or a repo: Epidemic Sound, Mountain Audio, SoundJay, Videohive/AE packs and the CRIAs
   extension's SFX allow use in videos, not redistribution.
2. **Generated with ElevenLabs** — the default generator (Matheus, 2026-11-05), when the library lacks a sound or
   the user asks for generated SFX (the whole procedure — spotting, prompts, cue sheet, checks: `sfx-design.md`): `clideo sfx gen "<description>" OUT.wav --dur S` (`POST /v1/sound-generation`,
   model `eleven_text_to_sound_v2`, 0.5–30 s, `--influence` 0–1, `--loop` for ambiences; `--dry-run` shows the body
   and the cost). Cost per ElevenLabs' docs: 40 credits per second with `--dur` (official; the plan's monthly credits
   are shared with narration). Write the description like a foley note — source, material, action, distance, room
   ("dry single camera shutter click, close mic, no reverb"). Every generation is copied with a `.json` sidecar into
   `~/.config/clideo/sfx-generated/`; run `clideo sfxlib index` on that folder so the next reel reuses it instead of
   paying again. Check onset, tail and noise floor before use (the command prints onset/peak); decoded peaks can
   exceed 0 dBFS, so set the level in the mix plan. **Sonilo** (`video-to-sfx`, §6) is optional: sound generated from
   the video itself, worth paying only for long action-heavy picture.
3. **Synthesized** (`clideo sfx whoosh|impact|pop`): own, royalty-free, shippable — the fallback with no library.

## 2. The catalogue
```bash
clideo sfxlib index "<folder>" ["<folder>" ...]   # measure + tag every audio file (re-run after adding sounds)
clideo sfxlib stats                               # counts per category
clideo sfxlib find "whoosh short -scribble" --n 8 # words score on category (3), tag (2), name (1); "-word" excludes
clideo sfxlib pick riser --seed 2
```
`$CLIDEO_SFX_LIB` (default `~/.config/clideo/sfx-library.json`). Each entry: `id` (`whoosh-04`), `path`, `category`,
`tags` (length: very-short/short/medium/long; attack: hard/soft; brightness: bright/mid/dark; multi-hit; words from
the name), `kind` (one-shot, long-take > 8 s, loop for ambiences, music), `durationS`, `onsetS` (first sample within
30 dB of the peak), `peakS` (loudest 10 ms), `peakDb`, `attackMs`, `brightness` (spectral centroid, Hz), `align`.

Classification: the **file name** decides first (`Appear Enter` in a "UI Cliques" folder is a pop), then the
**folder** ("Risers e Drops", "Typewriter"), then the **sound** (a level that keeps rising → riser; < 0.35 s →
click/pop by brightness; > 8 s → ambience). Music only when the name says so (Epidemic tracks credited to an artist,
"instrumental version"), never by length — a 43 s keyboard take is a keyboard take. A pack made of one instrument
(the typewriter opener) keeps its keys in its own category.

## 3. What each category is for
| Category | Picture event | Align | Level (peakDb) |
|---|---|---|---|
| whoosh / swoosh | layout change, camera throw, panel or card flying in, a whip | **peak** on the fastest frame | −10 big, −15 small |
| riser | the 1–4 s **before** a reveal or the drop (the "suspense" build) | **end** on the reveal | −14, rising into it |
| drop / boom / braam | the reveal itself, the biggest beat, the hook's payoff | onset | −8 to −10 |
| impact / hit | a slam, a stamp, a number landing | onset | −10 |
| pop / appear | a word, sticker, badge or card appearing | onset | −13 to −17 |
| click / mouse-click | a cursor click on a UI, a toggle | onset | −16 |
| keyboard / typewriter | typing on screen — one strike per character | onset | −15 ± 1.5, rate ±6 % |
| notification / ding | a DM, a message, a lightbulb idea | onset | −13 |
| scribble / marker | a highlight being drawn, a drawn panel appearing | onset | −16 |
| rewind / tape | going back in time, a "wait — rewind" beat | onset | −12 |
| cash / camera shutter | money, a sale; a screenshot, a photo | onset | −13 |
| glitch | a digital error, a hard tech transition | onset | −14 |
| ambience | under a scene with no voice (night, café) | — | −20 to −24, faded |

Viral-edit conventions behind the table ([H] creator practice, not platform rules): whoosh on transitions, pop on
text, click on cursor, keys on typing, riser → drop on the reveal, tape rewind for flashbacks.

## 4. Placing them — the mixer does the arithmetic
In the audio plan (`audio.md`), an `sfx` entry names a sound and the **picture time** it belongs to:
```json
{"sfx": "whoosh-04", "atS": 4.33, "peakDb": -10}
{"find": "typewriter key -space", "category": "keyboard", "seed": 3, "atS": 1.21, "peakDb": -15, "rate": 0.97}
{"category": "riser", "atS": 8.0, "align": "end", "peakDb": -14}
{"path": "/abs/night.mp3", "atS": 0, "gainDb": -20, "durS": 11, "fadeInS": 0.6, "fadeOutS": 1.0}
```
`mix.py` shifts each sound so its **onset / peak / end** lands on `atS` (a whoosh peaking 0.36 s into its file starts
0.36 s early), trims what would fall before 0 s, and sets the level of its loudest moment to `peakDb` — so sounds from
different packs sit together. `find` picks among the best matches by `seed` (varied, never the same file twice in a
row) and falls back to `category`; `rate` changes speed and pitch together.

B-roll effects write their own cues from the same props the render uses: `clideo broll-sfx screen3d|typewriter
props.json --at S --plan audio-plan.json` (`broll-effects.md`).

## 5. Rules
- Every sound belongs to an event you can point at on screen; verify after the mix (the loudest moments of the mix
  land on the event times — measure, don't trust the plan).
- The sound must be the same kind of thing as the event: never a stand-in from another family (UI clicks as footsteps,
  a phone notification for an idea) — when the library lacks it, generate the right foley (§1). Feedback on the first
  painted demo, 2026-11-03: two such stand-ins were the weak spots.
- Vary: no identical file back-to-back; repeated strikes get `rate` and level jitter.
- Density: at most about one SFX per ~2 s under speech ([H]); a burst is fine when the picture bursts (typing).
- Under a voice, SFX sit below it: whooshes peak ≥ 6 dB under the voice peaks.
- Deliver with `clideo finalize`: spiky SFX-only mixes go through a peak limiter first so they reach −14 LUFS without
  clipping (measured: a typewriter clip came out −16.7 LUFS / +3.3 dBTP before, −14.3 / −1.5 after).

## 6. Sound matched to the picture, engineered by measurement (ElevenLabs default, Sonilo optional)

Approved on the Farm Aura sting and reel (2026-11-05; `examples/farm-aura/README.md` §6). The method is the measurement,
not the generator. Default: generate each missing sound with `clideo sfx gen` and place it on the measured event.
Optional: **Sonilo** (`sonilo` CLI, skill `video-to-sfx`, paid; its free trial is 1–2 calls per endpoint) generates a
whole pass from the video with a segmented action map — measure first and spend one call:
1. Measure the picture's events frame by frame (change peaks, luma peaks, per-element appearance) and write the action
   map on those times — contiguous segments from 0, each ≤ 200 chars ("huge cinematic explosion: deep sub-bass boom,
   bright burst of torn paper fragments").
2. One `sonilo video-to-sfx --video silent.mp4 --segments @segments.json --format wav` call.
3. Measure the result (onsets, per-segment RMS/peak, spectral flatness for hiss) against the events. Keep what lands;
   re-cut its own grains onto events it missed (same timbre); move hits that drift (a stamp 0.16 s early was moved onto the
   measured settle); duck noisy bits it adds.
4. `clideo sfx gen` (ElevenLabs) for single sounds the library lacks (a dry single camera shutter; a notification pop): check onset,
   tail and noise floor before use.
5. Mix with linear gain to the loudness target plus a peak limiter — single-pass loudnorm is dynamic and flattens an
   explosion against silence. Balance by momentary loudness (400 ms): related sounds in one family (letter snaps and a
   notification pop ~−19 LUFS), the brand stamp a few dB above, the explosion highest.
- One quiet shutter per fast cut (trimmed ≤ 0.85 × the shot, ±6 % pitch) instead of a continuous motor-drive run.
- Let a music drop carry itself: no extra sub or camera hit on it.
- No hiss/CRT bed under a TV look: it reads as noise.
- A "shutter" is a real camera shutter from the library, heard whole (e.g. a 35 mm click, ~0.5 s). A generated click
  trimmed to 0.14 s was heard as spray (Graffiti Cut reel, 2026-11-11). Spray sounds go only where spray is drawn.
