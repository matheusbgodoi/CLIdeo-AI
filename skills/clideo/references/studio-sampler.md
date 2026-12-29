# Recorded instruments · find, measure, play

`clideo score` (`studio-score.md`) does everything on this page by itself. Read on to add instruments of your own, to judge a recording, or to repair a phrase by hand.

## The catalogue
```bash
clideo score bank list                       # 43 instruments: strings, winds, brass, keys, mallets, percussion
clideo score bank show clarinet              # range, force layers, takes, drum strokes
clideo score bank fetch flute,harp,shaker    # only these; a render also fetches what it misses
clideo score bank index ~/Reeds reed sus held   # your own recordings
```
All 43 come from VSCO 2 Community Edition and VCSL by Versilian Studios, CC0, at pinned commits. They go to `~/.cache/clideo/instruments/NAME` with the licence beside them, 2 to 180 MB each. Delete a folder to free the space. They need no credit; a thank-you to the players is good manners.

**Your own recordings.** One folder per articulation, WAV or FLAC, one note per file, the note in the name: `Reed_A4_v2_rr1.wav` (`v1`, `v2` or `p`, `f` for force, `rr` for takes). KIND is `held` (blown, bowed), `struck` (plucked, keys, mallets, short notes) or `drum` (no note; other words in the name become the stroke). Record every third or fourth semitone, two forces, two takes, dry, close, one second of silence before. Clear the rights of anything you did not record. Another library needs its licence read first: many "free" samples may not be redistributed or used in a paid film.

## What is measured
Names disagree about octaves (in one library C3 is middle C, in another C4), so each fundamental is measured and a folder votes. A file named after the key beside its own is found too. Also stored: audible onset, the beat inside a slow attack, steady part, release, loudness as the ear weighs it, wander of the pitch and distance to the noise. Levels between takes differ by up to 40 dB; the player evens them out, then plays the written force. On the whole catalogue, notes in the middle of each range land within a few cents; the lowest tuba and piano notes, tremolo and scoops of brass players measure up to 20 to 45 cents away and are left as recorded.

## How it plays
- **Choice.** Nearest pitch and force, at most 5 semitones while another recording is nearer, alternate takes, never the recording just heard when there is another.
- **Bow, breath, reed.** A tongued note keeps its real attack, a phrase its real release. Slurred notes join inside the steady parts of two recordings, 30 ms for wind and 55 ms for bows, at the point where the waves agree. A long note goes back inside its steady part at a matching wave.
- **Force** sets loudness (about 16 dB from pp to ff) and colour together. Notes in a phrase rise a little to its middle; a long tone blooms and gives way.
- **Strings and keys** are damped at the end of the note, at the bar, or ring. The same string struck again stops itself.
- **Time.** All players share one slow drift, each has a small lean, drums keep one habit per step. Everything closes up on a hit.
- **Room.** Direct sound from the seat, its own wall reflections up to the second order, one tail for everybody that is synthesised or yours.

## By hand
For a single timed part on a film clock there is also `clideo studio sample timeline.json score.json part.wav` (`studio-clock.md`): PCM16 WAVs under the score folder, positions in samples at 48000 Hz.

```json
{
  "bank":[{"part":"reed-soft","file":"reed.wav","hz":220,"velocity":0.4,"attack":240}],
  "notes":[{"part":"reed-soft","cue":"breath","offset":120,"hz":222,"velocity":0.4,"length":9600,"release":960,"db":-12}]
}
```
Set the cue kind to music. `offset` shifts the audible attack from the cue, `velocity` picks the layer, `db` the level. It does not loop, join or place anything in a room. Notes outside the timeline, tails that are too short and clipping sums fail.

**Repair** inside a rendered score: change the bar and render again with the same seed. The recordings chosen before the change stay the same only for the other parts, so compare the whole part. To keep an approved take, cut the new stem in at a rest and crossfade, then check that samples outside the seam are identical.

**Groove from life.** From a cleared solo performance measure the tempo, then onset and strength per subdivision. Put the strengths in the pattern (`X`, `x`, `o`) and use `swing` for the lean. Random jitter does not sound like a person.
