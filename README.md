# crias-video

An agent skill for **Claude Code** and **Codex** that turns a raw talking-head take into a finished vertical reel:

- **understands the take** from its transcript (claims, hook candidates, payoff, CTA, restarts),
- **cuts** it to the best moments with measured, frame-accurate cut points,
- burns the **CRIAs caption track** — colour hook → clean running captions → editorial cards on impact lines → editorial CTA — inside the **Instagram Reels safe zones**,
- adds **motion-graphic overlays** that illustrate what is said (never over the face),
- mixes **audio** to −14 LUFS and **verifies** everything before handing the reel over.

The caption look comes from CRIAs Captions, a Premiere extension with 119 MOGRT templates. The engine is [OpenMontage](https://github.com/calesthio/OpenMontage), with a separate Remotion entry point (`src/crias/`) installed next to it. OpenMontage's own files are never modified.

## Install

Install the skill with the skills CLI:

```bash
npx skills add matheusbgodoi/crias-video-skill -g -y
```

Or use the bundled installer. It keeps one copy in `~/.agents/skills` and symlinks it into Claude Code and Codex:

```bash
npx github:matheusbgodoi/crias-video-skill install
```

Then prepare the engine once per machine. This step clones and sets up OpenMontage if it is missing, pins the Python extras, copies `src/crias/` and the local fonts, and type-checks:

```bash
npx github:matheusbgodoi/crias-video-skill setup        # or: node ~/.agents/skills/crias-video/scripts/setup.mjs
```

**Requirements:** git, ffmpeg, Node ≥ 18, and Python 3.12 (through `uv` or the system). The setup works on macOS and Linux.

**Optional licensed fonts:** Chamberi Display Bold Italic is the CRIAs accent face, and Redaction Italic is an alternative. Setup copies them when they exist on the machine. Without them, use `serifFont: "playfair"`, which is bundled.

Override the OpenMontage location with `--openmontage <dir>` or `OPENMONTAGE_DIR`. The default is `~/Developer/OpenMontage`.

## Use

Ask your agent in plain language:

```text
Edit ~/Movies/take-03.mp4 into a 30 s reel for Instagram, with the usual captions.
Put captions on this already-edited reel: ~/Downloads/final.mp4
Cut this 20-minute podcast into the 5 best clips.
Add motion graphics for the numbers he mentions in ~/Movies/vendas.mov
```

The agent stops twice for your approval. The first stop is the **edit plan**: cuts, caption plan, overlays and audio. The second is the **finished reel** with its QA numbers. More examples are in [docs/use-cases.md](docs/use-cases.md).

## The caption track

| Mode | When | Look |
|---|---|---|
| `hook` | Opening line | The keyword gets its own face and colour: `glow`, `caps`, `serif` or `swap` style |
| `simples` | Normal speech | One clean white bold line, just above the button rail |
| `editorial` | Impact lines | A stacked block with one bold hero word, small connectors and a Chamberi italic accent |
| `cta` | Call to action | Always editorial |

Every word enters on its spoken timestamp with a fade, a blur-to-sharp and a short rise. Cards hard-cut to the next idea, and a hook holds for at least 1.2 s after its keyword. The full grammar is in `skills/crias-video/references/captions.md`.

## Safe zones (Instagram Reels, 1080×1920)

The top 420 px and the bottom 420 px are dead. The right button rail is also dead: x > 840 from y = 1100 down. Captions and overlays are placed by the engine. A QA render (`"showSafeZones": true`) paints the dead zones red.

## Repository layout

```
skills/crias-video/
  SKILL.md                 entry point (rules, workflow, commands, reference map)
  references/              workflow, cutting, captions, safe-zones, motion-overlays, audio, qa, engine, sources
  engine/remotion/crias/   Remotion entry copied into OpenMontage (caption track, hook cards, safe slots)
  templates/               ReelWithOverlays.tsx (per-reel overlay composition)
  scripts/                 setup.mjs, make-plan.mjs, check-plan.mjs, finalize.sh, contact-sheet.sh
  examples/spec.json       caption spec example
bin/crias-video.mjs        npx installer (install | setup | uninstall)
docs/use-cases.md
```

## Credits

- **Caption look:** CRIAs Captions.
- **Engine:** OpenMontage (AGPL-3.0). It is installed separately and not vendored.
- **Motion rules** are distilled from iart-ai/motion-skills (MIT) and from the motion-lab and motion-designer skills. Provenance and resolved conflicts are listed in `skills/crias-video/references/sources.md`.

## License

MIT for this repository's code and docs. Third-party tools keep their own licenses.
