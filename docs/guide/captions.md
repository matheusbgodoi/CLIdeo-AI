[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Captions and the post caption

![Caption track: hook, simple, editorial, CTA](../images/caption-track.png)


One caption track, four modes, every card on the same baseline: a colour **hook** opens the loop, **simple** captions carry the speech, **editorial** cards land the impact lines, and the **CTA** is always editorial. All of these are real renders of the engine (`clideo render`, black background), from [`examples/caption-gallery/`](../../skills/clideo/examples/caption-gallery).

<p align="center">
  <img src="../images/caption-hooks.gif" width="480" alt="Hooks animating: a violet glow keyword, a caps hook drawn as outline then filled, a red glow keyword, a giant serif word with swapping words">
</p>

**Hooks**: four styles (`glow`, `caps`, `serif`, `swap`) and six palettes (`violet`, `red`, `mint`, `gold`, `orange`, `white`), one palette per video.

![Hook styles and palettes](../images/caption-hooks.png)

**Editorial and CTA**: stacked typographic blocks with a serif accent, a hero word, or a brand `accentColor`.

![Editorial and CTA cards](../images/caption-editorial.png)

**Simple**: one clean line per idea, word-synced.

![Simple running captions](../images/caption-simple.png)

## Post caption

The reel ships with the text that goes under it. Instagram's own guidance is the frame — keywords in the caption text for search, at most five hashtags, no caption that "hacks" distribution — and the rest is editorial practice from a research dossier, kept apart from the facts: a first line that holds the promise when everything else is hidden, one action that actually exists, nothing the video does not show. `clideo post-caption` checks what a script can (2,200 characters, ≤ 5 topical tags, no `#viral`/`#fyp`, no Markdown, no reach promises, one CTA, the first line's length).

The caption of the posted "calendário 2030" reel:

```text
6 meses separam essas duas animações feitas pelo Claude.

O cavalo é do Claude Sonnet 4.6, que era o estado da arte. O robô é do Claude Fable 5.5, feito com programação, não com IA de vídeo: tem história, troca de cena e de câmera, som e roteiro.

Se em 6 meses foi isso, como vai estar em 2027? Me conta nos comentários.

#ClaudeAI #InteligenciaArtificial #Animacao #Programacao #Tecnologia
```

```
$ clideo post-caption post-caption.txt
391 chars (321 without hashtags), first line 56, 5 hashtags, CTA: comment, emojis 0
OK
```

How it is written (facts vs practice, the procedure, the rubric, evals): [`references/post-caption.md`](../../skills/clideo/references/post-caption.md).
