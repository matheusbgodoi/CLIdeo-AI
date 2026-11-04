[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Captions and post captions

![Caption track: hook, simple, editorial, CTA](../images/caption-track.png)


New narrated viral shorts use an [independent complementary headline](edit-intent.md) beside faithful speech captions. The gallery below shows the existing caption modes, including the legacy/verbatim spoken-hook treatment.

One spoken-caption track, four modes, every card on the same baseline: a colour **hook** opens the loop, **simple** captions carry the speech, **editorial** cards land the impact lines, and the **CTA** is always editorial. All of these are real renders of the engine (`clideo render`, black background), from [`examples/caption-gallery/`](../../skills/clideo/examples/caption-gallery).

<p align="center">
  <img src="../images/caption-hooks.gif" width="480" alt="Hooks animating: a violet glow keyword, a caps hook drawn as outline then filled, a red glow keyword, a giant serif word with swapping words">
</p>

**Hooks**: four styles (`glow`, `caps`, `serif`, `swap`) and six palettes (`violet`, `red`, `mint`, `gold`, `orange`, `white`), one palette per video.

![Hook styles and palettes](../images/caption-hooks.png)

**Editorial and CTA**: stacked typographic blocks with a serif accent, a hero word, or a brand `accentColor`.

![Editorial and CTA cards](../images/caption-editorial.png)

**Simple**: one clean line per idea, word-synced.

![Simple running captions](../images/caption-simple.png)

## Post captions for Instagram and TikTok

The video ships with the text that goes under it, written for the platform it was edited for: a Reels edit gets an
Instagram caption, a TikTok edit a TikTok caption, an `all-platforms` edit one of each — never the same text pasted
twice. Each platform's own statements are the frame and are kept apart from editorial practice: a first line that
holds the promise, one action that actually exists there, nothing the video does not show.

| | Instagram Reels | TikTok |
|---|---|---|
| Discovery | Reels feed + search over the caption text | For You (watch behaviour) + Search (the caption names the subject the way people type it) |
| Hashtags | ≤ 5 — a platform limit | 2–5 relevant — an editorial default, not a TikTok rule; `#fyp` gets no privilege (TikTok's own words) |
| Comment → DM | allowed when the automation is live | only when it exists and was tested on TikTok |
| Checker | `clideo post-caption FILE` | `clideo post-caption FILE --platform tiktok --search "TERM"` |

The caption of the posted "calendário 2030" reel (Instagram):

```text
6 meses separam essas duas animações feitas pelo Claude.

O cavalo é do Claude Sonnet 4.6, que era o estado da arte. O robô é do Claude Fable 5.5, feito com programação, não com IA de vídeo: tem história, troca de cena e de câmera, som e roteiro.

Se em 6 meses foi isso, como vai estar em 2027? Me conta nos comentários.

#ClaudeAI #InteligenciaArtificial #Animacao #Programacao #Tecnologia
```
<sub>(6 months separate these two animations made by Claude… how will it be in 2027? Tell me in the comments.)</sub>

The "5 repos" reel on TikTok, written for search (one of three goal-specific versions in
[`examples/five-repos/`](../../skills/clideo/examples/five-repos)):

```text
5 repositórios do GitHub que deixam o Claude Code mais útil.

Tem skill que tira a cara de IA genérica do design, scraping com manual de captcha, edição de vídeo, segurança oficial da Cloudflare e a legislação brasileira em markdown.

Qual você instalaria primeiro?

#GitHub #ClaudeCode #OpenSource #DevBrasil
```
<sub>(5 GitHub repos that make Claude Code more useful: de-slop design, scraping with CAPTCHA manuals, video editing, Cloudflare's official security, Brazilian law in Markdown. Which would you install first?)</sub>

```
$ clideo post-caption post-caption-tiktok-search.txt --platform tiktok --search "repositórios do GitHub"
tiktok: 309 chars (265 without hashtags), first line 60, 4 hashtags, CTA: comment, emojis 0
OK
```

How they are written — the shared method and routing, then each platform's facts, hooks, search, hashtags, CTAs,
rubric and evals: [`post-caption.md`](../../skills/clideo/references/post-caption.md),
[`post-caption-instagram.md`](../../skills/clideo/references/post-caption-instagram.md),
[`post-caption-tiktok.md`](../../skills/clideo/references/post-caption-tiktok.md),
[`post-caption-tiktok-evals.md`](../../skills/clideo/references/post-caption-tiktok-evals.md).
