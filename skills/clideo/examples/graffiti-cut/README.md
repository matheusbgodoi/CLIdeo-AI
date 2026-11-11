# Graffiti Cut — the approved Consta / Hackathon Saúde HCFMUSP reel (2026-11-11)

The first "Graffiti Cut": a 2 min 06 s story reel of a four-person team taking 2nd place at a 24-hour hackathon, in the
farm-aura frame with a hand-made layer (boiling sketch, spray lettering, halftone, paper cut-outs, polaroids). The style
and every rule are in `references/graffiti-cut.md`; this folder is the archive of how the approved cut was made, so the
next one starts from it with **a new script, new footage and the new project's colours**. Archive, not a library:
paths are relative to the reel folder (`$CLIDEO_ENGINE/reels/<reel-id>/`); media is not in the repository.

## Files
| File | What it does |
|---|---|
| `source/plan.py` | The whole timeline on the beat grid (4X4, 143 BPM): shots, back-timed lines, narration, music re-cut, sound cues, polaroids, medal → `artifacts/shots.json` |
| `source/edges.py`, `tighten.py` | Cut points of each spoken line: quietest instant near the transcript edges, then tightened on the speech level; hand overrides are written in `tighten.py` |
| `source/grade.py` | Static-LUT grade of every shot from the originals (S-Log3 look cube; baked Rec709→S-Log3→look cube; plain LC-709 for the cold open); ignores rotation flags |
| `source/art.py` | The hand-made kit: ink strokes that boil at 12 fps, arrows, loops, rays, twinkles, hand lettering, spray tags with runs, halftone / paper cut, torn wipe |
| `source/annotations.py` | Per-shot drawings, anchored on gridded frames and tracked with `follow()` |
| `source/compose.py` | Compositor: 16:9 window, finish, timer, film burn, freeze introductions (Vision cut-outs), tracking, polaroids over blurred photos, medal, the brand's wire-to-letters ending, caption layer |
| `source/segment.swift` | Person instance mask of a frame with Apple Vision (`swiftc -O segment.swift -o segment`) |
| `source/captions.py` | Forced alignment of each captioned line and narration on the placed audio → caption words and spec |
| `source/build_audio.py` | Voice (tails, per-line limiter), music (instrumental / official on bar lines, three levels, dead stop with reverb), SFX, limiter |
| `source/verify.py` | Post-render checks: every line re-transcribed from the final next to the plan, caption-to-heard offset, each drop against its cut (exit 1 when a drop is off) |
| `source/gridshots.py`, `storyboard.py`, `strip.py`, `sheets.py`, `music_map.py` | Review tools: gridded frames for anchors, storyboard of rendered frames, frame strips, contact sheets, alignment of the two song versions |
| `artifacts/` | The approved `shots.json`, cut points, caption spec and the Instagram caption |

## Order of work
`edges.py` → `tighten.py` → `plan.py` → `grade.py` → `build_audio.py` → `captions.py` → `clideo plan` + `clideo render
<captions composition>` (ProRes 4444) → `compose.py --stills …` (check) → `compose.py` → mux → `clideo finalize`.

## Measured on the approved cut
Both drops on their cuts to the frame (23.056 s and 103.236 s); caption-to-heard-word offset median 0.11 s (p90 0.31 s,
107 words); −14.2 LUFS, peak −3.8 dBFS; 51 shots, 12 spoken lines, 3 narrations.
