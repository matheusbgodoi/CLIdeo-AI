[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Give the intention; let the agent choose the treatment

Specify the purpose, audience, destination and constraints. Clideo's skill resolves whether the task is editing footage, creating a film or combining both, then selects the existing tools for that goal. It does not require you to name a template or renderer.

Examples:

> Make this recording into a viral Reel, TikTok and Short. Keep my meaning, answer the opening promise early, and choose visual examples that explain the point. Complete the edit and leave the finished video with its music on my Desktop.

> Create a product ad from these verified features and real screenshots. Prioritize an understandable demonstration and one CTA. Use 3D only where it helps explain the product.

> Edit this long YouTube explanation for clarity. Preserve the examples and deliberate pauses; don't apply short-form pacing. Keep the opening headline identical to the spoken sentence.

For new narrated viral shorts, the default opening pairs a complementary written headline with the spoken hook. Speech captions remain accurate and synchronized. “I nearly discarded this code before testing” can pair with “Test before discarding your work”; the next scene must deliver that promise. The example is illustrative, not a performance claim.

Automatic headline placement respects the target platform, fixed caption area and measured protected regions such as faces and proof. If it cannot fit legibly, the agent must simplify or recompose the opening. Ads and long-form work follow their own brief; explicit instructions override defaults.

The implementation uses the existing `clideo plan`, `clideo check` and shared `CaptionTrack`: `editingIntent`, `hookStrategy` and an independent `openingHook`. Older plans remain compatible. [The contract and example](../../skills/clideo/references/dual-hook.md) explain exact fields, overrides, placement, transcript protection and QA.

The agent's [intent guide](../../skills/clideo/references/edit-intent.md) routes to approved motion, real UI, Blender, animation, TTS, cuts, color and audio by the job each scene needs to do. [Evidence boundaries](../../skills/clideo/references/dual-hook-evidence.md) distinguish research findings from creator heuristics. A polished edit is a candidate to measure, not a guarantee of viral performance.
