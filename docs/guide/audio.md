[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Audio: voice, music, noise, SFX and other languages


## Cut, voice and music

Measured on the example reel's real audio: where the raw take was cut, how even the voice gets, and how the music sat under the speech. That reel still ducked its music. Since then the bed stays at one constant level under the voice, about 15 LU below it.

![Cut on measured silences, voice leveling before and after, the older ducked music bed](../images/cut-and-audio.png)

## Noise reduction
`clideo denoise take.mp4 take-clean.mp4` removes room noise, hiss and hum with DeepFilterNet3, locally (≈ 6 s for a 3.5 min take on an M-series Mac). Gentle by default (12 dB) so the room still sounds like a room; a recording through a noise-cancelling mic usually needs nothing or the default.

![Spectrogram of the same 7 s of speech with room noise, before and after](../images/denoise.jpg)

<sub>Measured on the author's take with pink noise added: noise in the pauses −39.9 → −57.6 dB at 24 dB strength, speech level −1.1 dB. On the clean take at the default 12 dB: −10.7 dB of room noise, speech −0.3 dB.</sub>

## The same reel in another language
`clideo dub` keeps the edit and swaps the voice: phrases are timed from the transcript, the agent translates each one to fit its slot, a voice reads it (ElevenLabs, a local engine or macOS), each line is fitted (tempo 0.9–1.12×, then neighbouring silence), the original music and effects stay, and captions are rebuilt in the new language.

| t (s) | Spoken (pt-BR) | Dub (en) |
|---|---|---|
| 0.0 | Olha a diferença entre essas duas animações aqui. | Look at these two animations side by side. |
| 5.3 | Essa aqui do robô foi o Claude Fable 5.5 que fez. | This robot one was made by Claude Fable 5.5. |
| 29.8 | Era a melhor IA do mundo seis meses atrás. | World's best AI six months ago. |
| 52.1 | Daqui um ano, em 2027, como que as coisas vão estar, cara? | In a year, in 2027, where will we be? |

<sub>The calendário 2030 reel in English: 15 phrases, 2 needed a tempo change (max 1.12×), none too long; final mix −14.0 LUFS.</sub>

## Sound on the frame, measured

![Seven frames of the PC film joined to their sounds on a spectrogram and a waveform, with the loudness before and after mastering](../images/sound-on-frames.jpg)

Fifteen ElevenLabs effects, placed by `mix_sfx.py` of the [example](../../skills/clideo/examples/blender-broll/README.md) and mastered by `clideo finalize`: −16.3 LUFS and −0.9 dBTP before, −14.5 LUFS and −3.5 dBTP after. The hits marked "attack" start within 4 ms of their planned time. [Hear the film](../videos/blender-broll-with-sound.mp4).

## Generate the missing sounds

[ElevenLabs](https://elevenlabs.io) is the recommended generator. It needs your own key and spends credits, so print the estimate first. With several takes the cleanest is kept by measurement, and each sound is trimmed to its attack.

```bash
clideo sfx gen "heavy glass door closing softly, close, dry, no music" glass.wav --dur 1.2 --takes 2 --dry-run
```

How the agent writes the prompts, places and checks the sounds: [`sfx-design.md`](../../skills/clideo/references/sfx-design.md). Without a key use your own library, or the local `clideo sfx whoosh|impact|pop`.

## Sound effects from your own library

Point Clideo at your SFX folders once; it measures and tags every file (category, length, attack, brightness, where
the onset and the loudest moment are) into a private catalogue. Licensed packs stay where they are — nothing is copied
into a repo. Missing sounds can be generated (ElevenLabs sound generation) or synthesized (`clideo sfx`).

```bash
clideo sfxlib index "~/Audio/SFX" "~/Library/.../CRIAs Captions/sfxs"
clideo sfxlib find "whoosh short"
```

An audio-plan entry names a sound and the **picture time** it belongs to; the mixer shifts it so its onset, peak
(whooshes) or end (risers into a drop) lands there, and levels its loudest moment:

```json
{"sfx": "whoosh-04", "atS": 4.33, "peakDb": -10}
{"category": "riser", "atS": 8.0, "align": "end", "peakDb": -14}
```

![Eight frames of a painted animation with the sound placed on each event: whoosh on the iris, swoosh and pop on the falling star, a ding on the idea, a big swoosh on the smear transition, a chime, a sparkle, a pop on the hearts](../images/sfx-on-events.jpg)
<p align="center"><sub>Sound added to the 11 s silent demo of ClaudeAnimationBase (MIT, John Heibel): 21 cues — 16 from the user's library, 5 from four generated sounds — each on its event. Listen: <a href="../videos/sfx-on-animation.mp4">sfx-on-animation.mp4</a>. Agent reference: <a href="../../skills/clideo/references/sfx.md"><code>sfx.md</code></a>.</sub></p>
