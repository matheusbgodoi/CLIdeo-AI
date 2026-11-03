# Morph UI — one shape, a dozen app states (Mono and Flood)

A UI motion-graphics style for product demos, ads, openers and b-roll: **one element, never cut**, morphs its size,
radius and colour from one app state to the next (button → loader → check → player → slider → toggle → tabs → chart →
⌘K → toast…) while its content swaps with a short blur; a cursor drives every change with real clicks and drags; the
camera zooms so each state fills the frame; the last frame is the first, so it loops. Code only — no After Effects.

Two variants (names to use with the user):
| Variant | Look | Use for | Example |
|---|---|---|---|
| **Morph UI · Mono** | warm-grey canvas, black and white components, one optional accent, Geist | clean product/UI showcases, "how it works" b-roll, premium openers | `examples/morph-ui/morph-mono.tsx` (button → … → toast, 7 bars) |
| **Morph UI · Flood** | every section floods a new canvas colour from the cursor, the shape floods its own colour too (never through grey), soft drifting decor | fuller, colourful, animated ads and social posts | `examples/morph-ui/morph-flood.tsx` (Keymatic: comment → keyword → toggle → Direct → buttons → carousel → active → notifications, 8 bars) |

Reference (credited, nothing copied): the open prompt template "one shape, a dozen UI states" by @twoclipping (the Mono
direction) and a colourful variant of it published as a gist (the Flood direction). All code here is CLIdeo's.

## 1. Rules of the look
- **One shape, never cut.** Every state is the same element; size, radius and fill are tracks on it. Content swaps with
  its own timing: in ~0.14 beat after the morph starts (blur 10 px → 0, scale 0.96 → 1), out fast when the next starts
  (exit spring f = 8 Hz) — text inside a morphing container never overlaps.
- **A cursor drives every change** with real clicks (a press scales the cursor and the pressed element) and **direct
  manipulation**: while held, a value is computed from the cursor's position; on release it springs back from wherever
  it was (scrub bars, sliders, carousels). Past a maximum, a slider stretches (rubber band), then springs back.
- **Springs everywhere, a tiny overshoot at most** (`SPRINGS` in `lib/morph.ts`: morph f 1.9 Hz ζ 0.84, camera 1.2/0.96,
  enter 3.6/1, exit 8/1, lead 3.4/0.8, trail 1.7/0.93). Liquid indicators (tab pills, toggle knobs) ride **two springs,
  one per edge**: the leading edge runs ahead, the trailing one catches up.
- **The camera zooms so each state fills the frame** (Mono: `min(2.6, 900/w, 900/h)` on 1080-wide frames).
- **Something happens on every beat**; states change on the grid; the loop's last frame equals its first, cursor
  position and speed included (tracks are cyclic).
- **Banned** (from the template's direction): bouncy easing, particle bursts, glows, gradients on UI chrome, mismatched
  icon strokes (one stroke weight: 2.25 at 24 px), dead time, anything that looks like a template.
- Real copy only: UI labels from the product, no invented metrics (a generic demo may show neutral sample values).

## 2. Engine (`engine/remotion/clideo/lib/morph.ts`)
- `step(t, spring)` — closed-form step response of a damped spring; `bump(t, f)` — a one-shot pop.
- `track(grid, keys)` — a value that changes target many times = the sum of one spring per change; **pure function of
  time and cyclic** over the loop (changes from previous loops included), so any frame renders alone and frame N = 0.
- `flood(grid, t, keys, reach)` — a colour change growing as a circle from a point (the cursor at the change's time).
- `visibility(grid, at, next)`, `presses(beats)`, `latest`, `since`, `mixHex`.
- Faces: `uiFaces()` in `lib/fonts.ts` (Geist, Geist Mono — OFL, downloaded by `clideo setup`).

## 3. Workflow
1. **Inputs** — 8–12 states (from the product or the brief), Mono or Flood (or one accent), a song ~120–125 BPM with a
   licence for the use (Mixkit's free licence covers commercial videos). Do not ship the song in a repository.
2. **Beat grid** — `clideo beatgrid song.mp3 --json beats.json`: BPM, first beat, bar starts, where the song is at full
   level. Start the music on a downbeat (`fullFrom` is a good start); set the composition's grid to the measured beat.
3. **State list on the grid** — write it as the file's header comment (beat → state → event) and **show it to the user
   before writing code** (Gate 1). Every beat has an event.
4. **Build** — copy an example to the engine workspace's `src/clideo/projects/`, register it in `projects/index.ts`,
   replace the states, cursor path and copy. Keep one script file for data (states, beats, clicks, cues) so picture
   and sound come from the same source (`examples/morph-ui/morph-flood-script.ts`).
5. **One frame per beat first** — a low-res draft (`--scale=0.4`), one frame per beat tiled; fix anything off the grid,
   cramped or hard to read (secondary text ≥ 17 px in world units at the usual zoom) before the full render.
6. **Render with motion blur** — render at 4× the delivery rate and blend 4 subframes:
   `clideo render <id> plan.json raw.mp4 --muted --crf=12` with `"fps": 240`, then
   `ffmpeg -i raw.mp4 -vf "tmix=frames=4:weights='1 1 1 1',fps=60" -c:v libx264 -crf 14 -pix_fmt yuv420p out.mp4`.
   (Measured: 3,686 frames of 1080×1920 in ~70 s on an M5 with `--concurrency=8`.)
7. **Sound** — the music on the grid; UI sounds optional (the user asked for none on Mono): cues from the script
   (click, type, switch, pop, swish, success), mapped to the catalogue (`sfx.md`; a cursor click is a mouse button,
   never a game sound) and placed by `clideo mix`. `clideo finalize`, then `clideo retention` (open on a morph: the
   first visual change within 0.5 s — a seamless loop may start anywhere, `startBeat` in the Flood example).
8. **Deliver** — vertical 1080×1920 and, when asked, a 1080×1080 centre crop (the template's square format).
