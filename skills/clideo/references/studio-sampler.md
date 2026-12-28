# Playing licensed samples

The production approach below is a set of techniques. The bundled sampler is a smaller instrument for timed parts. It never downloads a bank, extracts music from references or invents missing samples.

## Prepare a bank

Keep the high-resolution original. Index instrument, articulation, player, take, pitch in Hz, velocity layer, microphone, onset, steady region, release, loop boundaries and license. Measure the fundamental from the steady region and compare to the intended key. Octave names vary across packages. Find the audible attack in a waveform **and** by ear. Remove DC and clicks in a working copy. Match room and noise floor across dynamics without erasing the difference between soft and loud. Compare neighboring notes for timbre jumps.

## Run one part

Use a music cue with zero attack in the timeline (studio-clock.md). Example data below describes an isolated synthetic test tone. Replace it with original material. Times are integer samples at 48000 Hz. Keep bank WAVs under the score folder. Use mono or stereo PCM16. Supply a fresh destination.

```json
{
  "bank":[{"part":"reed-soft","file":"reed.wav","hz":220,"velocity":0.4,"attack":240}],
  "notes":[{"part":"reed-soft","cue":"breath","offset":120,"hz":222,"velocity":0.4,"length":9600,"release":960,"db":-12}]
}
```

`clideo studio sample timeline.json score.json reed-stem.wav` uses NumPy and PyAV. The output has the full timeline length. Set cue kind to music and ID to breath for this example. Offset shifts the audible target relative to that cue, preserving microtiming. The player chooses the closest velocity layer in 0..1, then the nearest pitch within an octave. Ties use bank order. Velocity selects timbre, db sets level. The player resamples to pitch, compensates the scaled attack, sustains for length, then applies a cosine-squared release. It caches repeated transpositions. Use close pitches to avoid formant shifts. Samples are limited to 30 seconds. Out-of-bounds notes, insufficient tails and clipping sums fail.

## Detailed performance beyond the bundled player

- **Wind and bowed lines.** Mark breath, slur, tongued re-entry and bow reversal. Keep the real first attack and last release. For legato join two steady regions near matching waveform phase, listen for beating in mono, and shape the dynamic over the phrase. Use matched dynamic recordings to change brightness with force.
- **Keys and plucked strings.** Choose the actual string and force. Damp the previous note on that string with a short release as the next starts. Preserve sympathetic ring on free strings. Alternate recorded takes deliberately for repetitions.
- **Percussion.** From authorized isolated performances measure tempo and grid phase, then onset offset and strength per subdivision. Separate low skin, mid attack and jingles when finding events. Transfer the measured offsets to the new tempo in order. Independent random jitter loses the player's phrasing.
- **Space.** Give every player a position relative to the same microphone pair. Set initial delay and early reflections by distance, then feed a shared licensed room impulse. Avoid adding a second room to wet samples. Print dry, early and late returns independently. Check the last return across picture cuts.
- **Repair.** Replace a bad cue within a bounded interval. Align phase, crossfade matched ambience, carry the previous room tail and verify that samples outside the allowed change window stayed identical before mastering. Save a listening excerpt around each seam.

The CLI handles timed sample playback. Legato joins, room modelling, orchestration and the final performance remain authored steps.
