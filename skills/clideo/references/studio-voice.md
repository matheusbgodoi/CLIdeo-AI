# Dialogue, direction and lip sync

## Performance

Use the recorded performance when it carries the story. For authorized synthesis see create-voice.md. Use a licensed, consented cast, preserve the project's accepted voices and never infer consent to impersonate a real speaker. Keep provider IDs and voice samples private. For presenter work keep first-person speech in the original take.

Build a per-line sheet with speaker, listener, objective, preceding stimulus, subtext, stress, accepted pronunciation, breath and available time. Audition contrasts on the same difficult short line. Try an intimate version and one projected across the room. Judge blind in the neighboring lines. Check names, accent, exact words, pace, voice identity, emotional transition, clean edges, noise and clipped breaths. Preserve dry takes, selected IDs, alternate syllables, nonverbal reactions and the approved cut. A synthesis engine's timecodes are candidates.

## Lip sync in two commands
"Sync the mouth" is enough. With the placed, dry voice and its script:

```bash
clideo create align voice.wav script.txt words.json --lang pt
clideo lips words.json lips.json --audio voice.wav --fps 24 --lang pt    # pt or en
clideo lips apply face.blend Face lips.json face_lips.blend [--map map.json] [--start 1]
```

`clideo lips` reads each word by rule as Brazilian Portuguese (nasal vowels, lh, nh, rr, ç, the sounds of x, final o and e, ti and di) or approximate English, gives stressed syllables more time, moves edges and p, b, m onto the dips of the recording, and writes one set of weights per frame. The mouth prepares 1.25 frames early (`--lead`), consonants that do not need the lips borrow the vowel around them, and p, b and m are shut for at least one frame. It exits with an error when a closure is missed; `clideo lips check lips.json` repeats that after an edit by hand.

- **Another reading.** Names and foreign words: put `"say"` beside the word in `words.json`, spelled the way it sounds (`{"w": "Nike", "say": "naique", ...}`). `unread` lists words it could not say.
- **3D.** `weights` uses the ARKit names (`jawOpen`, `mouthClose`, `mouthPucker`, ...). `apply` finds equal names, also `mouthSmile_L`. For other rigs write a map: `{"jawOpen": "Mouth Open", "mouthClose": [{"key": "Lips Together", "scale": 0.9}]}`. It works on a copy, needs the scene's own frame rate and leaves cheeks, brows and eyes to you.
- **2D.** `shapes` has one letter per frame: A closed, B teeth, C open, D wide open, E half round, F small round, G lip on teeth, H tongue, X rest. No drawing lasts a single frame except closures. Hold drawings on twos by hand if the style wants it, and keep the A and G frames.
- **Limits.** Rules do not know dialect, laughter, breath or a word said against its spelling. The word times decide most of the result: check them first. For a close-up go on with the steps below. The result still needs eyes on it at speed.

## Align on the placed clock

1. Assemble edited dry dialogue with real gaps and room on a separate track. Track cut-in sample, trim, any stretch and placement for every take. Re-align after retiming. `clideo create align placed.wav script.txt words.json --lang pt` gives script-word candidates. Review interpolated words against audio. Align captions independently of facial anticipation.
2. For hero lines make a pronunciation dictionary of the actual speech, including reductions, stress, syllable boundaries, breaths and laughs. Use a language-matched forced aligner such as Montreal Forced Aligner on isolated dialogue. Check a second phone clock, such as a wav2vec2 alignment constrained to the same phone sequence via Viterbi. Compare boundaries to waveform and spectrogram. Inspect disagreements around 90 ms or larger first (production triage heuristic). Inspect every important closure even when both agree.
3. Convert sample times to display frames once, from the project origin. Anchor plosive closures and sibilance to audible edges. Group phones by syllable. For Portuguese, close for /p b m/, bring lower lip toward upper teeth for /f v/, round for /o u/ and separate open and nasal vowel shapes. Preserve word-specific reductions. Try preparing the shape one or two frames early at 24 fps (heuristic). Keep the closure through the stop, then release. Avoid a new full mouth pose per letter.
4. For 2D draw and register the visible extremes. For 3D use the neutral Faceit map and, when available, solve the dry voice through Audio2Face-3D. Map range and sign on a calibration row. Keep jaw, lip seal, cheek, brow and eye controls independent. Blend against the emotional pose. Check teeth and tongue from the hero lens and profile. Fix a visible molar or gum in the rig. Do not hide it by removing an entire facial surface.
5. Review muted for acting, audio-only for speech, then together at speed. Scrub closures and speaker changes with neighboring frames. Check tongue, teeth, nostrils, corners and the effect of drawing holds. Inspect the final mux for constant offset and accumulating drift. Keep subtitles verbatim and timed to the audible line.
