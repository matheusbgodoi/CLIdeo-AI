# Sound design on request — "gere os sfx"

When the user asks for sound effects ("gere os sfx", "coloca os efeitos", "faz o sound design"), the agent does the
whole job without asking for prompts, durations or levels: it spots the picture, decides each sound, writes the
generation prompts, generates, checks, places and mixes. The user's taste rules (`sfx.md` §5, `spot-ink.md`,
`farm-aura.md`) win over anything here. Evidence: **official** = ElevenLabs docs (2026-11); **practice** = measured on
approved reels (Farm Aura sting, 2026-11-05); **heuristic** = a starting value, adjusted by measurement.

## 1. Spotting: one list of picture events
Read what defines the picture — the edit plan (`shots*.json`, `plan.json`, the composition's timeline) — and, where
times are not written down, **measure** them on the render: frame-difference peaks (cuts, flashes), luma peaks,
per-element appearance (a card, a word, a letter). Each event gets a time in seconds and one line saying what happens.
Candidate events, in order of importance:
1. The reveal, the drop, the logo/brand stamp — the hero sounds.
2. Layout changes and camera throws (whoosh), panels/cards/badges/words appearing (pop), slams and numbers landing
   (impact), the build before a reveal (riser, ending on it).
3. On-screen actions: typing, clicks, a shutter on fast photo cuts, paper, a door, footsteps.
4. A room tone or ambience bed only when the scene would sound dead without it (loop, very low).
Not every cut gets a sound. Keep at most one sound per ~0.3 s outside a deliberate burst, and keep sounds off the
voice's words or ≥ 12 dB under them (heuristic). A sound with no event on screen is noise (`sfx.md`).

## 2. Source per event
1. The user's library first: `clideo sfxlib find "<category words>"`. Brand sounds that already exist (e.g. the
   Keymatic notification pop in `~/.config/clideo/farm-aura/sfx/`) are reused, never regenerated.
2. The generated-SFX library (`~/.config/clideo/sfx-generated/`, indexed with `sfxlib`) — earlier generations.
3. Generate the rest with ElevenLabs (`clideo sfx gen`, below). Sonilo only when the user asks or the picture is long
   and action-dense (`sfx.md` §6).
4. `clideo sfx whoosh|impact|pop` when nothing else is available.

## 3. The cue sheet
Write `artifacts/sfx-cues.json` — one entry per sound to generate:
```json
[{"id": "shutter-burst", "atS": 6.07, "event": "B&W photo burst, 5 cuts", "align": "onset", "peakDb": -15,
  "prompt": "single mechanical camera shutter click, close mic, dry studio, crisp metallic snap, very short tail, isolated",
  "dur": 0.5, "influence": 0.75, "takes": 2}]
```
Then `clideo sfx gen --cues artifacts/sfx-cues.json --out-dir assets/sfx --dry-run` (prints the credits), the real
run with `--plan artifacts/audio-plan.json` (appends `{"path", "atS", "align", "peakDb"}` entries for `clideo mix`),
and `clideo sfxlib index ~/.config/clideo/sfx-generated` so the next reel finds them.

## 4. Writing the prompt
English, one sound per prompt, as a foley note — in this order, leaving out what does not apply:
**character** (cinematic, UI, foley, retro) · **source and material** (metal shutter, paper, glass, wooden desk) ·
**action and dynamics** (single click, slow tear, fast whip, rising) · **perspective** (close mic, distant) ·
**space** (dry studio, small room, large hall) · **length and tail** (very short tail, long decay) ·
**exclusions** (isolated, no music, no voice). Specific beats generic ("heavy rain on a tin roof" > "rain") and terms
like *impact, whoosh, braam, glitch, riser* are understood (official). Sequences ("footsteps, then a door") work but
separate sounds combined in the mix are better (official) — and each can then sit on its own event.

| Event | Prompt core | dur (s) | influence |
|---|---|---|---|
| Fast photo cut | single mechanical camera shutter click, close mic, dry, very short tail | 0.5 | 0.75 |
| Word / card / badge in | soft clean UI pop, rounded, no reverb, very short | 0.5 | 0.8 |
| Brand identity / notification | clean glassy notification ping, two rising notes, short soft decay | 1.0 | 0.8 |
| Layout change, camera throw | fast cinematic air whoosh passing left to right, no tonal sweep | 0.8 | 0.5 |
| Paper element | sheet of paper sliding and flipping fast, close, dry | 0.7 | 0.6 |
| Build into a reveal | tension riser, rising noise and pitch, ending abruptly at the peak | build length | 0.5 |
| Reveal / logo stamp | deep cinematic impact, short sub thump, tight, no reverb tail | 1.2 | 0.5 |
| Typing | close mechanical keyboard typing, steady, dry desk | event length | 0.6 |
| Room tone (loop) | quiet small room tone, faint air, no voices, no music | 10 | 0.3 + `loop` |

The table is a starting point (heuristic); the user's approved values come first. Influence: high = literal,
low = creative variations (official; the playground default is 0.3). Durations: 0.5–30 s (API); a one-shot is the
sound plus its tail, a riser lasts exactly the build.

## 5. Takes and cost
`takes: 2` for hero sounds, 1 for the rest (heuristic). With several takes `sfx gen` keeps the cleanest by measurement.
Cost: 40 credits per second with a set duration (official; measured on a Starter plan on 2026-12-28: 10 per second, 832 credits for 83.2 s, so the dry run is an upper bound there and the balance is the truth), shared with narration on the same plan; always
`--dry-run` the sheet first and report the credits spent in the hand-off.

## 6. Checking each sound (the command measures; the agent decides)
`sfx gen` trims the lead silence to 5 ms before the onset and prints `onsetS`, `peakS`, `tailDb` (last 60 ms vs the
peak) and `floorDb` (quiet frames vs the peak). Reject and regenerate (or take the library sound) when:
- a one-shot's `tailDb` is above about −40 dB (it is cut off or rings on) or `floorDb` is above about −45 dB (hiss
  or a noise bed — the user hears it as noise) (heuristic, from the Farm Aura sting);
- it carries music, a voice or a different event (listen to the contact of the sound with the frame; transcribe it
  with `clideo transcribe` if a voice may be in it);
- its character fights the brand's existing sounds.

## 7. Placement and levels
Place by `align` (`onset` for hits/pops/shutters, `peak` for whooshes, `end` for risers) on the measured time; set
`peakDb` from `sfx.md` §3, then balance by **momentary loudness** (400 ms) in families: related sounds within ~1 dB of
each other, the hero sound a few dB above, nothing louder than the voice's impact lines (practice). Music stays a
constant bed (`audio.md`); a drop carries itself. Final: linear gain to the target + peak limiter, `clideo finalize`.

## 8. Hand-off
List each cue (time, event, source: library / generated / synthesized), the credits spent, what was rejected and why,
and where the generated files are kept.
