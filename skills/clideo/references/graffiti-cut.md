# Graffiti Cut — a story reel in the farm-aura frame, drawn over with sketch, spray and print

Status: **approved by Matheus, 2026-11-11** ("pra mim tá perfeito… novo estilo, grafite") on the Consta / Hackathon Saúde
HCFMUSP reel (2nd place; 2 min 06 s, four friends, 24 hours). It is `farm-aura.md` grown into a multi-person story:
the same letterboxed frame, static LUT and beat grid, plus a hand-made layer (boiling sketch, spray lettering, two-colour
halftone, torn paper, polaroids) and a script carried by the people on camera. The full archive of the approved cut —
every script and timing — is `examples/graffiti-cut/README.md`. Read `farm-aura.md` first; this file states only what
differs and every correction he made on the way (v1 → v3.1), so they are not made again. Evidence level: his review
notes [practice]; nothing here is a platform fact.

## 1. When to use
A request for an "edit farm aura" of an **event or a group** (hackathon, launch day, trip, team win), or by name:
"grafite", "estilo grafite", "sketch por cima do vídeo", "papercut / halftone", "polaroid quando falar do resultado".
One founder alone on screen stays plain `farm-aura.md`.

## 2. Format
- 1080×1920, picture in the 16:9 window (1080×608, y 656–1264) on black. Vertical clips and the result's photos may
  take the whole canvas. 29.97 fps. **1 min 45 s – 2 min** for a full story: his v1 (1 min 44 s) had the right pace and
  no story; v2 (2 min 52 s, chronological, narrated bridges) was "longo e parado". Longer needs more events, not more time.
- Brand colours of the project being told (here Consta: orange `#F97316`, ink `#0A0A0A`, paper `#FAFAF9`, vermilion
  `#E63946` for urgency), its wordmark and typefaces for the ending. Never green lettering over greenery: check every
  label against the shot under it.

## 3. Script (the order that was approved)
1. **Cold open, plain Rec709** (no look): one real exchange that sets the stake ("Até amanhã é meio-dia… Não dá tempo,
   pô. / Dá tempo."). The answer is sprayed on the picture. The deadline words get an editorial caption card.
2. **B&W burst** (6 × 0.15 s, a real camera shutter on each) of the best wide shots — the full room, someone presenting,
   the team — never a zoom on a face; then ~0.45 s of black.
3. **Title, narrated** (one sentence: who, what, the deadline) over a **photo of the group**, picture and voice starting
   on the same frame. Not slow motion of a building, not black.
4. **The first payoff line** in sync (here the product's name being invented), back-timed so its last word ends
   ~0.3 s before **drop 1**, which lands on the cut to the product on a screen.
5. **The team**, one bar each on the drop: 1 beat of motion, 3 beats frozen as a paper cut-out (§5), name in spray, role
   in hand lettering. No narration here. Then a fast montage of the work.
6. **Chapters in chronological order**, each opened by a time skip (film burn + shutter): the night (their own b-roll:
   skyline, wave pool, street), the morning after (someone telling it to camera), arriving, the last minutes before the
   deadline (an interview line, a POV door opening onto the pitch), the wait.
7. **Climax**: the last hopeful line → the music stops dead (reverb wash) → one silent look at the camera → the result
   in one narrated sentence → **drop 2**.
8. **Drop 2**: photos as polaroids, one per beat for two bars, alternating black-and-white and colour, each over its own
   blurred blow-up (never plain black), a flash and shutter on each; the result sprayed ("2º LUGAR"); a medal drawn in
   sketch; then slower photos under the closing narration.
9. **Ending**: the project's own logo animation on its own ground (here the pitch's: a dot pulls a wire, the wire
   becomes the letters, light background), tagline, result, names.

Rules he set:
- **The people talking are the story.** Narration (cloned voice) only on the title, the result and the ending; more is
  "cringe". Calm delivery: the first clone with `[calm, serious]` / `[calm, proud]` was kept; a second clone made from
  footage audio with `[excited]` was rejected ("nem parece minha voz").
- **Jokes need a set-up** or they read as thrown in; without one, cut them. Never follow a joke about a person with a
  shot that mocks them (a time-lapse of him fixing his hair after the cap joke was removed).
- Use the footage: wide shots of the room, the venue sign, the night, the presenter. Check each frame of the person who
  asked for the edit — he flagged an unflattering profile and a face zoom; reframe (zoom on the others) or pick another.
- Roles and names exactly as the team states them; facts on screen only from what is said on camera or the project's
  own documents. Numbers from a rehearsed pitch stay out unless the project's own claim rules allow them.

## 4. Sound
- **Both drops land on picture cuts.** Re-cut the song on bar lines so its drop falls after the payoff line (here one
  extra bar of the intro was repeated). Measured on the approved cut: music level jump and cut on the same frame.
- Instrumental under any voice, the version with vocals on montages; switch on bar lines (measure the offset between
  the two versions by cross-correlation; here official = instrumental + 0.737 s). Three fixed levels: bed, mid (under
  narration over a montage), full.
- **Lines**: cut at measured quiet points; keep ~0.25 s of the word's own decay; a short tail only where the speaker
  goes straight on; never let another voice ride in (trim before it, or drop the line). A shot never continues after
  its line with the sound pulled down: back-time the line so it ends on the bar, or end the shot with it.
- Per-line peak limiting before the mix (a shout must not clip); −14 LUFS at the end.
- **Shutter = a real camera shutter** from the library (a generated click trimmed to 0.14 s read as spray). One on every
  burst frame, every montage cut, every freeze, every polaroid. Spray only where spray is on screen; pencil on sketch
  strokes; paper on torn wipes; a whoosh into each film burn; a sub on each drop.

## 5. The hand-made layer (`examples/graffiti-cut/source/art.py`)
- **Sketch**: white or brand-colour ink lines redrawn 12 times a second (a new jitter per tick), with a soft shadow:
  arrows, loops, rays, check, squiggle underline, four-point twinkle (**no five-point stars**), hand lettering (Caveat).
  Lettering repeats words said in that shot or a name; it never states a new fact.
- **Tracking**: anchors are read off gridded reference frames (`gridshots.py`) and every pointing mark goes through
  `follow(x, y, t_ref)` (Lucas–Kanade, median flow, smoothed) so it stays on its target while the camera moves. A mark
  that points at the wrong thing is worse than none: render a still per mark before the film.
- **Thought bubble**: over a person's head, tracked; a word, then three dots appearing in a loop, gone when they answer.
- **Spray**: marker letterforms with a ragged edge, overspray speckle and paint runs that grow; wipes on left to right in
  ~0.2 s. For the key words only (the answer, the name, the result).
- **Halftone / paper cut**: the frame as dots in two inks on the brand ground with a scissor-cut shape behind the dark
  areas — 2 frames on a beat, never held.
- **Freeze introduction**: the person cut out with Apple Vision (`segment.swift`, person instance mask), a straight-cut
  brand-colour edge, slight boil, over the same frame as pale halftone; the cut-out slides aside to leave room for the
  name. Pick a frame where the person looks good and faces the camera; verify the matte.
- **Torn-paper wipe** and **film burn** (orange light leak, ~9 frames) on chapter cuts.
- **Timer**: only on a few shots, big in the middle of the picture, showing the real time left to the deadline when that
  shot was recorded (camera clock + position in the clip); it cuts hard to each shot's value (rolling digits read as a
  bug) and runs at the shot's speed. Not on the cold open.
- A voice over a shot of the same person with moving lips: grade that shot **black and white** (and bright enough), or
  use the synced take.

## 6. Captions
Force-align every captioned line and narration on the audio actually placed in the mix (`clideo create align`, wording
checked by ear), then render the caption layer. Raw-transcript word times on noisy room audio drift (he saw it). On the
approved cut: median 0.11 s between a caption and the word re-transcribed from the final (107 words). Caption the lines
that carry the story; lines drawn on the picture in hand lettering or spray are not captioned twice.

## 7. Procedure and checks
1. Proxies + transcripts of every clip, contact sheets; read a camera's rotation flag with suspicion (one clip carried a
   wrong −90°: decode with `-noautorotate` and disable auto-orientation in the reader).
2. Selects with measured cut points → timeline on the beat grid (`plan.py`, one file for picture, voice, music and cues).
3. Grade from the originals with the static LUT (Rec.709 clips go through a baked Rec709→S-Log3→look cube).
4. Stills of every new element before any full render; a storyboard of rendered frames for him.
5. After the render: `examples/graffiti-cut/source/verify.py <drop shot ids>` — the final re-transcribed and compared
   with the plan line by line, both drops against their cuts, caption offset. Say what was not watched or heard.
6. The general forms of these rules live in `workflow.md`, `cutting.md`, `audio.md`, `sfx.md` and `qa.md` (their last
   sections) so they also apply outside this style.

## 8. Mistakes made on the way (do not repeat)
Arrows and loops placed by eye · a five-point star · LUT missing on the opening while asked for on everything · a clip
shown sideways and stretched (wrong rotation flag) · two introductions of one person · the drop under a line · captions
from raw-transcript times · rolling timer digits · narration between every chapter · an excited clone · lines cut with
no tail, and lines with the next speaker riding in · sound pulled down under a continuing shot · jokes without set-up ·
a slowed building shot under the title, starting on black · a generated click as "shutter" · a too-dark B&W voice-over
shot · green label on green plants · polaroids on plain black · a number placed off-centre in the medal.
