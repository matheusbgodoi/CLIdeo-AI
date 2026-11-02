# Create mode — narration

## Choosing the engine (ask once; the profile may already say)
| Engine | When | Notes |
|---|---|---|
| ElevenLabs API | paid plan, or a premade voice is acceptable | Free plans: API refuses Voice Library voices ("free_users_not_allowed" / "paid_plan_required") and grant no commercial licence (sources.md). v4 models use the Text to Dialogue endpoint. |
| ElevenLabs website (`clideo create eleven_web`) | the user wants a Library voice their API plan cannot reach | Drives the user's own logged-in Safari (macOS), downloads through `/v1/history`. Their plan's terms still apply — say so. Spends their characters: confirm the text first. |
| Local TTS on a GPU host | no paid voice, or a voice the user designs | Install only when asked; one model on the GPU at a time; check the licence (some open models are non-commercial). |
| User's own recording | always best when available | Then it is edit mode for the voice: level only. |

Native accent matters more than "premium": a voice whose default accent matches the language beats a famous voice
speaking it with an accent. Let the user pick by ear from 2–4 short samples when the voice is new.

## Writing for TTS
- The brand name plainly first ("Acme", not a phonetic respelling); respell only if a take mispronounces it,
  then re-check — respellings often sound worse.
- One take per channel variant, full script each time (same prosody); paragraphs between sentences; no ellipses.
- Generate 1–2 takes, transcribe (`clideo create align` prints what it heard) and compare with the script: names,
  numbers, the CTA keyword. Website v4 returns two variants (v4 and v4_exp) per generation — keep both, pick by ear.

## Fitting it to the picture
`clideo create align TAKE SCRIPT OUT.json --lang pt --prompt "Brand. KEYWORD."` → script words with times.
`clideo create retime --take … --words … --out-wav … --out-words … --pads pads.json --fit "node fit.mjs"`:
silence only in existing pauses; the fit command (the film's own schedule) asks for 0.1 s at a time until each
step has its time. Never speed up, time-stretch or cut inside a word.
