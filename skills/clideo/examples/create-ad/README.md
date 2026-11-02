# Example — a 34 s product ad from a brief (create mode)

Keymatic ("Comentou. Recebeu."), approved by the author on 2026-11-02 after three review rounds. Brand assets,
app captures, device models and the narration belong to that project and are not in this repo; this folder keeps
the beat map, the decisions and the fit script so the method can be repeated.

Brief (the author's words, translated): *"show the product: a phone spinning, a MacBook, it opens on the computer,
then the phone, someone comments, the message arrives — eased, snappy, animated balloons and notifications —
a complete 30 s Instagram ad."*

## Beat map (Instagram narrated cut, times from the retimed take)
| t (s) | Narration (pt-BR) | Picture |
|---|---|---|
| 0.0–3.9 | "Seu post bombou e choveu QUERO nos comentários?" | Phone spins in and lands; comment cards with a keyword rain around it and settle on springs |
| 3.9–7.2 | "Responder um por um come o seu dia." | Phone whips aside, the laptop slides in, the lid opens on the real app |
| 7.2–17.2 | "Na Keymatic, você define a palavra, escolhe o post e escreve a mensagem com o link. Uma vez só. Pronto." | The screen lifts off as a flat browser card: keyword typed → post picked → DM written, link button added, URL typed → the DM preview held → summary → Save → "Live"; a step row with one progress line; the card returns into the laptop |
| 17.2–22.5 | "Agora quem comenta QUERO recebe o link no Direct, sozinho." | The keyword flies on one drawn line to the phone; a comment is posted; the notification lands with two thin rings; the DM opens with its button |
| 22.5–25.8 | "E todo mundo que comentar também, enquanto você cria." | Three more commenters, each gets a "Link sent" check; both devices show the app |
| 25.8–28.9 | "Comece de graça, sem cartão de crédito." | Type beat: "Comece de graça." + a "✓ Sem cartão de crédito" pill over the blurred devices |
| 28.9–33.8 | "Comente KEY que eu te mando o link no Direct." | End card: logo, "Comente KEY" with an underline drawn on the spoken word |

Other channels share 0–25.8 s and change only the last sentence: YouTube/Shorts say the URL, the site says
"Crie sua automação agora".

## What each review round changed
| Round | The author's notes | Change |
|---|---|---|
| 1 → 2 | The screen detaches from the phone; the app, iOS and Instagram screens are not faithful; devices not realistic; looser motion; a different voice; no music | Real device models with screens as textures; the real app captured from a production build against a mock; the approved Instagram demo on the phone; native pt-BR voice; generated music |
| 2 → 2b | A screen flashes back; a strange white fade; identical profile photos; the "link sent" badge too far; the config looks Mac-only | Monotonic state schedule; no veils; one fictional face per commenter; badge tied to its balloon; the app also on the phone at the end |
| 2b → 3 | Use a natural ElevenLabs voice; the free/no-card line was cut ("very important"); cleaner motion graphics — the sketches during the config looked bad; the config screens were wrong and too fast; 32–40 s is fine; music lower and constant | ElevenLabs v4 voice; the offer line back with its own beat; scribbles replaced by kinetic type and one-weight lines; the walkthrough rebuilt as the flat card (≥ ~1.5 s per step, real order); the voice fitted by silence in its own pauses; constant bed 16 LU under the voice |
| 3 (16:9) | The Mac screen was cropped too tight on the wide formats | Bigger card on 16:9, zoomed out to show the same page height as the vertical cut (`AppCard` `cover`) |

## Numbers (delivered files)
Reels 1080×1920 · YouTube/site 1920×1080 · 60 fps (rendered at 240 fps, 4-frame motion blur) · 32.7–34.0 s ·
−14.1 to −14.3 LUFS integrated, true peak −0.6 to −1.0 dBFS · no black stretches · endings transcribed.

## Fit script
[`fit.example.mjs`](fit.example.mjs) is a standalone version of the `--fit` command that placed this take: it rebuilds
the walkthrough's schedule from the retimed words and asks for 0.1 s more silence after the right word until every
step has its time. Run through `clideo create retime` on the approved take it reproduces the approved timing exactly
(all 72 word times identical; checked 2026-11-02).
