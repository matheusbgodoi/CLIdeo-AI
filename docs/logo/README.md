# CLIdeo AI logo

An SD card (the footage) with a pencil passing across it and drawing the cut, and an AI sparkle — drawn in code in the
**Spot Ink** style (`skills/clideo/references/spot-ink.md`): white paper, black ink that boils on twos, manga hatching
and focus lines, and one spot colour (a strong orange, `#FF5A1A`) painted under the line off register. Redrawn on
2026-11-04 at the user's request ("estilo ink, cartão SD e um lápis passando, laranja forte, fundo branco, bem sketch").

| File | Use |
|---|---|
| `banner.gif` | 1200×390, 3 s loop: the pencil passes and draws the cut — the README header |
| `banner.png` | 1600×520, a still of the banner (mid-pass) for places that do not play GIFs |
| `logo.png` | 1024×1024, rounded corners, transparent outside (avatar, social, icon) |
| `logo-256.png` | 256×256 of the same |

Source: `ink/clideo-logo.tsx`, a Remotion entry over the engine's Spot Ink kit (compositions `banner` and `logo`).
Re-render from the engine workspace (`$CLIDEO_ENGINE`, default `~/Developer/clideo-engine`):

```bash
cp docs/logo/ink/clideo-logo.tsx "$CLIDEO_ENGINE/src/spotink-dev/clideo-logo.tsx" && cd "$CLIDEO_ENGINE"
clideo render banner props.json banner.png --frame 40 --entry src/spotink-dev/clideo-logo.tsx
clideo render banner props.json banner.mp4 --crf 14 --entry src/spotink-dev/clideo-logo.tsx
ffmpeg -i banner.mp4 -vf "fps=20,scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=48:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" -loop 0 banner.gif
clideo render logo props.json logo.png --frame 10 --entry src/spotink-dev/clideo-logo.tsx
# then round the logo's corners (radius 200 px, transparent outside) and save logo-256.png
```

The wordmark uses the display face Akira (local, licensed; copied by `clideo setup` into `public/fonts-local/`).
The first logo (sketchbook style, 2026-11-02) is kept in `sketchbook-v1/` with its sources.
