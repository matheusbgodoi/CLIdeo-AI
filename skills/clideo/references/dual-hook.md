# Complementary opening — independent headline and automatic placement

Use after resolving the brief in `edit-intent.md`. For new narrated viral Reels, TikToks and Shorts, the default is two coherent angles: a spoken opening and an independently authored visual headline. Explicit requests for identical text, no headline, caption-only work or another treatment override that default. Ads and long-form videos do not inherit it merely because they include video or a vertical export.

This is Matheus's editorial preference from 2026-11-04. It is not a proven neurological lock, a guarantee of virality or a reason to remove accessible captions. Evidence and limits: `dual-hook-evidence.md`. The earlier rule that all hook text must repeat speech applies to transcript captions; it no longer constrains an independent headline.

## 1. Author the pair from the actual promise

1. Identify the opening speech already present in the cut, or write it before TTS in create mode. State the promise and where the first useful answer appears.
2. Draft two or three headline candidates with different complementary roles: useful outcome, concrete question, contrast, consequence or mechanism. Use supplied facts, not invented statistics, proof, testimonials or results.
3. Choose one pair. The headline should make sense muted; the speech should make sense audio-only; together they should communicate one subject without requiring the viewer to reconcile unrelated claims. Different wording alone is insufficient.
4. Usually start the complete headline at frame zero and hold around the first three seconds. Around six to eight words is an editorial starting point, not a required word count. Shorten the copy when it cannot be read comfortably; a four-word headline can be stronger than eight.
5. Keep faithful spoken captions in their fixed location. They remain speech, not a visual metronome. Do not replace them with invented copy or force single-word captions. Use simple captions while the headline is present.
6. Give useful information early. A later example can deepen the answer; do not hide it until an arbitrary percentage to manufacture curiosity.

Illustrative pair in Portuguese (not a claim about a real project):

- Spoken: “Eu quase descartei este código antes de testar.” — “I nearly discarded this code before testing.”
- Headline: “Teste antes de descartar” — “Test before discarding.”
- Relationship: the speech establishes a near-mistake; the headline gives the practical reason to watch. The following scene must actually demonstrate the small test.

Record intent, the selected pair, why it complements, factual sources, rejected alternatives and the first-answer time in `artifacts/edit-plan.md` or the create beat map. Never put the headline into `script`, `fixes`, `fixesAt` or timestamped transcript words.

## 2. Resolve position from the final composition

The engine chooses one stable readable rectangle for the whole headline interval. It subtracts platform UI, the fixed caption reservation, and every measured `avoidRects` rectangle. It prefers space above the captions, then a valid lower region. It never moves the caption baseline to make room for a title.

Measure face, hair, hands when relevant and important proof on the **composed frame**, after crop/zoom/stage placement. Sample the opening's beginning, middle, end and any camera/layout change. Supply all occupied regions or their conservative union. Input coordinates are pixels in the final frame, not source-video coordinates. The stage's `{x,y,top,bottom}` face description lacks head width and is not an `avoidRects` rectangle.

If the subject moves, reserve its movement across the entire interval. Backgrounds may extend into platform UI; critical words and proof may not. “Top headline” means the top available safe region, not y=0; Reels excludes the first 420 reference pixels.

No readable region is an actionable error: shorten the headline, reduce/reposition the shot, create a dedicated opening cover, or choose an explicit different hook treatment. Do not shrink indefinitely, hide the face, cover the caption track or silently omit the title. A missing measurement is not permission to guess a face box.

## 3. Spec and existing commands

```json
{
  "language": "pt-BR",
  "editingIntent": "viral-short",
  "hookStrategy": "complementary",
  "safeZone": "all-platforms",
  "openingHook": {
    "text": "Teste antes de descartar",
    "startMs": 0,
    "endMs": 3000,
    "placement": "auto",
    "avoidRects": []
  },
  "blocks": [{"mode": "simple", "from": 0, "to": 8}]
}
```

This sample has no recorded face. `avoidRects: []` explicitly declares that the opening has no protected subject; replace it with measured rectangles for actual footage. Word ranges always refer to the supplied transcript. The [packaged example](../examples/dual-hook/) includes a complete illustrative transcript/spec pair.

```bash
clideo plan --words words_cut.json --spec spec.json --out plan.json --media cut_video.mp4
clideo check plan.json
clideo render CaptionTrackVideo plan.json opening.mp4 --muted
```

For a custom reel using `SpeakerStage`, pass the plan through to `CaptionTrack` as the existing examples do. `openingHook` belongs to that shared track, so it works in both the standalone composition and per-reel compositions. Do not manually add a second title over it.

| Field | Contract |
|---|---|
| `editingIntent` | `viral-short`, `long-form`, `ad`, `standard`; the agent resolves it from the prompt/profile/context, not a keyword classifier |
| `hookStrategy` | `complementary`, `verbatim`, `none`. Defaults to complementary for viral-short or an explicitly supplied openingHook, otherwise verbatim |
| `openingHook.text` | Required for complementary strategy; independent, truthful copy. At most 160 characters; readable fit is stricter than this bound |
| `startMs`, `endMs` | Finite milliseconds; defaults 0 and 3000, with `0 <= startMs < endMs`. The hold must fit the actual video |
| `placement` | `auto` (default), or `{left,top,width,height}`. Explicit placement still cannot overlap protected regions/UI/captions |
| `avoidRects` | Array of up to 64 measured `{left,top,width,height}` rectangles. The plan compiler requires the array, including explicit `[]` for no protected subjects |
| `color`, `backgroundColor` | Optional `#RRGGBB` or `#RRGGBBAA`; inspect contrast against footage. Defaults white on dark |
| `anchor.baselineY` | Existing caption anchor. With openingHook and no anchor, captions use y1000 scaled from 1080×1920. Existing plans without openingHook retain their old placement |
| `captionReservedHeight` | Optional additional protected caption height in actual pixels; it can enlarge, never reduce, the computed reservation |
| `intentNotes` | Optional human/agent explanation carried through the existing spec; detailed decisions belong in the edit plan |

All size/count limits above are implementation contracts, not findings about cognition. Typography is bounded to three lines with a readable minimum of 64 reference pixels; check the actual phone-size result and glyphs. The layout is stable and deterministic; it does not track faces or infer the content of a video. A 24-reference-pixel clearance is an implementation/design margin around measured exclusions.

`clideo plan` keeps every spoken token and timestamp. A legacy spoken-hook block overlapping a new complementary headline becomes simple speech captions; overlapping editorial/CTA blocks are rejected. A literal phrase copied from the opening speech is rejected in complementary mode: choose a new angle or explicitly use `hookStrategy: "verbatim"` and omit `openingHook`. `none` removes the spoken-hook treatment while preserving those words as simple captions.

Existing specs with none of the new fields retain their behavior. New viral work must record intent explicitly; compatibility for an old spec is not the default authoring policy for a new request.

## 4. Create mode and reusable rendering

For a narrated generated short, author the pair before TTS and align speech captions to the generated voice. The same `CaptionTrack` can be layered over generated scenes. A sound-only film has a visual opening without a fictitious auditory hook; use its beat map and `create-direction.md`.

HTML/Blender scenes can use the exported pure `resolveOpeningHook` result from `engine/remotion/clideo/lib/openingHook.ts` to reserve the same rectangle, or composite the caption/headline track over their render. Its inputs include frame width/height, safe-zone preset, caption baseline/height, built caption cards and heroSize. The standard `clideo check` geometry is for the standard 1080×1920 caption composition; custom dimensions must be checked using their actual layout and rendered frames.

The headline does not select a 3D engine, TTS voice, animation style or sound effect. Those choices follow the narrative job and existing capability references in `edit-intent.md`. Prefer a real screen or one clear diagram when it explains more than an elaborate animation.

## 5. Acceptance and learning

- Inspect frame zero, settled hold, just before exit, and each crop/zoom change. Nothing important touches UI, captions, faces or proof. Verify accents, wrapping, contrast and actual rendered bounds at phone size.
- Listen without looking; view muted; then review both. Confirm one coherent promise and a useful answer that arrives as promised. Do not equate a string-difference check with semantic quality.
- `clideo check` uses supplied geometry and caption timing. It does not detect an unmeasured face, verify a factual claim or predict engagement.
- Keep the existing audio QA, single-mix delivery, exact cuts, safe zones and source tracking. Use motion/SFX only when tied to a meaningful visual event.
- After publishing, record the real skip/watch-time/completion/share metrics available for that platform, video length, audience and opening variant. Compare reasonably similar videos or a genuine controlled test; raw view totals across different audiences do not establish causation. Never claim an improvement before measuring it.
