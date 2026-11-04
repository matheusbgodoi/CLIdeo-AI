# Complementary opening example

The Portuguese copy is illustrative: “I nearly discarded this code before testing. A small test showed where the error was. Test one hypothesis at a time.” The headline says “Test before discarding.” No real product result or viewer metric is asserted.

`words.json` contains synthetic demonstration timings, not a transcription of a recorded speaker. Replace it with the actual cut/voice transcription for production. The blank background contains no face, hence explicit `avoidRects: []`; measure real footage after crop/zoom.

```sh
clideo plan --words words.json --spec spec.json --out plan.json
clideo check plan.json
clideo render CaptionTrackVideo plan.json preview.mp4 --muted
```

The first words stay faithful simple captions while a complete independent headline appears from frame zero. See [the contract](../../references/dual-hook.md) for manual placement, explicit verbatim/none overrides and final-frame QA.
