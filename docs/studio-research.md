# Editing with Claude Opus 5.6 and GPT-6.3 Astra

Research and engineering notes, 28 December 2026. The portable workflow is in [studio-agents.md](../skills/clideo/references/studio-agents.md). The checks below distinguish vendor capabilities from CLIdeo implementation.

## What changed for an editor

| Finding | Production decision |
|---|---|
| [Opus 5.6](https://platform.claude.com/docs/en/models/opus-5-6/overview) can reason over visual inputs and [author scenes and simulations in code](https://platform.claude.com/docs/en/models/opus-5-6/whats-new-opus-5-6). [Vision limitations](https://platform.claude.com/docs/en/build-with-claude/vision) matter for spatial decisions. | Give the director labeled exposures and a short, testable brief. Use measured masks, contact data and a real renderer. Ask for the exact rejected moment. |
| [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) supports [time- and rate-selective video reads](https://developers.openai.com/api/docs/guides/tools-video-understanding/). Sampling can miss a transient. | On authorized hosts inspect the relevant window with audio, then decode the exact contact and neighboring frames locally. Verify the returned modalities. A model's API support does not guarantee the same tool in every client. |
| [Claude Code skills](https://code.claude.com/docs/en/skills) support additional files. [OpenAI prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching/) benefits from matching prefixes. | Keep stable constraints first, open one guide and put variable shot evidence last. Reuse project files across compaction. Avoid repeated tool catalogs and full transcripts. |
| [Remotion performance guidance](https://www.remotion.dev/docs/performance) recommends testing concurrency and video components. [Colour choices](https://www.remotion.dev/docs/options/color-space) depend on the output. | Keep the locked engine for compatibility. Benchmark a decoder change against seeking, short cuts, colour patches and memory before migration. The pinned CLI accepted an explicit bt709 matrix in a local preview. Its transfer and primaries were not identified by ffprobe. |
| [FFmpeg seeking and mapping](https://ffmpeg.org/ffmpeg.html) and [filters](https://ffmpeg.org/ffmpeg-filters.html) distinguish a stream copy from decoded edits. | Re-encode measured picture cuts. Use `finalize --copy-video` only when the input picture already meets delivery requirements. The flag preserves encoded picture while mastering audio. Test for missing streams after delivery. |

## Evidence and limits

The public baseline at `c2e89e8` had a 19,197-byte SKILL.md. The studio router is 4,973 bytes with 16 entry modes. Measure it with `wc -c skills/clideo/SKILL.md` and add only the active guide for a comparable entry path. That measures text bytes, not token usage. No spend or speed ranking between models is implied.

For a fair model evaluation use the same recorded edit, short insert, narrative animation and seeded contact defect. Use identical approved sources, output criteria, model snapshots and tool permissions. Record cold and warm runs separately. Count corrections to words, missed frames, visible artifacts and sync, then compare client-reported input, cached and output tokens, tool calls, wall time and rerendered frames. Blind the viewer to the executor. Reject a faster result that drops a source claim, a sound event or a review check.

Production lessons were distilled from a private animation in progress. They inform camera placement, layered animation, score construction, light, contact checks and distributed rendering. They are practices from particular shots, without whole-film approval. No proprietary source files, add-ons, private samples or credentials are needed to run the [miniature](guide/studio.md).
