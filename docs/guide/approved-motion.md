[← CLIdeo AI](../../README.md) · [CLI guide](cli.md)

# Approved motion that serves the edit

CLIdeo can choose a visual treatment from what the video is saying. A question can become a search field; an explanation can reveal supplied answers; a viewer's question can appear as a comment before the response. The agent records the reason and timing in the edit plan. A plain speaker shot, the existing b-roll or no extra effect can be the better choice.

Eight reviewed selections are available: five original procedural scene styles (`search-answer`, `search-bar`, `neon-check`, `social-comments`, `text-entrance`), a private grunge shutter clip, an organic UI button sound, and a keyboard sound. The procedural scenes are adaptations of approved references, not an After Effects project converter or a promise of identical output. Other Envato examples remain review material until selected.

```bash
clideo motion list
clideo motion list --intent search
clideo motion render search.json search.mp4 --check
clideo motion render search.json search.mp4
clideo motion cues search.events.json --out search-cues.json
```

For example, `search.json` can contain an illustrative query and explicitly supplied answers:

```json
{
  "effect": "search-answer",
  "query": "como organizar meus arquivos?",
  "results": [{"title": "Use nomes claros", "detail": "Data e descrição"}],
  "duration": 6
}
```

This means “how to organize my files?” and suggests clear names. It is an illustration, not a claimed live search. Scene output is a silent, opaque MP4 plus a frame-derived event file. Compose it as a cover or a deliberately framed panel under the normal captions; it is not a transparent overlay. The safe slot, face position and reading time still need verification in the actual reel. Cue output is a raw array to merge into the existing audio plan's `sfx` field.

Private assets are resolved by exact source hash. `clideo motion import ID SOURCE` caches the approved file outside the repository; `clideo motion resolve ID` finds it or reports the missing asset. This applies only to `grunge-shutter`, `ui-click` and `keyboard`. Existing matching SFX entries are reused where available. The shutter was approved visually in a silent audition: mute its embedded source audio. Commercial media and fonts are not bundled with the code.

[Packaged examples](../../skills/clideo/examples/approved-motion/) provide one spec for each procedural effect.

The [agent reference](../../skills/clideo/references/approved-motion.md) contains the selection table, examples, complete spec, audio rules, approval provenance and lessons from the larger archive. The [edit workflow](../../skills/clideo/references/workflow.md) places selection after understanding the take and before rendering assets; its viral split-screen default, early hook answer, fixed caption baseline and final QA remain intact. [Create mode](../../skills/clideo/references/create.md) chooses effects in its script's beat map, aligning them to narration when present or deliberate visual/music beats in a sound-only film.
