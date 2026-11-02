# Caption gallery

Render props (the output of `clideo plan`, edited by hand) for every caption look on a black background — the images in the repository README (`docs/images/caption-hooks.png`, `caption-editorial.png`, `caption-simple.png`, `caption-hooks.gif`). Copy a block's `style` / `palette` / `accentColor` / `emphasis` into a spec to get the same look.

| File | Shows |
|---|---|
| `hooks.json` | the four hook styles (`glow`, `caps`, `serif`, `swap`) and all six palettes (`violet`, `red`, `mint`, `gold`, `orange`, `white`) |
| `editorial.json` | editorial with a serif accent, with `accentColor`, with a hero word; `cta` with and without an accent |
| `simple.json` | running captions split on meaning |

```bash
clideo check examples/caption-gallery/hooks.json      # the card timeline
clideo render CaptionTrackVideo examples/caption-gallery/hooks.json hooks.mp4 --muted
```
The text is Brazilian Portuguese test copy (captions keep the spoken language): "Ninguém te conta esse segredo." ("Nobody tells you this secret."), "Últimas vagas dessa nova turma." ("Last spots in this new class."), "Isso muda tudo." ("This changes everything.").
