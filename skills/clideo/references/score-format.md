# Writing a score · format, craft, report

The page to keep open while writing `score.json` for `clideo score`. The path from a request to a master is in `studio-score.md`, the instruments in `studio-sampler.md`. A complete piece: `examples/score/score.json`. Tool behaviour is tested; the musical advice is practice and heuristics.

## The score
```json
{
  "title": "Paper Boats", "tempo": 104, "meter": 4, "duration": 34, "seed": 11, "room": "room",
  "hits": [{"beat": "B:1", "second": 9.5, "name": "the door opens"}],
  "speech": [[4.2, 6.9]],
  "sections": [{"name": "A", "bars": 4}, {"name": "B", "bars": 4}],
  "parts": [
    {"name": "flute", "instrument": "flute", "level": 0,
     "notes": {"A": "mp (G4:.5 B4 E5:1.5 D5:.5 B4:1) | r:4 | r:4 | r:4", "B": "@A+5"}},
    {"name": "low", "instrument": "bass", "play": "pizz", "level": -3,
     "notes": {"A": "p {G1:2 D2 |}x4", "B": "< {G1:1 r D2 r |}x4 f"}},
    {"name": "shaker", "instrument": "shaker", "grid": "1/2",
     "beats": {"B": {"dyn": "p < f", "shakerdouble-down": "X.x.x.x.", "shakerdouble-up": ".o.o.o.o"}}}
  ]
}
```

| Field | Meaning (default) |
|---|---|
| `tempo` | beats per minute (96), or `[[0, 104], [44, 104], [52, 66]]`: beat and bpm, straight lines between them |
| `meter` | beats in a bar (4). In 6/8 count eighths: `"meter": 6` and a tempo in eighths |
| `sections` | the form in order, each with its own `name` and `bars` or `beats` |
| `hits` | `beat` (a number from the start, or `SECTION:BAR:BEAT` from one) lands exactly on `second`. The tempo before it adapts evenly; more than 45 percent is refused, with the tempo it needs |
| `start`, `duration`, `tail` | first beat in seconds (0.1), length of the file, ring after the last beat (3) |
| `speech`, `stepBack` | windows in seconds where everybody plays softer: 2.5 dB, at most 3, in over 1.2 s and out over 2 s. Close lines share one valley |
| `room`, `wet`, `impulse` | `dry`, `studio`, `room`, `hall`; more or less of it in dB; a cleared impulse response of your own |
| `human`, `swing` | how far players drift from the grid (1; 0 is a machine); 0 to 1, where 1 is a triplet feel |
| `seed` | another seed is another performance of the same notes |
| `master` | `lufs` (-14), `peak` (-1), `limit` (3 dB) |

A part has an `instrument`, `notes` or `beats` by section, and optionally `play` (its usual articulation), `level` in dB, `seat` as [metres to the right, metres away], `ring` (`held`, `bar`, `free`: when a struck string is damped), `strum` (seconds to roll a chord), `bright` in dB.

### Notes
| Write | For |
|---|---|
| `D5:1 E5 F#5:.5 r:1/3` | pitch and length in beats; a length stays until the next one; `r` rests. C4 is middle C, at sounding pitch |
| `[D3 F3 A3]:2` | a chord |
| `(D5:1 E5 F5)` | a slur: joined tones, one breath or bow. A repeated tone inside it is held |
| `D5:4 \| -:2` | hold on for two more beats, across a bar line |
| `D5.` `D5>` `D5_` `D5*` | short, accented, full length, left ringing |
| `p < f`, `f > p` | a lone `<` or `>` moves gradually to the next dynamic, `ppp` to `fff` |
| `,` | breathe: the phrase ends |
| `{D4:1 A4}x3` | repeat |
| `/pizz` … `/sus` | another articulation from here on |
| `\|` | bar line, checked against the meter |
| `"B": "@A"`, `"@A+5"` | section A again, five semitones higher |

A section may be one text or a list of texts, one per bar. Drum patterns have one character per `grid` step (1/4 beat): `X` accent, `x`, `o` soft, `.` rest, repeated until the section is full. `clideo score bank show shaker` lists the strokes.

## Writing that sounds played
- **One leader at a time.** Give the tune a register of its own and keep the others out of it or under it. When the leader holds a long note, somebody answers.
- **Bass first, then the tune, then one inner voice.** Move the bass by step where possible. Inner voices keep common tones and move the least. Low chords wide, high chords close.
- **Rests are part of the tune.** Let wind and voices breathe every two to four bars, enter players one by one, drop most of them before the peak returns.
- **Instruments in their good range.** A flute under G4 is soft and cannot lead a full band. Double it an octave apart, or give the tune to somebody else.
- **Dynamics in every phrase.** Write the shape (`mp < mf > p`), not a level per note. Force also changes the colour.
- **Hits.** Two or three in a minute. A beat lands on the frame and something ends or begins there. A breath before it helps more than a louder drum. Do not follow every step on screen.
- **Under speech** write long notes, low or high, and let the tune rest or answer between the lines. `speech` is the last few dB, not the arrangement.
- **Local colour** needs research: rhythm, instruments and phrasing of the place, from people who play it.

Palettes that work with the catalogue (heuristic): warm and small: flute, clarinet, harp, violins, cellos, bass. Curious: bassoon, pizzicato, marimba, woodblock. Tender: piano, solo violin or cello, few notes. Wide: horn, strings, timpani, cymbal swell. Bright and light: strumstick, glockenspiel, claps, shaker, bass.

## Read the report
| Field | Look for |
|---|---|
| `hits`, `tempo` | the second you wanted; a range that still feels like one pulse |
| `balance` | the loudness of each part in each section. The leader stands about 3 LU or more above the next one; a part 15 LU under it is only colour (heuristic) |
| `parts` | `farthest`: a recording moved more than about 4 semitones changes its colour. Few `recordings` for many notes sounds mechanical: add notes to the pattern or another player |
| `mix`, `master` | `holes` and `clicks` empty; `monoLoss` under 3 and `phoneLoss` under 4 LU, or the bass lives where a phone cannot play it |
| `master.done` | `tone` moves over 1.5 dB, or `peaksLowered` over 6, point to the arrangement. `note` appears when it stopped below the target instead of crushing the peaks |
| `master.ffmpeg` | the same numbers from FFmpeg |

`notes.json` lists every note with its second and its recording. `stems/` are 24-bit, start together, contain their share of the room and add up to `mix.wav` sample by sample. `clideo score master IN.wav OUT.wav` masters any stereo file again, and `clideo score measure FILE` prints the same measurements.
