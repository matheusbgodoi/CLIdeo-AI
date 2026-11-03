# Example — the eight drawing styles as split-screen b-roll

`styles-reel.tsx` puts each style's demo in the split panel of a real take (the "calendário 2030" cut): paper looks
as a taped sheet over the blurred room (`PaperCard`), dark looks as a full panel band, one style per 3.5 s.

Rebuild:
```bash
# 1. render each style's demo (≈ 8 s each)
for s in sketchbook crosshatch cut-paper riso math pixel isometric; do
  cp -R <skill-dir>/animate/styles/$s/demo pieces/$s && clideo animate build pieces/$s && clideo animate export pieces/$s --no-captions
done   # isometric dark: copy styles/isometric/demo and demo-dark side by side (demo-dark reuses ../demo/src)
# 2. crop the middle band to the panel's 1230×600 and place it under public/clideo/styles-reel/<style>.mp4
ffmpeg -i pieces/<style>/renders/final.mp4 -vf "crop=1080:527:0:700,scale=1230:600,fps=30" -an public/clideo/styles-reel/<style>.mp4
# 3. register styles-reel.tsx in src/clideo/projects/index.ts and render (plan: {"blocks": [], "durationInSeconds": 28, "fps": 30})
clideo render styles-reel plan.json styles-reel.mp4 --muted --timeout=240000 --concurrency=4
```
A real reel draws its own panels for its lines (`references/animated-broll.md`); the demos here only show each look in place.
