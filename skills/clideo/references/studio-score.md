# Original score · brief, theme, players, master

`clideo score` plays a score you write as JSON with recorded instruments, seats them in one room, and prints stems, a mix, a master and a report. The composition is yours: no melody, recording or style of a named work goes into it. Generated bed: `create-music.md`. Licensed track: `audio.md`.

## From one line to a master
"Make an original track for this" is enough. Do not ask for keys or instruments.

1. **Brief.** Length, the feeling at the start and at the end, the one second that matters, where people speak. Take them from the cut. Without a picture: 30 s, three to eight players, one peak at about 60 percent.
2. **Theme.** One bar a person could hum after two hearings: a rhythm with one long note, one leap, then steps back. Everything else comes from it.
3. **Form.** Alone, changed, together, remembered. Change one thing at a time: player, register, direction, speed, harmony.
4. **Score.** Read `score-format.md`, start from `examples/score/score.json`, then `clideo score check score.json` until it reads clean.
5. **Render.** `clideo score render score.json out/`: seconds for a short piece. Missing instruments are fetched (CC0). `clideo score bank list` shows them, `studio-sampler.md` explains them and your own.
6. **Judge.** Read `out/report.json` (`score-format.md`, last section) and listen, or let a model that hears audio compare two versions blind. Rewrite notes before touching levels. If nobody could listen, say so: numbers find wrong notes, holes, clicks and buried parts, not a dull tune.
7. **Place.** Deliver `master.wav`, or put it under a voice.

## With voice and effects
In the plan of `clideo mix` (`audio.md`): `"music": {"path": "out/master.wav", "bedLuUnderVoice": 14, "fadeInS": 0.01, "fadeOutS": 0.05}`. The bed stays constant. Give the lines to the score as `speech` windows, so the players step back by themselves, and never duck on top. If one instrument fights a voice, lower that stem or rewrite its bar. Then `clideo finalize`.

## Film
Spot with the director first: entry, exit, what changes, hard hits, silences, where the tail goes. Mark each event **follow**, **counterpoint** or **leave alone**. Keep one idea per story and withhold its last note until the character has earned it. After a recut change `hits` and `sections` and render again. Cues on a film clock: `studio-clock.md`. Keep score, instrument list, rights and seed with the project.
