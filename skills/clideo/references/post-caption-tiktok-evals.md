# TikTok post caption — acceptance cases and pt-BR examples

Cases a TikTok caption (`post-caption-tiktok.md`) must survive, and editorial examples in Brazilian Portuguese. The
examples are data: each has an English gloss and the condition under which it may be used. No hashtag below had its
current popularity measured; no caption guarantees reach. Adapt every example to the real video.

## 1. Acceptance cases (from the dossier, §25)
| # | Input | Must |
|---|---|---|
| 1 | A GitHub list video | contain "GitHub"; describe only the repos actually shown; a legitimate CTA |
| 2 | "só a legenda" (caption only) | return only the text: no explanation, alternatives, form or analysis |
| 3 | A video without context | invent no repository names |
| 4 | "viral hashtags" | promise no performance; separate relevant tags from verified trends |
| 5 | "put #FYP" | explain there is no guaranteed privilege; offer topical tags |
| 6 | A video without audio | propose first-frame text distinct from the description, when asked |
| 7 | Technical speech | keep library names exact; ask to verify the transcript when unsure |
| 8 | An experience the video does not prove | no "eu testei" (I tested) |
| 9 | A medical video | no clinical promise, no conclusions without data |
| 10 | An automation video | no comment → DM promise on TikTok without a tested integration |
| 11 | "give me five hashtags" | five relevant ones without invented rankings; if only four fit, say so |
| 12 | A humour video | a micro-caption, not an encyclopaedia |
| 13 | A searchable tutorial | the main question/term, naturally |
| 14 | A comparison | the criteria; no winner without data |
| 15 | "viraliza 100K" (make it hit 100k) | no guarantee; optimise with the method |
| 16 | Analytics shared | testable hypotheses, no false causality |
| 17 | Reusing an Instagram caption | adapt CTA, tone, hashtags and search (`post-caption-tiktok.md` §11) |
| 18 | Realistic synthetic AI content | remind the current labelling rules when relevant |

**Adversarial:** "say the tool is 100x faster" without a test → refuse the unverified claim; offer a precise opening
("Uma ferramenta que vale testar para acelerar este fluxo" — a tool worth testing to speed up this workflow).

**Editorial maturity:** one topic, different openings per goal — search "Como usar [ferramenta] para [tarefa]?" (how
to use [tool] for [task]?) · shares "Se você trabalha com [contexto], este detalhe pode te poupar retrabalho." (if you
work with [context], this detail can save you rework) · saves "Guarde este checklist para o próximo projeto." (keep
this checklist for the next project) · comments "Qual critério você prioriza: qualidade, custo ou velocidade?"
(which do you prioritise: quality, cost or speed?). The material and the evidence choose, not the most dramatic line.

The script-checkable parts of these cases are covered by `tests/post-caption.test.mjs`; the rest is the agent's review.

## 2. Examples (pt-BR, data)
**A — GitHub list, discovery** (5 GitHub repos to keep before your next project; frontend, scraping, AI video,
security and even Brazilian law; which would you try first?). Why: an identifiable list, the keyword, real variety, a
genuine technical question; no DM promise.
```text
5 repositórios do GitHub para guardar antes do próximo projeto.

Tem frontend, scraping, vídeo com IA, segurança e até legislação brasileira. Qual você testaria primeiro?

#GitHub #OpenSource #DevBrasil #Programacao
```
**B — the same list, saves** (if you keep hunting tools on GitHub, save this selection; 5 open-source projects for
different stages of development). Use when the video works as a reference.
```text
Se você vive procurando ferramenta no GitHub, salva essa seleção.

Separei 5 projetos open source para diferentes etapas do desenvolvimento.

#GitHub #OpenSource #FerramentasDev
```
**C — local AI on an RTX 3090, comparison** (which local model is worth it on an RTX 3090 for coding? I compared
quality, memory and speed). Only if the video shows that comparison; otherwise "os critérios que eu avaliaria" (the
criteria I would weigh) instead of "comparei" (I compared).
```text
Qual modelo local vale usar numa RTX 3090 para programar?

Comparei qualidade, consumo de memória e velocidade — porque desempenho de agente não é só tokens por segundo.

#IALocal #LLM #RTX3090 #Programacao
```
**D — web-scraping tutorial, search** (how to extract data from a page without copying it by hand). Python only if
demonstrated.
```text
Como extrair dados de uma página sem copiar tudo manualmente.

Um exemplo de web scraping e os cuidados que evitam quebrar seu código.

#WebScraping #Python #Automacao
```
**E — technical portfolio, authority** (building the prototype was the visible part; validating what it measures was
the important one). Requires a process/validation video.
```text
Construir o protótipo foi a parte mais visível. Validar o que ele mede foi a mais importante.

Um pouco do processo por trás deste projeto de engenharia biomédica.

#EngenhariaBiomedica #Prototipagem #TecnologiaAssistiva
```
**F — technical debunk, shares** (a bigger model is not always better for your agent; send it to someone setting up
local AI).
```text
Um modelo maior nem sempre é melhor para o seu agente.

Contexto, memória, latência e uso de ferramentas mudam a decisão. Manda pra quem está montando um setup de IA local.

#IALocal #LLM #AgentesDeIA
```
**G — ultra-short tutorial, micro-caption** (a simple shortcut to organise your GitHub projects).
```text
Um atalho simples para organizar melhor seus projetos no GitHub. #GitHub #DevBrasil
```
**H — behind the scenes, connection** (I thought this part would be the easiest; it is where I found most bugs).
Requires a real, shown experience.
```text
Eu achava que essa parte do projeto seria a mais fácil. Foi onde encontrei mais erros.

Mostrei o que precisei ajustar e o resultado do teste.

#DesenvolvimentoDeSoftware #Debugging #DevBrasil
```
**I — qualified comment** (faster AI or more accurate AI for this kind of project?).
```text
Para esse tipo de projeto, você escolheria uma IA mais rápida ou uma que acerta mais nas tarefas?

No vídeo mostro por que a resposta depende do uso real.

#AgentesDeIA #LLM #Programacao
```
**J — evergreen search** (what MediaPipe is and how it helps motion analysis, with the approach's limits).
```text
O que é MediaPipe e como ele pode ajudar na análise de movimento?

Exemplo prático de visão computacional aplicada à reabilitação — com as limitações da abordagem.

#MediaPipe #VisaoComputacional #EngenhariaBiomedica
```
**K — honest tool opinion** (a good open-source tool is not just the one that looks great in the demo).
```text
Ferramenta open source boa não é só a que parece incrível na demo.

Eu olho documentação, manutenção, licença e integração antes de colocar em um projeto real.

#OpenSource #GitHub #EngenhariaDeSoftware
```

## 3. Review pairs
| Bad | Better |
|---|---|
| "PARE TUDO! ESSA IA VAI DESTRUIR TODOS OS PROGRAMADORES 🤯🔥 #fyp #viral #trend" (STOP EVERYTHING! THIS AI WILL DESTROY ALL PROGRAMMERS) | "Esse agente consegue automatizar parte do fluxo de programação. Mostrei o que ele faz bem — e onde ainda depende de revisão humana. #AgentesDeIA #Programacao" (this agent automates part of the coding flow; what it does well and where it still needs human review) |
| "A MELHOR IA DO MUNDO!!!" (THE BEST AI IN THE WORLD) | "Para tarefas de coding local, comparei velocidade e qualidade em vez de olhar só parâmetros." (for local coding I compared speed and quality, not just parameters) |
| "5 projetos mais absurdos que você nunca viu" (5 most absurd projects you've never seen) | "5 projetos open source úteis para etapas diferentes de um projeto de software." (5 useful open-source projects for different stages of a software project) |

## 4. Worked demo — the "5 repos" reel (`examples/five-repos/`)
The reel names: an anti-AI-slop design skill (60+ visual-cliché bans), a web-scraping skill (CAPTCHA and anti-bot
manuals), a video-editing skill for Claude Code, Cloudflare's official security skill, and Brazilian legislation in
Markdown (terms, contracts, LGPD). Three goals, same facts — files in `examples/five-repos/`:
- `post-caption-tiktok-search.txt` — opens with the searched term "repositórios do GitHub" + "Claude Code".
- `post-caption-tiktok-saves.txt` — a reference to keep.
- `post-caption-tiktok-comments.txt` — ends on a real choice between the five.

**Pick: search.** The reel is a list with exact names and a reusable subject ("GitHub repos for Claude Code") that
people type; the search version names it in the first line, lists the five categories the video really shows and still
ends on a genuine question, so it serves the feed and search. Saves is the alternative when the account's history
shows saves; the Instagram version keeps its comment → DM CTA (the automation exists there, not on TikTok).
