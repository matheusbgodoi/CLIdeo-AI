# Release 0.18.0 integration record

The release combines the eight approved motion choices and complementary-opening work with the already approved Spot Ink, Noir Cut and Ink branding releases. Integration started only after Noir reached GitHub main; the imported base was `e56922d` (0.17.1), containing Noir `90708d9` and Spot Ink `ff11e76`. The user authorized this combined release after that condition.

## Behavior and compatibility

- New narrated viral shorts record resolved editing intent and use an independently authored headline, while timed subtitles retain the spoken words. Explicit verbatim/none instructions override this policy. Old specs without the new fields retain their existing behavior.
- The agent chooses the meaning and measures protected regions; the engine chooses a stable readable rectangle. It rejects overlaps and impossible fits instead of guessing a face box or making text arbitrarily small.
- Ink's `contrast: "outline"`, Noir's native CLI, the 14-style catalog, the existing animation/audio/3D tools and the new `motion` command coexist. Shared-engine deployment changes only the four opening-hook implementation files; projects, fonts, media and other agents' work stay in place.
- Motion eligibility follows [the exact approval record](../experiments/envato-lab/review-decisions.json) and [the integration guide](../skills/clideo/references/approved-motion.md). Five procedural scenes are original recreations. The shutter and two sound choices resolve private, exact-hash sources. The shutter's original audio is not approved. Pending variants remain pending.

## Executed verification

- The complete merged Node test suite passed (153/153), including actual Noir PNG/H.264/WAV CLI outputs, approved motion rendering/private asset/cue boundaries, old plan behavior, intent overrides, placement geometry, and the real caption/headline component. No skipped tests.
- Merged engine setup/type-check passed in an isolated workspace with existing pinned dependencies. Starter compositions were checked there too; no old feature setup was run over the shared engine.
- Five full-size native motion videos were rendered, fully decoded and inspected through 25 sampled frames. A real cue → mix → mux run verified the approved search/click/typing integration.
- Actual React/Remotion headline playback was inspected in Safari through its player, for Reels, TikTok, Shorts and their intersection at frames 0, 20, 45, 74, 89, 91 and 160. Fonts loaded, the headline exited at its specified time, and measured headline/caption rectangles did not intersect. The standalone Desktop HTML was also opened in Safari with all four previews and no runtime errors.
- Release artifacts and detailed local QA logs live in the user's Desktop folders `Clideo - Laboratorio Envato` and `Clideo - Gancho Duplo`. Browser screenshots remain local because they include browser chrome. The second folder's example uses synthetic timing and no narration; it demonstrates layout, not a completed spoken reel.

## Practical limits

The geometry validator does not detect faces, verify the headline's meaning or predict engagement. It needs measured final-frame exclusions and visual review. The standard plan checker uses 1080×1920; custom compositions must validate their actual dimensions. Safari player playback validates the real components; it is not an assertion that a separate full Remotion MP4 export was performed for the headline example. Native motion MP4 exports were performed. No commercial source media or licensed fonts were added to the repository.

Neuroscience claims and editorial heuristics are distinguished in [the evidence note](../skills/clideo/references/dual-hook-evidence.md); there is no guarantee of virality. Rendered studies, accepted choices and reusable guidance are documented knowledge, not autonomous model training.
