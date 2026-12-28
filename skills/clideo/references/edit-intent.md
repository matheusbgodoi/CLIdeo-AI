# Editing intent — choose the promise, then the treatment

Read this before planning an edit, a generated video or created scenes inside a take. Resolve what the viewer should understand or do before choosing pacing, a hook, a layout or an effect. The agent makes these editorial choices from the request, profile and material; a renderer validates and draws the resolved plan. A command does not infer a truthful narrative from an arbitrary prompt.

Evidence: the complementary opening for viral shorts is **Matheus's editorial default**. Timing and density suggestions below are **practice heuristics**, not platform requirements or evidence of guaranteed reach. Read [dual-hook-evidence.md](dual-hook-evidence.md) for the limits of the neuroscience, redundancy and attention claims; use [retention.md](retention.md) for its separately labelled measurements and sources. A claim such as “99% of viral videos do this” needs its own verifiable evidence; it is not a rule of this system.

## 1. Resolve the intent and the mode

Apply defaults in this order:

1. **Current explicit request:** purpose, audience, platform, duration, style, hook exceptions and delivery constraints. “Keep the lecture intact,” “sound only,” “no on-screen headline,” and “use the spoken hook verbatim” are meaningful overrides.
2. **Applicable profile or approved project brief:** brand, audience, tone, permitted claims, existing visual language and recurring preferences. A profile supplies defaults, not permission to publish or spend; see [profiles.md](profiles.md).
3. **Content type and platform inference:** a request to turn a take into a viral Reel, TikTok or Short normally calls for the viral-short approach. A lesson, product ad or long interview on the same platform can have a different purpose. “Vertical” alone does not establish a retention-first brief.

The studio router separates deliverables. Within an edit or ad, resolve **source mode** independently: supplied footage is edit mode; a script or brief without a take is create mode; supplied footage plus generated scenes is mixed mode. Educational content can be a viral short or a deliberate lesson. An ad can be short without inheriting every talking-head convention.

| Intent in the request | Editorial priority | Opening and structure |
|---|---|---|
| Viral short for Reels, TikTok or Shorts | An immediately understandable promise, useful progress and an early answer | Complementary visual/spoken hook by roughly the first 3 seconds unless explicitly overridden. For Matheus's talking-head edits, retain the [viral split-screen preset](viral-split.md). |
| Educational explanation or tutorial | Comprehension, accurate sequence and usable examples | State the question or outcome, then show enough of each step to follow it. Use the viral-short opening when discovery/retention is the brief; use a calmer explanation when teaching depth is the brief. |
| Long-form interview, lesson or narrative | Continuity, context and meaningful chapters | Orient the viewer with the subject and stakes. Preserve qualifications, deliberate pauses and complete reasoning. A cold open is a choice, not a requirement to interrupt constantly. |
| Ad, launch or product demonstration | A verified benefit, visible mechanism and suitable CTA | Connect the opening promise to the real product. Follow [create.md](create.md) and the applicable brand direction; make the outcome legible before adding visual polish. |
| Standard cleanup, captioning or archival edit | Fidelity to the requested scope | Improve intelligibility and presentation within that scope. A caption-only request does not authorize rearranging the story into a viral edit. |

For an underspecified “make this a reel,” use Matheus's existing viral split-screen default and record the assumption. For a consequential ambiguity, inspect the supplied material and profile first; ask only for the missing decision that would materially change the result. Proceed with independent preparation under existing authorization.

**Done when:** the plan names the mode, audience, primary purpose, target platforms, applicable style and any override, with the source of each decision. It distinguishes an explicit instruction from an inference.

**Resolved plan contract:** use [dual-hook.md](dual-hook.md) for `editingIntent`, `hookStrategy` and the separate `openingHook` layer. The `viral-short` intent defaults to the complementary strategy, which requires an agent-authored, supported headline instead of copying the speech. Express explicit exceptions through the supported strategy; do not manufacture a headline to satisfy a default the user overrode. Existing plans without these fields retain their legacy behavior. The agent resolves meaning; the API enforces the supplied choice and placement constraints.

## 2. Build one complementary opening

For a viral short, design the picture and voice together for roughly the first 3 seconds. They carry **one supported promise with complementary jobs**:

- The **spoken hook** gives a question, problem, observation or reason to care.
- The **visual hook** supplies a useful perspective: a real result, a concrete comparison, the object being discussed, a concise editorial headline or a visible demonstration. It adds meaning rather than simply restyling every spoken word.
- **Accessibility subtitles** faithfully represent the audible speech in its language. They remain distinct from editorial copy. A visual headline may use different wording; the subtitle track must not pretend that wording was spoken.

Complementary means connected. The image and voice should make the same promise easier to understand, not create two unrelated curiosities. A surprising headline still needs support in the take, supplied source or verified product behavior. Preserve scope and qualifiers: a demonstration on one example does not establish a universal result.

Example with illustrative Portuguese speech: “Eu estava refazendo a mesma tela de configurações.” (“I kept rebuilding the same settings screen.”) The picture shows the actual reusable component and the visual headline “Uma tela, vários projetos” (“One screen, several projects”), **only if reuse across those projects is demonstrated**. Subtitles retain the spoken sentence. The next beat shows how reuse works. If only one project is supplied, use “A tela virou um componente” (“The screen became a component”) when that transformation is actually shown.

For **recorded footage**, choose an actual opening line or move a complete supported speech block when the editing brief allows reordering. Preserve its meaning and referents. An editorial headline can improve the opening without manufacturing a quote or synthesizing a replacement in the speaker's voice. If a stronger spoken hook requires a new take, identify that pickup separately and finish the usable edit within the authorized scope.

For **create mode**, write the spoken hook and picture from the same verified brief, then align them to the actual narration. Follow [create-voice.md](create-voice.md) for the chosen narration method. For an explicitly sound-only or silent film, build the opening from picture and written copy; no spoken hook is required. A verbatim hook requested by the user is also a valid exception.

Do not introduce a silent gap merely to reach an opening-duration target. The object-only demonstration in the [posted viral-split reference](viral-split.md) fits a “watch this” moment; apply it when seeing the action is the point and the pause has a purpose. Otherwise, useful voice and picture can begin together. A requested visual-only intro overrides this default.

**Done when:** write the exact spoken line or source range, the visual treatment and any editorial wording, the evidence supporting them, and the first answer beat. Check the opening muted and audio-only: each channel should be intelligible, and together they should make one accurate promise.

## 3. Give each beat a job and a payoff

Plan from meaning: **ask → demonstrate → explain → resolve**, or another sequence the material supports. The hook's main answer arrives as soon as it is understandable. Later beats can deepen the proof, show the method, add a limitation or reveal a further result. Do not withhold an available answer solely to place a payoff at a fixed percentage of runtime.

For each kept beat, record in the edit plan or create-mode beat map:

- The source speech range or script line, and its narrative job.
- What the viewer needs to see or understand now, including the source of visible claims.
- The primary representation and why it helps: speaker, actual footage/UI, drawn explanation, approved motion, 3D object, title or no added effect.
- Entrance, information-ready point, reading/observation hold and exit, anchored to speech or the deliberate visual beat.
- Placement, protected areas and any event that earns sound.

These are editorial planning requirements, not new JSON field names. Use the actual supported spec fields in [engine.md](engine.md), [captions.md](captions.md) and the chosen tool's reference.

For the default viral split, keep useful explanatory picture content after the hook and make a panel meaningful when it opens. A real page, a stable drawing or the result already on screen can satisfy that job. There is no need to animate another label for every sentence. Select `none` for additional motion when the existing picture, speaker or faithful captions already communicate the beat.

**Hold by information, not novelty.** Let the important state settle and remain readable. Start supporting structure before its anchor word when useful; have the fact legible when it is discussed. Preserve a deliberate reveal until its spoken anchor, but write that anchor early when it answers the opening promise. For text-heavy scenes, the existing `words / 3 + 1` seconds hold in [motion-overlays.md](motion-overlays.md) is a conservative starting heuristic; shorten copy or simplify the representation when the available beat is shorter. A simple visible result may need less time than a comparison or unfamiliar UI.

Use changes to mark new information, a contrast, an action or a change of scale. A meaningful camera move or progressive drawing can provide continuity through a longer explanation. Avoid a mechanical cut, sound or new element on every line. For long-form, teaching and archival work, let the requested comprehension and continuity govern cadence.

**Done when:** every proposed scene has an explanatory purpose, the main answer is easy to locate, and holds fit the actual content. The plan can justify both an added effect and a deliberate absence of effects.

## 4. Place the hook and explanation automatically, then verify

Automatic positioning starts with the final composition, not an asset's default coordinates. Use [safe-zones.md](safe-zones.md) for the selected platform or the intersection when one render serves multiple platforms. Use [layouts.md](layouts.md) to preserve the established caption anchor and split geometry.

1. Reserve the platform UI, the speaker's measured head/face through the shot, the faithful caption track and any essential product detail. Measure after the chosen crop and zoom. Include padding and the full extents of moving text, shadows and cards.
2. Give the visual hook or explanation a region that fits its actual text and intended font size. Maintain one main reading path. For the default Reels talking head, keep the established caption baseline near y 1000 at 1080×1920; the new visual hook is a separate role, not a reason to move subtitles between sentences.
3. If two elements compete, simplify the editorial copy, choose a different safe region, or use a deliberate split/cover with the subject preserved where appropriate. Prefer removing optional decoration to shrinking essential text beyond comfortable phone reading. Automatic placement protects the face; any exception requires an explicit brief and a deliberate reviewed composition.
4. Render the settled opening, the largest text state and the motion's extreme positions with safe zones visible. Inspect at phone size and in playback. Check changes of pose, framing, caption mode and source aspect ratio; a single centered still cannot prove clearance for the whole shot.

Backgrounds may bleed into interface margins when the selected guide allows it; critical words, faces, logos and demonstrated controls stay readable. An opaque approved-motion MP4 belongs in a deliberate panel or cover and must not accidentally hide the take; see [approved-motion.md](approved-motion.md).

The agent chooses the composition and provides the measured constraints. A validator can reject malformed or incompatible inputs; it cannot establish that an unseen moving face is protected or that a headline is truthful. Report the geometry and visual checks actually performed.

**Done when:** the rendered hook, subtitles and explanation fit the target safe area, remain readable together and preserve the subject through their visible interval. If the automatic choice cannot fit, resolve the layout before final rendering.

## 5. Route by the job, keeping the existing toolset

Choose the smallest representation that explains the beat. The approved Envato-derived motion vocabulary is one option within Clideo, not the replacement for its other capabilities.

Autonomous direction and cross-capability mixing follow `direction-motion.md`. Source-backed kinetic type, continuous seams, depth, light and authored browser 3D are available through `clideo film` (`film.md`); choose them by narrative job while preserving this intent, the active clock and the existing styles.

| Need in the material | Existing route | Why / limit |
|---|---|---|
| Find the strongest real opening, remove restarts, retain complete speech | [workflow.md](workflow.md), [cutting.md](cutting.md) | Use transcript and measured silence; re-transcribe the cut before timing graphics. |
| Reframe a horizontal take or plan speaker/split geometry | [reframe.md](reframe.md), [layouts.md](layouts.md) | Keep the subject and fixed caption place coherent through crop changes. |
| Faithful subtitles and selective spoken emphasis | [captions.md](captions.md), [language.md](language.md) | Subtitle wording follows the audio; editorial opening copy has a separate role. |
| Show the real product, repository, reference or comparison | [broll.md](broll.md), [broll-effects.md](broll-effects.md) | Prefer actual captures and evidence; `Screen3D` supplies camera motion and `Typewriter` has its own established treatment. |
| Make a metaphor, count or mechanism understandable | [animated-broll.md](animated-broll.md), [motion-overlays.md](motion-overlays.md) | Draw the relationship with `clideo animate` and `PaperCard`. Keep sketchbook for non-tech metaphors or an explicitly requested sketch look; the tech/AI animation default is below. |
| Explain tech/AI with animation inside a viral split-screen edit | [spot-ink.md](spot-ink.md), [spot-ink-api.md](spot-ink-api.md) | Spot Ink is the default for “com animação” (“with animation”) in this context: isometric ink scenes, distinct subjects and continuous motivated motion. Preserve real screens/articles as evidence and reserve the opening headline, captions and proof together; explicit style requests win. |
| Give a title phrase or reaction its own beat | [viral-split.md](viral-split.md), [spot-ink.md](spot-ink.md) | `BrushTitle` remains the sketchbook treatment. In Spot Ink, `ScalpelTitle` succeeds it for a weights/parameters/neurons line; `ImpactTitle` serves a real reaction. Use the style's title rules and place these screen-owning treatments outside a competing independent opening headline. |
| A requested Noir look, dark cinematic title or organic letter morph | [noir-cut.md](noir-cut.md) | Use `clideo noir-cut` and its own preflight for the approved grainy cut-paper treatment. The backend emits opaque, silent 16:9 clips; compose them into the final layout and add the chosen audio separately. It does not supply portrait safe-zone placement or replace the default viral split. |
| A question/search, supplied comment, title, shutter, click or typing action | [approved-motion.md](approved-motion.md) | Select a specifically approved ID by narrative job. A family name does not approve other templates or fabricated results. |
| Move coherently between real application states | [morph-ui.md](morph-ui.md) | Preserve actual states and sequence; motion should clarify the transition. |
| Explain physical structure, assembly, hardware or spatial relationships | [blender-broll.md](blender-broll.md) | `clideo blender` creates and composites 3D b-roll; model only the parts needed to explain the idea. |
| Tell an illustrated character story | [animated-broll.md](animated-broll.md), [golden-hour-anime.md](golden-hour-anime.md) | Use the existing paint/storybook or anime route when acting and setting carry the meaning. |
| Create an ad, launch film or explainer from a brief | [create.md](create.md), [create-direction.md](create-direction.md) | Use its script, beat map, real screens and format-specific composition; do not force a talking-head split into a film without a speaker. |
| Produce narration or synchronize a generated voice | [create-voice.md](create-voice.md), [dub.md](dub.md) | Keep ElevenLabs/local narration and localization routes; validate the actual spoken output. |
| Repair/level voice, use music or reinforce a visible event | [audio.md](audio.md), [denoise.md](denoise.md), [sfx.md](sfx.md), [create-music.md](create-music.md) | Keep the existing voice chain, catalog, event cues and mix. Pair a cue with a meaningful action, not every cut. Follow the selected preset: Spot Ink calls for sparse, frame-exact SFX and an audible constant bed; an event list does not mandate sounding every event. |
| Normalize log footage or apply a deliberate color look | [lut.md](lut.md) | Match the input's color encoding before the creative look; inspect skin and critical product colors. |
| Learn from a supplied reference, then assess the result | [analyze.md](analyze.md), [qa.md](qa.md), [retention.md](retention.md) | Separate measurements from inferred creative choices; report only checks actually run. |
| Write the post copy and platform CTA | [post-caption.md](post-caption.md) | Keep platform post copy separate from burned subtitles and from the opening visual headline. |

## 6. Complete prompt examples

These are request examples, not scripts to insert into every video. File names are illustrative; inspect the files actually supplied. Speech and on-screen copy stay in the video's language even when the brief is in English.

**Viral edit with complementary hooks**

> Turn `take.mp4` into a Portuguese Reel and TikTok about the reusable settings component demonstrated in `demo.mp4`. Use my usual viral split-screen style. Choose the strongest complete recorded opening line and a complementary visual hook within roughly the first 3 seconds. Use the real demonstrated result for the visual promise; answer the opening question early, then explain how it works. Keep subtitles faithful to the take, protect my face and the shared safe zone, and select animations/SFX only where they explain an action. Record the hook choice and why in the edit plan. Deliver the finished video with its music to my Desktop.

**Educational short with deliberate reading time**

> Edit `tutorial.mp4` into a vertical explanation of the three settings shown in `settings.png`. This is for beginners following the steps, so prioritize comprehension over rapid cuts. Open with the task and the actual finished state, keep the settings in their real order and hold each readable state through its explanation. Preserve the spoken qualifications and use faithful Portuguese subtitles. Use a calm diagram only if the screen recording cannot explain a relationship. Do not add a separate opening headline.

**Long-form edit with continuity**

> Clean up `interview.mp4` for a long-form YouTube episode. Preserve the argument, qualifications and natural deliberate pauses; remove false starts and technical interruptions. Add accurate subtitles and chapter headings drawn from the discussion. Use a short contextual opening only if a complete recorded passage works without changing its meaning. Keep the interview layout and use occasional supplied diagrams where they clarify a difficult point. Do not apply the viral split-screen pacing.

**Created narrated product ad**

> Create a vertical product ad from `product-brief.md`, `approved-claims.md` and the supplied real UI captures. Use the profile's brand and narration settings. Design a spoken problem and a complementary visual outcome at the opening, demonstrate the actual workflow early, then end on the platform-appropriate CTA from the brief. Keep all claims within the supplied evidence. Use a clear UI transition or a 3D device only when it improves understanding. Align Portuguese narration, faithful subtitles, reading holds and visible-action sound cues; inspect the target platform's safe zones before delivery.

**Explicit sound-only exception**

> Create a sound-only product teaser from these real product captures. Use no narration and no spoken-caption track. Make the first frame communicate the product category, reveal the supplied feature through a readable UI sequence and finish with the CTA from the brief. Use a restrained music bed and sounds tied to visible actions. Preserve the brand direction and deliver the finished mix. This is a visual teaser, not a talking-head viral edit.

## 7. Final editorial check

- The resolved intent follows the request/profile/inference precedence, including explicit overrides.
- For a viral short, the opening's voice and picture work together promptly, or the plan explains a deliberate exception.
- The visual promise is supported; subtitles match audible words; examples and real evidence are distinguishable.
- The main answer arrives when useful, with enough time to read and understand it.
- The layout protects the face, faithful captions and target interface margins in the actual rendered sequence.
- Chosen effects explain something, and established audio, animation, 3D, color and create-mode methods remain available when relevant.
- Delivery reports the checks performed, any unresolved source issue and the output location, without promising virality.
