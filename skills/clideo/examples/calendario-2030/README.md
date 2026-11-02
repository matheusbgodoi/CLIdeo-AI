# Example — "calendário 2030" (comparison reel, posted)

A robot animation made by Claude next to a horse made six months earlier, and the question of where this is going by 2027. Approved and posted by the author on 2026-11-02 after two rounds of notes (v1 → v3); the retention rules it produced are in `references/viral-split.md` §6.

![Ten moments of the reel](../../../../docs/images/calendario-2030.png)

Take: one 3.4-min 4K S-Log3 take (LUT applied in the cut), improvised, several retakes per line. Cut: 54.9 s, 13 blocks plus a 3 s gap after the hook.

| Cut time | Spoken (pt-BR) | On screen |
|---|---|---|
| 0.0–2.1 | "Olha a diferença entre essas duas animações aqui." | Speaker full frame, colour hook on "diferença" |
| 2.1–5.1 | — | **Both clips alone**: horse on top, robot below, VS; music enters |
| 5.1 | "Essa aqui do robô foi o Claude Fable 5.5 que fez." | Split: horse left, robot right (where he points); the robot takes the panel; badge "Claude Fable 5.5" |
| 8.7 | "Cara, eu não diria que foi uma IA de programação…" | Sketch `codigo`: a laptop types code that assembles a robot |
| 12.0 | "Ela tem história, … mudança de cenas, de câmera, tem som, tem roteiro, cara, tá muito bom isso." | Robot full screen, one scene per item cut on the word (clip audio on "som") |
| 17.9 | "Parece realmente que é um desenho animado." | Split: robot above the clouds; editorial |
| 19.7 | "E cara, essa animação do robô com o contraste desse cavalo é bizarro." | Split: horse left, robot right, VS on "cavalo" |
| 23.6 | "E esse cavalo aqui não é qualquer porcaria, tá?" | The horse alone, framed on its blurred copy |
| 26.1 | "Foi o Claude Sonnet 4.6 que fez…" | Split: horse + badge "Claude Sonnet 4.6" |
| 28.5 | "…e é do estado da arte." | `BrushTitle`: blurred frame, dry-brush strokes, "estado da arte" |
| 29.8 | "Era a melhor IA do mundo seis meses atrás." | Sketch `trofeu`: #1 trophy, globe, "6 meses atrás", dust and cobweb |
| 32.1 | "Vocês têm noção que essa evolução foi em seis meses?" | "6 meses atrás" (horse) over "agora" (robot); editorial |
| 35.1 | "A gente se acostumou muito com IAs de vídeo, tipo o Veo, ou IAs de imagem como o GPT Image ou o Google Nano Banana…" | Split: VÍDEO / IMAGEM columns with empty slots; official marks land on their names; grey on "só que" |
| 43.6 | "…com programação as IAs já estão conseguindo fazer isso e tá tendo resultados até melhores." | Sketch `resultados`: the code bar overtakes on "melhores" |
| 47.8 | "Eu ia falar como que vai ser as coisas em 2030, mas nem precisa disso. Daqui um ano, em 2027, como que as coisas vão estar, cara?" | Sketch `calendario`: 2030, pages flip back to 2027 on the word; CTA "em **2027**" |

What changed between versions, from the author's notes:
- **v1 → v2**: the hook's two animations play alone for 3 s; panels open with their content (no empty top waiting for the word); a drawn panel or b-roll on every line; brush title on "estado da arte"; sides swapped to match his pointing; the badge says "Claude Fable 5.5".
- **v2 → v3**: breaths trimmed at block heads and pauses shortened; the stalled "Veo… Sora…" line replaced by a cleaner retake spliced at a valley; story reordered so "seis meses" lands at 32 s, not 50 s; camera audio that clipped repaired (`adeclip`), phrases matched in loudness, breath-gated voice chain.

Files: `calendario-2030.tsx` (the composition; copy it to `src/clideo/projects/` and register it), `spec.json` (caption spec over `words_cut_v3.json`), `audio-plan.json` (Succession main title theme from the reveal, 12.2 LU under the voice; whooshes, pops, impacts, page flips). The four sketch panels: `examples/animated-broll/{codigo,trofeu,resultados,calendario}/`.
