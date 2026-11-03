# Example — Morph UI · Mono and · Flood

Two films in the Morph UI style (`references/morph-ui.md`): one element morphing through app states, driven by a cursor,
on a beat grid, looping.

| File | Variant | What it shows |
|---|---|---|
| `morph-mono.tsx` | Mono — clean, warm grey, black and white, Geist | button → loader → check → dynamic island → music player (play/pause morph) → scrub → volume slider that stretches past max → toggle on the beat → liquid tab indicator → chart that draws itself with a tooltip → ⌘K, type to filter, enter → toast → back to the button (7 bars, 125 BPM) |
| `morph-flood.tsx` + `morph-flood-script.ts` | Flood — full, colourful, animated | Keymatic's real flow, "Do comentário ao Direct" ("from the comment to the Direct"): a comment "QUERO", the keyword typed and turned into a chip, "Responder no Direct" switched on, the Direct message with its button, up to 3 buttons, a carousel dragged in the Direct, the automation activating, notifications (8 bars, 125 BPM). Props: `variant: "flood"` or `"mono"`, `startBeat` (open the loop on a morph) |

Render (in the engine workspace):
```bash
cp morph-mono.tsx $CLIDEO_ENGINE/src/clideo/projects/              # and register it in projects/index.ts
echo '{"blocks": [], "durationInSeconds": 13.44, "fps": 240}' > plan.json
clideo render morph-mono plan.json raw.mp4 --muted --crf=12 --concurrency=8
ffmpeg -i raw.mp4 -vf "tmix=frames=4:weights='1 1 1 1',fps=60" -c:v libx264 -crf 14 -pix_fmt yuv420p morph-mono.mp4
```
Flood: `"durationInSeconds": 15.36`, optional `"variant": "mono"` and `"startBeat": 29.4`. The music used for the
approved renders (Mixkit "Disco Ain't Old School", 125 BPM, started at the downbeat 20.135 s) is not shipped.
