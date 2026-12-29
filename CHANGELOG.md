# Changelog

## Unreleased

- Stop leaving temporary files behind: `clideo transcribe` kept the sound of every take, `clideo setup` a copy of your projects, and the test suite its folders.

## 0.30.0 — 2026-12-29

- Rebuild the character example. Her hair had been cut out of a generated mesh and patched: 70 percent of the strands started in the air and a temple was bare. It now grows from her scalp in one flow from the crown over the ears and across the nape into one braid, as in a new reference set that shows her from six sides. The movement uses gravity at her real size and a calm turn of the head, and each earring hangs from the hole in its lobe.
- Add `clideo style hair-check`. It fails when strands do not start on the head, when part of the scalp is bare, or when an earring, clip or hat is loose or drifts between frames. The character guide asks for it before the first picture is shown.
- Add `clideo style views` (outline of the model against its references from every side, with a board of what is missing and what is too much), `clideo style pairs` (picture and render cut into the same enlarged tiles) and `clideo style scan` (a turntable video becomes a rough textured model and its cameras, with Apple's photogrammetry on the Mac).
- The character guide starts from a reference set that agrees with itself: one approved picture, six views in one sheet, a full turn as video, a scan. It lists the gates a model has to pass before anyone sees it and the faults already made.
- `hair-check` also fails when hair lies so flat on one side that it looks shaved.
- Rewrite the solver behind `clideo style hair-motion` as position based strands in small steps. It cannot add energy, so hair no longer trembles at rest. `--metre` sets how many scene units make one metre, so gravity is right for the size of the head. The groom settles before frame 1. The report adds `sag`, `jerk` and `headDegreesPerSecond`.
- Rewrite the hair and motion parts of `character-from-art`: how to grow a haircut that covers the head from every side, hang jewellery and time a head turn, with a table of faults and their causes.
- `short-request.md` asks for real points of attachment and for gravity and timing at the real size of the thing.
- Add `clideo score`: original music from a score written by hand as JSON. It fetches recorded instruments (43 from VSCO 2 CE and VCSL, CC0, or your own), measures their pitch, onset, steady part and loudness, and plays them with phrases, real attacks and releases, joined slurs, alternate takes and shared timing. Chosen beats land exactly on seconds. Every player has a seat in one room. It writes 24-bit stems that add up to the mix sample by sample, a master and a report with the balance of every section.
- Add `clideo score master` and `clideo score measure`: small tonal moves, mono bass, light glue, a true-peak limiter and measurements that agree with FFmpeg. The master stays quieter than its target rather than crush the peaks, and says so.
- Add `clideo lips`: word times become mouth shapes for every frame, by rule for Brazilian Portuguese and approximately for English, with ARKit names and nine 2D drawings. p, b and m always close; the check fails when one does not. `clideo lips apply` keys the shape keys of a face in a copy of the .blend.
- Rewrite `studio-score.md` and `studio-sampler.md` around the tools, add `score-format.md`, add lip sync to `studio-voice.md`, and ship an original example piece, `examples/score/`.
- The face always stays in the safe zone. `clideo reframe` now finds the cuts in the source and starts a new framing at each one, keeps the same person across them, and holds still when a face is lost for a moment. It punches in only when the whole face, not just the eye line, needs it to clear the platform's interface and the captions, and adds room above a take that has none over the head (`--no-fill` turns that off). It also follows a face in a take that is already vertical. New options: `--platform`, `--captions`, `--max-zoom`, `--bridge`, `--no-cuts`, `--subject left|right`; `--zoom` is `auto` by default (`--zoom 1` is the old behaviour).
- Add `clideo faces VIDEO`: finds the faces in any finished video and fails, with a contact sheet and a suggested fix, when the main one is cut by the frame, under the interface of Reels, TikTok or Shorts, or behind the captions. Required before delivery in `qa.md`. Split layouts, tiny faces, slides and short cutaways do not fail.
- `clideo check` reads an optional `stage` (geometry and segments) and names the zooms that would push the face out of the safe zone, before anything is rendered.
- Add `clideo deadtime`: takes the waiting out of a long recording without a review step. It cuts only where the sound is quiet, the picture is still and nobody speaks, explains each cut, lists chapters and short candidates, moves the words to the new timeline and renders the rough cut with crossfaded sound.

## 0.29.0 — 2026-12-28

- Add `short-request.md`, read first when a request is only a sentence or two: how to fill the brief from the profile and defaults, research the real thing one to one, cover the details a user should not have to list, and judge the first delivery before showing it. Two agents with no context tested it on one-line requests; their findings fixed contradictions between older guides (when to stop, target length, silence threshold, versions without music, brand versus personal pieces).
- `qa.md` gets a check list for transparent inserts, and `flicker.py` also lists sudden arrivals and empty frames.
- Rebuild the 3D b-roll example "Meu servidor de IA local" with real products, modelled from photos and manuals: ZOTAC RTX 3090 Trinity, Ryzen 7 7800X3D, TUF Gaming A620M-Plus WiFi, FURY Beast RGB DDR5, NVMe SSD, EVGA SuperNOVA 1000 G6, DeepCool LE360, six PCYES Sangue Frio fans and a dual-chamber aquarium case. Every cable goes to its own header. The film now runs 22 seconds and ends with a power-on: current along the cables and tracks, sparks, LEDs that fill, moving air. The card lights where the real one does: the side bar and the emblem on the backplate. Its circuit board is measured on a teardown photo, down to the chip resistors, the print and the PCIe pairs (`trinity_pcb.json`).
- Add `clash.py` (which parts pass through each other, on any frames of a Blender scene) and `finish.py` (lens glow that also reaches the alpha) to the b-roll examples.
- Add `flicker.py`, which finds one-frame render faults in a finished film, and use it on the example: two frames had lost the motherboard's small parts.
- Score the example with ElevenLabs effects: `sfx-cues.json` holds the prompts and `mix_sfx.py` the placement and the mix.
- `clideo blender encode` writes and tags BT.709. Transparent masters were converted as BT.601 without a tag, so reds and greens shifted in HD players and editors.
- Add `--premultiplied` to `clideo blender encode` and `comp`, for editors and players on a Mac: Apple's decoder reads alpha as premultiplied, and straight masters showed glaring halos round glows there.
- Add two sections to `blender-broll.md`: modelling a real product from photos, and light, glass and energy inside a transparent render.

## 0.28.0 — 2026-12-28

- Redo three studies against their references. `organic` is now a pan of four eggs with faces, two-tone cel light, sketch marks, boiling ink and a ring of drawn fire. `voronoi` is the plain cube and ball of its tutorial in soft gouache, under a light that circles once per loop. `painterly` reads as oil instead of clay.
- Add `decal` (pen marks ray cast onto a mesh), `fire_ring` and a hard `cel` ramp to `organic.py`, `fade` and `span` to the Voronoi `paint`, and Stroke Variation plus a `silhouette` amount to the oil shader.
- Add `clideo studio character-from-art`: the order, gates and known faults for turning one approved picture into a 3D character.
- Add `clideo style hair-motion`, a guide-hair solver that keeps the haircut, for any Curves groom, and `clideo style angles`, a sheet of ten sides plus close-ups. `art_camera.py` seats meshes generated from the same picture along its lens rays.

## 0.27.0 — 2026-12-28

- Render every React composition with HyperFrames 0.10.79 (Apache-2.0) in place of Remotion. Existing compositions keep their imports: `"remotion"` resolves to CLIdeo's own frame API. Still caption frames match the previous renderer within 1/255. `clideo render` now writes MP4, alpha WebM and ProRes 4444, single PNGs and PNG folders, takes absolute media paths and tags BT.709. Node 22.19 or newer is needed to render. Run `clideo setup` once to update a workspace. Cinetic films keep their own isolated runtime.
- `clideo setup` keeps your own files beside CLIdeo's in the workspace, such as a component your projects import. It used to delete everything outside `projects/` and `fonts/`.
- Copy the files a composition uses from the workspace's `public/` into the render project. HyperFrames answers 404 for links that leave the project, so local faces such as Chamberi stopped a render after 45 seconds.
- Add `clideo hyperframes` for native HTML motion (local commands only, telemetry off), `clideo studio motion` and an offline kinetic title template.
- Add `clideo style` with a pastel prop, eight procedural FX, a Quick Liquid to Alembic round trip, a contact rig, Grease Pencil Line Art, a compositor group and a Three.js MP4 renderer. Include isolated integration checks, synthetic previews, Mac measurements and six on-demand guides.
- Add three painterly engines: procedural oil for Cycles + AgX (`clideo style painterly`), brush strokes baked into normal maps (`brush-normal`, and `paint-normals` for a saved prop, with a tangent re-bake for rigs) and a texture-free Manhattan Voronoi for EEVEE (`voronoi`). Seamless brush maps are generated locally (`brushes`).
- Add a stylized character module: hygiene report and repair (`clideo style hygiene`), skin, four-part eye, dual-engine hair and combined-normals node groups, a four-step groom on Blender's own hair assets, clothing and eyelid helpers, and a 360 degree stage with Light Linking.
- Add motion without a rig: noise-driven shape keys, soft lattices, edge particles, scatter that asks for animated blades first, boiling Line Art and a soft compositor finish (`organic`).
- Blender studies, audits and tests now run in their own profile. Their scene reset used `read_factory_settings`, which in 5.2 deletes the Python packages of the user's installed extensions. A normal Blender start rebuilds them.
- Rebuild the README around a visual matrix: thirteen looping previews with engine, use, limits, host and command, regenerated by `scripts/build_readme_showcase.mjs`.
- Extend `studio audit` with optional arc, smear and IK/FK switch checks.
- Route briefs, recorded edits, inserts, full 2D and 3D films, ads, scoring, sound design, VFX and colour to individual guides. Keep the existing spec, plan and renderer contracts.
- Add `clideo studio` tools for rational shot and cue timing, labelled frame selection, sample performance, stem assembly, Blender contact / rotation / surface checks and offline render assignments.
- Document camera, story, colour, motion, licensed add-on choices, voice and lip sync, Foley, original sample scoring, distributed rendering and shot review. Include a reproducible Blender study and agent research notes.
- Add `finalize --copy-video` for verified H.264 yuv420p picture and stop if a video encode fails. Keep audio-only mastering for audio inputs.
- Align handoff guidance with a single cleared mix. Check Flow capabilities and cost on the current account.
- Add optional offline SmolVLM2 descriptions to `clideo analyze` on Apple silicon. The report and JSON relate each description to the measured shot and sampled frames.

## 0.26.1 — 2026-11-18

- Fold the full Plutus Media "The Viral Hook Vault" (34 templates + 300 hooks + 5 insights; counts reconciled: 34 + 300 = 334) into `references/hook-library.md`: template slot examples and the concrete tactic per insight (specific visual detail, emotion in delivery, contradict common advice, interactive curiosity, achievable transformation, 3-5 variants per week). Vendor statistics stay marked as unverified; no hook list is republished.
- `references/sources.md` records the vault PDF as a source.

## 0.26.0 — 2026-11-18

- Add **topic-to-script** for Create mode (`references/create-script.md`): when the user gives only a topic or niche, the agent runs intake from the profile, niche research (outlier ranking against each account's own average, competitor teardown, hook/format/sound harvesting with lifecycle stage), a claims ledger, 6–10 hook candidates chosen by recorded criteria, the script and beat map, content QA, and a private learning loop. A social-video search MCP is optional and is never connected without the user's approval.
- Add `references/hook-library.md`: hook anatomies, template patterns and ten categories with when-to-use and risk. Example hooks from the source are structures only; every slot must be filled with a verifiable fact, and fabricated testimony, fake insider stories and unprovable income/health claims are excluded. The source's engagement figures are recorded as unverified priors.
- `SKILL.md`, `references/create.md` §1 and `references/sources.md` point to the new references (sources: two public X articles, 2026-11-17).

## 0.25.1 — 2026-11-11

- Carry the Graffiti Cut review lessons into the general references so they apply to every edit: forced-aligned captions and three measured post-render checks (`workflow.md`), line tails, other voices, back-timing and wrong rotation flags (`cutting.md`), drops on picture cuts and song re-cuts on bar lines (`audio.md`), real camera shutters (`sfx.md`), drawn marks, labels and people frames (`qa.md`).
- Add `examples/graffiti-cut/source/verify.py`: lines re-transcribed from the final next to the plan, caption-to-heard offset, each drop measured against its cut (non-zero exit when a drop is off).

## 0.25.0 — 2026-11-11

- Add **Graffiti Cut** (`references/graffiti-cut.md`, approved 2026-11-11 on the Consta / Hackathon Saúde HCFMUSP reel): farm aura for a group or event story with a hand-made layer — ink sketch boiling at 12 fps and tracked to its target, spray lettering with paint runs, two-colour halftone and paper cut-outs, torn-paper wipes, film burns, polaroids over their own blurred photo, a real-clock timer. The reference records the approved script order, the sound rules (both drops on picture cuts, real shutter on every fast cut, natural line tails, instrumental under voices), forced-aligned captions and every correction from the review rounds.
- Add `examples/graffiti-cut/`: the approved cut's timeline, grading, art kit, tracked annotations, compositor, Vision person cut-out tool, aligned captions, audio builder and review tools, with the measured checks.
- `references/farm-aura.md` points to Graffiti Cut for multi-person stories.
- Add `references/ugc-phone-pov.md`: the approved method for generated-creator reels with a thumb-driven iOS POV demo (posted Keymatic "Afiliada, QUERO" reel, 2026-11-09) — voice rules (no time-stretch, no single-word patches, native take voice over clones), selfie-take prompting, plate-first gesture mapping, iOS layering/notification details, caption and delivery checklist.

## 0.24.0 — 2026-11-09

- Incorporate pinned Cinetic source as a subordinate motion toolkit with upstream integrity metadata. CLIdeo remains the single director; existing approved styles, real UI, narration, captions, Blender and constant-bed audio remain authoritative.
- Add `clideo film list|new|setup|check|render|still|inspect|events|cues`: isolated locked Remotion projects, editable upstream type/seams/scene source, frame-derived events and opt-in SFX cues for the existing mixer. Required checks propagate failure; decoded frame/codec checks and observed alpha distinguish technical acceptance from visual/editorial review.
- Autonomous direction now owns planning, capability mixing, primary clock selection and internal correction for a requested finished video. Plan-only and requested review flows remain explicit; user permissions and missing essential facts still constrain execution.
- Add agent-first direction/capability/scene documentation, CLI guides, public-command regressions and an illustrative editable example. The shared engine dependencies are unchanged.
- [Integration and validation evidence](docs/validation-0.24.0.md), including real rendered type/seams, observed alpha, authored GPU 3D, mixed audio trimming and installed-skill verification.

## 0.23.1 — 2026-11-06

- Discover private GitHub releases through the existing authenticated `gh` CLI when anonymous release discovery fails. Public repositories retain the anonymous path; release checks never read or print credentials or change repository visibility.
- Report inaccessible release metadata as an access/network check failure, rather than claiming no release exists. Cache only successful results, preserve previous cached notices on failure, and prevent `update` from reporting up to date when the latest release cannot be determined.
- [Regression and integration validation](docs/validation-0.23.1.md).

## 0.23.0 — 2026-11-06

- Add `clideo doctor`: focused, read-only dependency preflight for planning, rendering, transcription and mixing, with actionable JSON results and failure exit statuses. No setup, release checks, browsers or model downloads. Route agents through preflight rather than repeating setup on an active shared workspace. Existing edit/render behavior is unchanged.

## 0.22.0 — 2026-11-06

- Native `clideo reverse` reference reconstruction: start, source-rate events/flash candidates, consecutive full-resolution frame/ROI strips, ink bounds, cropped subclips with provenance, editable local layer projects, validation, Pillow/FFmpeg rendering and every-frame spatial/cut/duration/audio comparison. Keeps rational fps and picture-owned duration; rejects VFR reconstruction and existing destinations.
- Complete agent reconstruction workflow plus portable video craft guidance and a pinned HyperFrames engineering/skill study. No HyperFrames runtime, paid services, telemetry, migration or copied upstream source. Existing analyze/edit/create workflows remain compatible.
- Fidelity/editability limits are explicit: the agent rebuilds content, start creates pending shots, media internals are not native layers, candidate cuts/SSIM/audio-energy lag require review.

## 0.21.0 — 2026-11-05
- "gere os sfx" is enough: `references/sfx-design.md` is the agent's sound-design procedure — spotting the picture's events, library first, a cue sheet, prompt formula and starting values per event, takes and cost, measured checks, placement and loudness families, hand-off.
- `clideo sfx gen --cues CUES.json [--plan AUDIO_PLAN.json]`: generates a whole cue sheet; `--takes N` keeps the cleanest take by measurement (tail, noise floor, onset); lead silence trimmed to 5 ms before the onset; cues appended to the audio plan for `clideo mix`.

## 0.20.0 — 2026-11-05
- `clideo sfx gen "PROMPT" OUT.wav --dur S`: ElevenLabs sound generation is the default SFX generator (48 kHz WAV, onset/peak printed, copy + sidecar in `~/.config/clideo/sfx-generated/` for `sfxlib`); `--dry-run` shows the request and the cost. Sonilo becomes optional (`sfx.md` §1, §6).

## 0.19.0 — 2026-11-05
- `examples/farm-aura/`: complete archive of the approved Farm Aura reel and Keymatic sting (sources, edit plans, caption specs, timings, sound levels, mistakes); private media listed with hashes in `~/.config/clideo/farm-aura/manifest.json`.
- Noir Cut as a style (`noir-cut.md`): recolour, keep Noir's own flow, lock the word box, morph letters in place to a brand wordmark, inpaint erased letters.
- `sfx.md` §6: Sonilo generated SFX on a measured action map, engineered by measurement (realign, re-cut grains, linear gain + limiter, momentary-loudness families).
- `create-voice.md`: cloning the user's own voice with an ElevenLabs instant clone.
- Farm Aura sting: golden-ratio lockup measured on ink; engineered sound design (one segmented Sonilo video-to-sfx pass realigned to measured events, notification-pop sound identity, no hiss bed, linear gain + limiter).
- Farm Aura sting: grain and TV look dissolve into a solid resting frame as the slogan arrives, with a soft low whoosh; the sting's audio is peak-limited.
- Farm Aura ending: the logo sting continues Noir Cut's own word assembly, then morphs each letter in place (word locked in Noir's box, no growth) through cut-paper typefaces to the official wordmark in the brand colour; TV look across the whole sting, fading out at the end; slogan holds to the last frame.
- Farm Aura preset (`references/farm-aura.md`): the approved, posted cinematic founder edit — letterboxed 16:9, raw Snapchat-roast opening, B&W burst and blackout, cut-paper 0,01 % counter, accelerating beat-grid cuts, dead stop and drop, static-LUT grading (a per-frame luma key in Resolve flickered), sustained-silence voice cuts, Noir wordmark ending.
- Captions keep one fixed place: `CaptionCard` no longer drifts the whole card upward while it fills; only each word rises into its own slot. The old settle stays behind `settle` (off). Rule from Matheus, 2026-11-04.
- Music is a constant bed in every reel and film (never ducked or automated); deliberate stops/drops stay editorial cuts. `SKILL.md`, `audio.md` and `viral-split.md` updated.
- Golden Hour Anime: shared low-greeting action keeps the elbow outside the shoulder throughout approach and return, with depth-foreshortened joints and a rounded silhouette. Fixes the inward elbow from selecting the lowest 2-D IK solution in the product-carousel film. Invalid contacts fail explicitly rather than stretching the arm.
- Backport the accepted coffee correction: same-side handle grip, wrapped fingers and thumb, cup pitch and mouth contact. Existing phone, rope and wave poses keep their defaults.
- Add gesture regression tests and rig panels for both contact sides and cup phases. Character fixes now explicitly require repository updates and selective propagation to installed copies, not only a local film patch.

## 0.18.0 — 2026-11-04
- Consolidated release built on 0.17.1: retains the approved Spot Ink style, CRIAs outline captions, Ink logo/banner and Noir Cut renderer, profiles and routing, together with the approved motion and editing-intent additions below.
- Intent-driven authoring: viral short, long-form, ad and standard workflows have explicit precedence and capability routing. New narrated viral shorts use a complementary visual headline while speech captions remain faithful; explicit verbatim/none requests override that default.
- Additive `editingIntent`, `hookStrategy` and `openingHook` plan support, stable automatic placement around platform UI/captions/measured protected regions, readable type bounds and real timeline/geometry checks. Starter compositions forward the new fields; old specs retain their behavior.
- Retention guidance now favors an early useful answer and motivated changes, with a primary-source evidence note separating cognitive findings from unsupported viral claims. Shared-engine coordination is documented for parallel agents. [Integration and validation record](docs/validation-0.18.0.md).
- Approved motion selection: an agent-facing guide and catalog map narrative intent to eight explicitly reviewed choices, with use/avoid examples, provenance and pending variants kept separate. The existing viral-split default remains in place.
- `clideo motion list|render|import|resolve|cues`: five original configurable scenes rendered natively with Pillow/FFmpeg, private exact-hash media resolution, and frame-derived typing/click cues for the existing mixer. Commercial source files stay private; the shutter approval covers picture only.
- Native scenes validate text fit, protected rectangles and dimensions; deterministic frame rendering supports contact-sheet QA. Private imports lock their registry, and cue output preserves its input. Setup installs Pillow 12.2.0.

## 0.17.1 — 2026-11-04
- The README banner and the logo redrawn in Spot Ink: an SD card painted in one strong orange under boiling ink, a pencil passing across it and drawing the cut (an animated GIF banner, a still, the 1024/256 logo); source `docs/logo/ink/clideo-logo.tsx`; the sketchbook logo kept in `docs/logo/sketchbook-v1/`.

## 0.17.0 — 2026-11-04
- **Noir Cut / Noir** — the user-approved native 16:9 animation style: dark textured paper, one brief introductory explosion, focused organic letter morphs, material-specific grain and electric highlights. The MATHEUS calibration is the approved composition reference; Pulso and Caos vira caminho remain documented rejected experiments.
- `clideo noir-cut check|render|sound`: Python/FFmpeg rendering, deterministic drawing and sound, vector profile/font/package preflight, alternate single-word titles and audio-only finalization with picture stream copy. Profiles contain measured source contours with explicit provenance; the source movie, raster frames and reference audio are not render dependencies.
- Docs: Noir/Noir Cut routing, runtime guide, source/workflow/approval/validation records, approved GIF in the README and animation guide, and a combined **14-style** catalog retaining Spot Ink and its v3 example. Existing presets remain unchanged.
- Validation: actual native PNG/H.264/stereo WAV CLI outputs, failure-before-write checks, frame/texture/morph regressions, full delivery decode and independent inspection of all 341 calibrated frames. Preserve the current shared engine while release type-checking in an isolated workspace.

## 0.16.0 — 2026-11-04
- **Spot Ink v2** — a new animation style approved by the user ("AMEI", "achei perfeito") on the reel "O GPT fez uma cirurgia em outra IA": sketch + anime + isometric 3D in ink — white paper, black ink that boils on twos, manga hatching and focus lines, two spot colours painted under the line off register (one per subject), a dark "inside the machine" paper, brand robots (the Keymatic robot's build with each brand's traits on head and chest, marks never mirrored) and the AIs as living light (filament cloud with a neural net, rotating filament orb, lightning tendrils). It is now what "com animação" means on tech/AI topics in the viral split-screen preset.
- Engine: `lib/spotink.ts` (paper, ink, spot, hatching, labels, stamps, the robot v2 with continuous limbs, real hands and tools in the grip, `robotRig`), `lib/spotink3d.ts` (orthographic solids under an orbiting `Cam3`, faces to draw into, painter's order), `lib/spotinkEnergy.ts` (`energyCloud`, `energyOrb`, `tendril`, `burst`, glows, `paperDark`), `lib/spotinkMotion.ts` (ease-and-whizz curves, closed-form springs, keyframe tracks, a 2D camera with whip smear, polygon morphs, squash/stretch, stagger), `lib/displayFonts.ts`; components `SpotCanvas`, `ScalpelTitle` (a word assembled from weights and cut by a scalpel of light — the successor of `BrushTitle` on tech lines), `ImpactTitle` (manga impact title drop for a reaction), `PunchCaptions` (cartoon caption cards for a few words). Deterministic; ~16–25 ms per frame on an M5.
- `clideo setup` copies the display faces Akira (the user's licence), Big Shoulders Black and Bebas Neue (OFL) from `~/Library/Fonts` or `/Library/Fonts` into `public/fonts-local/` when present (a missing face is a warning).
- Docs: `references/spot-ink.md` (look, rig, motion and geometry rules, the scene contract, the dev harness, briefing one agent per scene, the title cards, and the author's notes v1 → v2 → v3 as rules), `references/spot-ink-api.md`; `viral-split.md` §5/§6 (speaker always in the lower half, motion that never rests, CRIAs captions with punch cards on a few words only and never over the best animation, very few frame-exact SFX, an audible constant music bed, the wide film shot); `animated-broll.md` styles table; `templates/spot-ink/` (scene skeleton and dev harness); the example `examples/spot-ink/gpt-cirurgia-ia/` (composition, six scenes, captions, cut and caption scripts, beats) and the rig sheet `examples/spot-ink/spotink-sheet.tsx`; a guide section with the rig sheet, energy entities and the reel, a README gallery row and a use case.
- Captions: `CaptionTrack`/`CaptionCard` take `contrast: "outline"` (thin dark outline + denser shadow) so the CRIAs track reads on white panels; the example's v3 uses it, with `PunchCaptions` on four words only.
- Tests: the Spot Ink motion kit is a pure function of time — curve ends, springs settling, track holds, camera keys and log-space zoom, morph end shapes, stagger caps (96 pass).

## 0.15.2 — 2026-11-03
- Golden Hour Anime cast (rig v2), after the user's review of the second Keymatic anime film: limbs are one silhouette from shoulder to fingertips (the ink of every part stroked first, the union filled on top, shaded through a nonzero clip — `cel()`'s even-odd crescents left stripes in fingers and a ring at the wrist); real hands (palm, four fingers of different lengths as phalanx chains with round tips, nails, joint creases); sleeves that grow out of the tee without a seam; sitting with the lap behind the knees; the wave rocks the forearm at the elbow (`waveArm`, `botWaveArm` — the robot's forearm goes up and out so the mitten clears its head).
- Hands: the thumb's side follows anatomy, never the wrist's position (`thumbSide`: palm to the camera and fingers up → towards her midline; flips for fingers down, the left hand and the back of the hand) — before, it swapped sides when a hand crossed the body. Grips wrap what they hold: `hold` (a phone shown to us, the wrist turning it upright, the thumb on the near edge, three fingers round the far one), `grip` + `holdAngle` (a fist round a rope, the thumb over the index, the rope through the fist), `pinch` (a card or stack by its edge), `cradle` (a phone seen from its back, held to type), `flat` (palm down on a surface); `herReach(..., { elbow: "down" })`.
- New example approved by the user: **"Keymatic — no horário certo"** ("right on time", `examples/golden-hour-anime/keymatic-scheduled`): a 30 s sequel about scheduled posts with the same cast — seven shots, three dissolves, a clothesline of painted post cards with clocks, a time-lapse launch on each hour, a rope swing over the valley, a neighbour posting by hand at a window; it reuses the first film's cast and sets. Docs: a guide section with its GIF, the film with its effects and the rig sheet.
- `props2.ts`: post cards, pegs and line, wall clock, sunhat, upright phone, rope swing. `keymatic-rig-sheet.tsx`: wave, phone in hand, sitting, the swing and a right × left hand matrix — render it after any change to the cast. A 6.5-head "realistic" body was tried and rejected by the user; the proportions stay as approved (`references/golden-hour-anime.md`, Character rig rules). The example film's shot files keep their original staging.

## 0.15.1 — 2026-11-03
- `clideo update` without a version now reads the latest release from GitHub when it runs; the background check's cache is only a fallback when GitHub cannot be reached, and it never installs a release older than or equal to the installed one (ask for a version to downgrade on purpose). Before, it installed whatever the cache held: a cache stuck at v0.10.0 replaced an installed 0.15.0 with 0.10.0. Test: the update target in the stale-cache case (91 pass).

## 0.15.0 — 2026-11-03
- **3D b-roll in Blender** — realistic hardware and product shots rendered in Blender Cycles with a transparent background and laid over the take. `clideo blender probe | render | encode | comp`: a scene is one Python script that builds and animates everything (the scene contract, `references/blender-broll.md` §2); `render` builds it and renders RGBA PNG frames on this machine's best GPU (OptiX > CUDA > HIP > Metal > oneAPI > CPU, resumable with `--resume`, the studio HDRI downloaded from Poly Haven, CC0); `encode` makes a ProRes 4444 master with alpha and reports the measured alpha range; `comp` lays the overlay over the take from a time, sized to it, with SFX and/or the take's audio.
- Example approved by the user: **"Meu servidor de IA local"** (`examples/blender-broll/servidor-ia-local/`) — an RTX 3090 flies in, explodes into its layers, the camera closes on the GPU die and its 12 GDDR6X chips, it closes with fans spinning and the light bar on, then the PC assembles Transformers-style (motherboard, CPU, RAM, 360 mm AIO, PSU, the GPU into its slot, case fans, an aquarium case), powers on and turns; all parts procedural at real dimensions; 540 frames at 1080×1920 in 35 min on an RTX 3090. `examples/blender-broll/starter.py` is the minimal scene to copy.
- Look rules learned on it (`blender-broll.md` §4): render the full 9:16 frame so parts enter through the real edges, the object below the chin (`shift_y`); ease and whizz `cubic-bezier(0.9, 0, 0.1, 1)` baked per frame; black hardware lit from above and the sides with the key hidden from glossy rays; fan speeds clear of wagon-wheel stalls; parts leaving for a close-up go far off.
- Docs: a guide section with a GIF, frames over the take and the clip with sound; README gallery tile. Tests: frame specs, HDRI sources, install paths, and encode/comp through real ffmpeg on generated RGBA frames (90 pass).

## 0.14.3 — 2026-11-03
- Typewriter (pack look): every letter now appears exactly where its typebar hits the paper. 0.14.2 printed letters at the line's end (x ≈ 1555 at 1920) while the photographed typebar strikes at x ≈ 625, about 100 px above the print line, so letters and the striking piece were out of step (reported by the user). The geometry now comes from the template's project file (`Typewriter CC (16.x).aep`, a copy read as a RIFX container: layer parenting, transforms, expressions, the text document): machine frames 22.2 % low, the print line 34.1 % below the plate's top, Cutive Mono with the template's −25 tracking, a line feed of 1.667 type sizes, the bail riding the carriage but not the feed, and the template's ending — a line feed, then a linear slide that centres the text. The carriage moves the paper one column left as each typebar falls (1.5 frames after the impact), so the line grows to the left from the strike point; the type size shrinks only as far as keeps every typed letter inside the frame (the template lets long lines run off the left edge). Portrait slides the machine sideways so the strike point sits where the text fits.
- `clideo typewriter-pack` measures each strike sequence's impact frame (soundeleon: 2, 2, 3; it was 2 for all, so one key showed the letter a frame early) and the strike point (0.325 of the width; `--strike-x` overrides). Packs made before keep working with the measured default.
- Pack typing defaults: `returnS` 0.7 (the template's 10-frame line feed and 10-frame slide), shared by picture and sound (`PACK_TYPING`). A frame-rounding slip that sometimes showed the frame before the impact is fixed.
- Geometry moved to `lib/typewriterCarriage.ts` (pure); tests: every letter is centred on the strike point at its impact, no letter leaves the frame at any instant, the text ends centred (16:9 and 9:16, one to three lines); the importer's measurements (84 pass).

## 0.14.2 — 2026-11-03
- Typewriter (pack look) now moves exactly as the After Effects template does (measured on the template's own playback): the line's end stays at a fixed strike point while the carriage — paper, text and the bail together — moves one column left per letter, so the text grows to the left and ends centred, readable the whole time; the machine stays still. 0.14.1 struck every letter at the machine's type guide, which carried long lines off the screen (reported by the user). A carriage return never carries a typed line out of the frame; the final carriage return is gone (the bell stays).

## 0.14.1 — 2026-11-03
- Typewriter (pack look): the carriage now follows the writing like the machine and the After Effects template — every letter is struck at the type guide and the paper moves one column after each impact; a carriage return slides it back and feeds a line; the bell after the last letter returns the carriage so the line starts at the guide (or only as far as keeps a long line inside the frame). Before, the letters appeared in their final place away from the striking typebar (reported by the user). `follow: false` keeps the old still, centred text; `endBell: false` skips the final return and its sound.

## 0.14.0 — 2026-11-03
- **Golden Hour Anime** — a new animation style approved by the user: a hand-painted golden-hour anime film painted per frame in code (low sun, painted cloud bands, multiplane depth with aerial haze, foliage of leaf dabs, cel-shaded characters with a warm wobbling ink line, bloom, split tone, grain), deterministic and cached per render worker (~25 s for a 20 s 1080×1920 film on an M5). `engine/remotion/clideo/lib/anime/` (the generic painter library: sky, clouds, town, foliage, brush, cel, ink, light, camera, fx, finish), `references/golden-hour-anime.md` (look rules, techniques, how to make a film), `examples/golden-hour-anime/` ("Keymatic — golden hour": the robot and the creator, 7 shots). The look was studied from the short film "The Moss Keeper"; no code, frames or assets were copied.
- Docs: 12 named animation styles (grid GIF with Golden Hour Anime, table, guide section with a GIF and the film with sound), README gallery tiles for Golden Hour Anime and Painted Storybook, a use case.
- Test: the anime library's seeded randomness (77 pass).

## 0.13.0 — 2026-11-03
- **Morph UI · Mono and · Flood** — a new animation style: one UI shape, never cut, morphing through app states on a song's beat grid, cursor-driven (clicks, direct-manipulation drags, liquid two-edge indicators), the camera zooming per state, looping. `engine/remotion/clideo/lib/morph.ts` (closed-form springs, cyclic tracks — any frame renders alone and the loop's last frame equals its first —, colour floods from the cursor), `references/morph-ui.md` (rules, workflow: state list on the grid first, one frame per beat, 240 fps + 4-subframe blend to 60 fps), `examples/morph-ui/` (Mono: button → … → toast; Flood: Keymatic's real flow, `variant` and `startBeat` props). Geist/Geist Mono via `clideo setup`, `uiFaces()`. Credit: the open template by @twoclipping; all code is CLIdeo's.
- **`clideo beatgrid`** — BPM, first beat, bar starts and where the song reaches full level (spectral flux, kick-weighted so off-beat hi-hats cannot shift the grid, frame times at window centres). Measured: 125.0 BPM on the reference track; a generated 120 BPM kick track within 20 ms.
- **Typewriter, the After Effects opener look** — `Typewriter` gets a pack mode that matches soundeleon's "Typewriter" opener frame for frame with that template's own assets: photographed typebar strikes (a sequence per letter, the letter on its impact frame, the space bar's sequence on spaces), paper and ink textures, the paper bail, a measured grade (paper ≈ RGB 159, ink ≈ 88, corners ≈ 38 %, machine framed 22.8 % low), flicker, grain, weave, paper jolt; 16:9 as the template and 9:16 with a carriage-return paper feed. **`clideo typewriter-pack`** turns the template's assets into a local pack (never shipped). Cutive Mono (the template's face) is the default font; the bell after the last letter is a new cue.
- **`clideo finalize`** — loudness by a measured gain, with a tanh soft clip and a 4×-oversampled limiter only when the gain would push peaks past the ceiling; the encoded AAC is re-measured and corrected until true peak ≤ −1 dBTP (≤ 5 rounds, best kept). AAC 256k, AudioToolbox `aac_at` when available. Fixes spiky SFX-only clips that came out at +0.8 dBTP (now −2.8 at −14.3 LUFS); voice reels unchanged (−14.1 / −2.1).
- **Docs** — the 11 animation styles named in one place (grid GIF + table: the 8 drawn styles, Painted Storybook, Morph UI · Mono, Morph UI · Flood); the README gallery's duplicated "Drawn b-roll" tile replaced by Morph UI; typewriter and Morph UI sections in the guides; use cases for both.
- Tests: Morph UI tracks and floods, beatgrid, typewriter-pack, the end-bell cue (76 pass).

## 0.12.1 — 2026-11-03
- Content engineering now drives the edit, not only the final check: the edit plan carries a **retention map** (topic by 3 s, ≤ 3 s without an interrupt, re-hook ~40–55 %, payoff 60–85 %, send moment, ending/loop, length — each with its planned time; a rule the take cannot meet is named with the reason) — SKILL.md step 2, `workflow.md` §2; `qa.md` adds the `clideo retention` table to the Gate 2 report.

## 0.12.0 — 2026-11-03
- **TikTok post captions** — `references/post-caption-tiktok.md` from the author's TikTok research dossier: evidence levels (official / historical / ads guidance / practice), For You vs Search, five layers, anatomy and length classes, 20 hook mechanisms, a TikTok search method (Creator Search Insights, content gaps), 2–5 relevant hashtags as an editorial default (not a TikTok rule; no `#fyp`), CTAs with no comment → DM promise unless tested on TikTok, retention coupling, Instagram → TikTok adaptation, a 100-point rubric (85 to pass, critical failures), analytics without false causality, sources O01–O13. `post-caption-tiktok-evals.md`: the 18 acceptance cases, adversarial and maturity tests, pt-BR examples with glosses, a worked demo on the "5 repos" reel (`examples/five-repos/post-caption-tiktok-{search,saves,comments}.txt`).
- **Per-platform pipeline** — `post-caption.md` is now the shared method and router: the delivery target (`safeZone` or the request) decides the caption(s): Reels → Instagram, TikTok → TikTok, `all-platforms` → both, each written for its platform; files `artifacts/post-caption-<platform>.txt` and `~/Desktop/<title> - legenda <platform>.txt`; response modes (caption only, variants, complete, research). The Instagram rules moved unchanged to `post-caption-instagram.md`. SKILL.md step 8, workflow, create mode and language notes updated.
- **`clideo post-caption --platform instagram|tiktok`** — TikTok: hashtag count and length are warnings (editorial default, unverified limit), a comment → DM promise is an error without `--dm-verified`, `--search TERM` checks the opening, `--allow-trend-tag` for a video about a trend tag; both platforms: engagement bait and unverifiable/template claims are warned.
- `sfx.md`: a sound must be the same kind of thing as its event (no UI clicks as footsteps, no phone ping for an idea); generate the right foley when the library lacks it.
- **Docs for agents** — `tests/docs.test.mjs`: every CLI command in the engine.md table and the CLI guide, every reference reachable from SKILL.md, SKILL.md short, no dead links (found `clideo paint` missing from the CLI guide). Use cases renumbered (were duplicated) with the TikTok caption case; English glosses on pt-BR data in the caption references.

## 0.11.0 — 2026-11-03
- **SFX library** — `clideo sfxlib index|find|pick|stats`: a private catalogue of the user's own sound packs (files stay in place; licensed packs are never copied), measured (onset, loudest 10 ms, attack, brightness, hits) and tagged; classified by file name, then folder, then the sound itself; music only when the name says so. `references/sfx.md`: what each category is for, alignment, levels, sources (library → ElevenLabs sound generation → synthesized).
- **Mixer** — `sfx` entries by catalogue id or `find` query + category fallback + `seed`, landed on the picture event by their onset, peak or end (`align`), levelled by their loudest moment (`peakDb`), with `rate`, `durS` and fades; `voice` is optional (animations, b-roll).
- **3D screen camera** — `Screen3D`: a page capture on a plane in 3D, camera keys or presets (`tilt-in`, `push-in`, `flyover`, `orbit`, `throw`), named eases incl. "whizz" (`lib/easeWizz.ts`), depth of field, browser frame, marker/underline/box/circle highlights drawn on the page.
- **Typewriter** — `Typewriter`: letters struck on a fixed grid with seeded misalignment and ink, carriage and paper feed, marks afterwards; Special Elite (Apache 2.0) fetched by `setup`.
- **`clideo broll-sfx screen3d|typewriter`** — sound cues computed from the same props as the render (whoosh at each camera move's fastest moment, marker/pop on highlights, one key per letter with rate jitter, bell on the carriage return), appended to the audio plan. `references/broll-effects.md`.
- **`clideo lut`** — LUT library: index (log per camera vs normal looks), list, detect (a hint, not a verdict), compare (before | after still), apply with `--log CAMERA`, `--strength`, `--prores`. `references/lut.md`.
- **`clideo retention`** — content-engineering check of a finished reel: first visual change, speech start, the first 3 s, words/s, longest stretch without an interrupt, cut bursts, pauses, a mid-reel turn, end after the last word, loop, length — each with its source tag. `references/retention.md` (platform facts vs creator heuristics, from a research pass on 2026-11-03).
- **Painted storybook style** — `clideo paint new|render`: the ClaudeAnimationBase kit vendored in `paint/` (MIT, `paint/UPSTREAM.md`), runtime installed by `setup` (`--skip-paint`).
- `clideo finalize`: spiky audio (SFX-only, typing) goes through an oversampled peak limiter before the linear loudnorm, up to 3 passes — a typewriter clip went from −16.7 LUFS / +3.3 dBTP to −14.3 / −1.5; `LC_ALL=C` so decimals survive a pt-BR locale.
- **README reorganised**: a short overview with a gallery; one guide per topic in `docs/guide/` (captions, editing, effects, audio, animation, retention, create, CLI); short videos with sound in `docs/videos/`; use cases 18–22.
- Tests: `broll`, `sfxlib`, `lut`, `retention` (64 pass).

## 0.10.1 — 2026-11-02
- `examples/animation-styles/`: the eight drawing styles as split-screen b-roll in a real take (paper looks on `PaperCard`, dark looks as a panel band) and its README GIF.
- `clideo update`: a 404 from the releases API (a release still propagating) is no longer cached for a day.

## 0.10.0 — 2026-11-02 (first release)
- **`clideo denoise`** — AI voice noise reduction, local: DeepFilterNet3 (MIT/Apache-2.0) in its own venv, RNNoise fallback; gentle 12 dB default, `--report` with measured noise-floor/speech changes; video in → video out. `references/denoise.md`.
- **`clideo reframe`** — horizontal → vertical with a face-tracking virtual camera (YuNet, MIT): dead zone, eased pans, eyes at a set height in the safe area, hold-then-centre without a face, two-person modes, an editable JSON path, frame-accurate render. `references/reframe.md`.
- **`clideo analyze`** — a measured breakdown of a reference video: shots and pace, palette, motion, on-screen text (macOS Vision), loudness/BPM, transcript with hook/CTA → report.md, analysis.json, contact sheet, timeline. `references/analyze.md`.
- **`clideo dub`** — the same edit in another language: phrase timing, translation slots for the agent, TTS per phrase fitted to its slot, the original music kept (edit stems or MossFormer2 separation, Apache-2.0), captions rebuilt. `references/dub.md`.
- **Releases and updates** — `clideo version [--check]`, `clideo update [vX.Y.Z]`, a daily non-blocking notice, the agent offers updates at preflight; `skills/clideo/VERSION`; `references/releases.md`.
- **Eight drawing styles** documented with a gallery GIF and when to use each (`animated-broll.md` §2, README).
- README: visual use cases for every new tool; `docs/use-cases.md` 13–17.

## 0.9.1 — 2026-11-02
- `clideo silences`: `valleys` lists every clean gap (≤ −38 dB, ≥ 30 ms) with its deepest point, labelled with the words around it. Checked on the "calendário 2030" raw take: all 26 cut points of the posted edit fall inside gaps it reports (the 0.9.0 output covered 7). Whisper word edges can be ~0.3 s off, so the envelope decides the cut and the words only label it.

## 0.9.0 — 2026-11-02
- **Standalone engine**: `clideo setup` builds CLIdeo's own Remotion workspace (`$CLIDEO_ENGINE`, default `~/Developer/clideo-engine`) from `engine/remotion/package.json` (pinned remotion, react, typescript, esbuild, three), downloads Playfair Display Italic (OFL) from Google Fonts, and creates a Python venv (`$CLIDEO_VENV`, default `~/.cache/clideo/venv`). Nothing is cloned. `--from-old DIR` copies compositions (with their registry), `public/clideo/` and local fonts from a previous workspace once (APFS clones). `clideo render`, `check`, the tests and every Python command use it (`scripts/paths.mjs`).
- New `clideo transcribe` (faster-whisper, or mlx-whisper with `--engine mlx`; word probabilities; low-confidence words listed) and `clideo silences` (10 ms RMS envelope: silences with their measured valley `cutAt`, speech blocks, never inside a word).
- Create mode: `clideo create tts` (ElevenLabs API — v4 through Text to Dialogue, older models through Text to Speech, `--list` voices; macOS `say` drafts; any local TTS via `--cmd`), `clideo create music` (ACE-Step 1.5 on this machine or a GPU host over ssh/WSL, installed only with `--install`, aborts on a busy GPU, files copied back), `create/kit/devices.js` (studio, GLB devices with the screen as a texture inside the glass, screen points, camera shots).
- `create frames` falls back to full Chromium, then the installed Chrome, when Playwright's headless shell is missing.
- Docs: every workflow step uses CLIdeo's own commands; work folders live in `$CLIDEO_ENGINE/reels/<reel-id>/`.

## 0.8.0 — 2026-11-02
- **TikTok and YouTube Shorts safe zones** from the author's reference sheets: presets `tiktok` (top 252, bottom 704, sides 120, rail x > 840 from y 360; drawn at 540×960, doubled), `youtube-shorts` (top 240, bottom 380, left 60, right 120, rail x > 880 from y 720) and `all-platforms` (the intersection). Spec `"safeZone"`; `clideo plan` rejects unknown names.
- Engine: `fullWidthBand` narrows centred text around the frame centre when a rail starts in the upper half (600 px on TikTok, 680 on Shorts; Reels unchanged); `SafeSlot` keeps a full-height stage left of a high rail; the QA overlay paints platform side margins.
- `safe-zones.md` per platform with a figure of the four presets over the same frame; SKILL.md hard rule 4, layouts, captions, engine docs; README section "Safe zones: Reels, TikTok and Shorts"; use case 13; tests in `tests/safezones.test.mjs`.

## 0.7.0 — 2026-11-02
- **Post caption** (new pipeline stage 8): the text published with the reel — `references/post-caption.md` (platform facts with dates and sources kept apart from practice and hypotheses; procedure: promise → one goal → hook drafts → body checked against the video → one CTA that exists → keywords + ≤ 5 topical hashtags; shape, length bands, rubric, what to reject, 10 evals). Delivered as `~/Desktop/<title> - legenda.txt` and shown first in the hand-off; create mode's caption `.txt` follows it too.
- New `clideo post-caption CAPTION.txt [--lang pt|en] [--keyword WORD] [--json]`: fails on > 2,200 characters, > 5 hashtags, repeated or topic-less tags (`#viral`, `#fyp`…), Markdown, reach promises; warns on a long first line, stacked CTAs, emojis, caps, a missing comment keyword. Tests in `tests/post-caption.test.mjs`.
- `language.md`: in pt-BR "legenda" is either the burned captions or the post caption. README section "Post caption" with the posted reel's caption; use case 12; `examples/calendario-2030/post-caption.txt`.

## 0.6.0 — 2026-11-02
- **Create mode**: the skill now also makes videos from a brief (ads, product/launch films). `SKILL.md` decides the mode first (edit / create / mixed; one question when unclear) and reads the user's private profile (`~/.config/clideo/profile.md` or `$CLIDEO_PROFILE`).
- New references: `create.md` (intake → script → voice → picture → fit → music → render → deliver), `create-direction.md` (the approved look and every rejected pattern), `create-voice.md`, `create-music.md`, `profiles.md`; `profiles/example.json`.
- New kit `create/kit/` (`walkthrough.js` shared schedule of real app states, `appcard.js` flat browser card with eased crops, cursor and step row, `motion.js` curves/kinetic type/clean lines, `grade.txt`) and `templates/create/timeline.html` (deterministic starter with safe zones for 9:16 and 16:9).
- New `clideo create <tool>`: `align` (script words with Whisper times), `retime` (silence only in existing pauses; `--fit` lets the picture ask for time; per-channel CTA tails), `extend_music` (measured BPM, whole bars), `eleven_web` (ElevenLabs website in the user's Safari, download via history), `frames` (resumable deterministic renderer), `finish` (motion blur, grade, master + `_upload`), `qc`.
- `clideo mix`: `music.bedLuUnderVoice` sets a constant bed measured against the voice (no ducking).
- Validated by reproducing the approved ad's narration timing with the generic `retime` (identical word times).
- README section "Create mode: an ad from a brief" with a 12-moment strip, a walkthrough GIF and the 9:16 vs 16:9 comparison; use case 12; `examples/create-ad/` (beat map, the notes of each review round, delivered numbers, `fit.example.mjs`).
- `eleven_web` acts only in an exact `https://elevenlabs.io/app` tab and checks the page origin before running anything.

## 0.5.0 — 2026-11-02
- **New approved example `examples/calendario-2030/`** (posted by the author): a comparison reel where something on screen explains every line — composition, caption spec, audio plan and a beat table with the notes that shaped v1 → v3. README section with a 10-frame strip and the brush-title GIF; use case 11.
- **`BrushTitle`** engine component: a cinematic title card (blurred, darkened frame; dry-brush strokes with bristles that run out, rough edges and splatter; serif words landing on their spoken times).
- Four more sketchbook panels in `examples/animated-broll/`: `calendario`, `codigo`, `resultados`, `trofeu`.
- `viral-split.md` §6 retention rules; `cutting.md`: reorder whole sentences when the hook's payoff comes late, splice a cleaner retake into a stalled phrase, trim breaths at block heads.
- **Face placement fix** (full mode): the speaker's face now sits as low as the caption room under the chin allows (`captionRoom`, default 80), instead of the video's bottom edge on the frame's bottom. Bottom-aligned zooms pushed the face up with every zoom step (eyes at ≈ y 370 at 1.25 on the "5 repos" take, inside the top dead zone). `fullAnchor: "bottom"` keeps the old placement for reels already posted. `layouts.md` §3: check the eyes per zoom; negative `headGap` tucks the hair under the panel for a large face.
- **Voice chain**: a breath gate before a gentler leveller (`dynaudnorm` max gain 4×, was 8×): breaths and room noise between words sit ~9 dB lower (−49.8 vs −41 dB on the "calendário 2030" take) with phrase-to-phrase spread 1.96 dB (was 1.79). `audio.md`: check camera audio for clipping and rebuild the voice through `adeclip` with blocks matched to the median loudness.
- `viral-split.md`: full-screen b-roll moments (the speaker leaves the frame) alongside full and split.

## 0.4.2 — 2026-11-02
- README: caption styles section (animated hooks GIF; the 4 hook styles × 6 palettes; editorial, accent and CTA cards; simple captions), a "Cut, voice and music" figure from the example reel's real audio, and a stage-moves strip (eased split transition, punch-ins, CTA close-up).
- New `examples/caption-gallery/` (render props for every caption look on black).

## 0.4.1 — 2026-11-02
- Display name **CLIdeo AI** (README, `SKILL.md` title, Codex `display_name`); the skill id, CLI and repository stay `clideo`, so installs and links keep working.
- Repository renamed to **matheusbgodoi/CLIdeo-AI** (GitHub redirects the old `matheusbgodoi/clideo` URLs); install commands updated.
- Logo and README banner: an SD card with a pencil drawing the cut and an AI sparkle, drawn with the vendored sketchbook kit (`docs/logo/`, reproducible).

## 0.4.0 — 2026-11-02
- **Animated b-roll**: the procedural animation toolkit [cth9191/animate](https://github.com/cth9191/animate) (MIT, commit `7e5eb56`) is vendored in `skills/clideo/animate/` with its license (`UPSTREAM.md`; `SKILL.md` renamed `ANIMATE.md` so installers do not list it as a second skill). New `clideo animate <tool>` runs its tools; `clideo setup` installs `playwright-core` into `~/.cache/clideo/animate` and a shim drives the installed Chrome (`--skip-animate` to skip).
- New engine component `PaperCard` (a drawn animation taped in the split panel, clear of the captions and the top dead zone; settle-in and bumps on payoff words).
- New `references/animated-broll.md` (when, styles, gates inside a reel, geometry 1230×600 → 860×419 at top 428, timing to words, build, compose, QA); `viral-split.md` variant "with animation"; broll/workflow/engine/sources updated.
- Example `examples/animated-broll/superpoderes/` — the "Eu dei superpoderes" panel approved by the author (2026-11-02); README section with GIF and beat strip; use case 9.
- Tests: the vendored toolkit builds the example piece.

## 0.3.0 — 2026-11-01
- **Languages**: the caption spec requires `language` (BCP-47); every block carries it and the engine picks connector lists per language (`lib/language.ts`: `pt`, `en`; other languages caption with the connector rules off). `check-plan` warns about languages without lists and pre-0.3 plans. New `references/language.md` (pt-BR specifics, English, adding a language).
- **English option names**: mode `simple` (was `simples`), hook palettes `violet`/`red`/`mint`/`gold`/`orange`/`white`, `enterFrom` `bottom`/`top`/`left`/`right`; Portuguese values from 0.2 plans still render (`lib/legacyNames.ts`). Example renamed `examples/five-repos/` (panel `naked`).
- **CLI inside the skill**: `skills/clideo/scripts/clideo.mjs`, so an installed skill runs its own commands (`node <skill-dir>/scripts/clideo.mjs`); `bin/clideo.mjs` forwards to it. `install` refuses to overwrite itself from the installed copy.
- **Docs**: workflow rewritten around the real pipeline (muted render → mix → mux → finalize) and file names; spec field table (captions.md), audio-plan schema (audio.md), every CLI flag (engine.md), `SpeakerStage`/`PageBroll`/`GitHubBadge`/`SafeSlot` props, project registration, update/uninstall, Claude Code (`/clideo`) and Codex (`$clideo`) usage, Codex metadata (`agents/openai.yaml`), README demo GIF and documentation map.
- `mix.py`: music `gainDb` default −7 (the documented value; was −9).
- Tests: 13 (language lists, required language, 0.2 names).

## 0.2.1 — 2026-11-01
- New default preset **viral split-screen edit** (`references/viral-split.md`): the beat structure, fixed values and build steps of the "5 repos" reel, approved and posted by the author.
- `SKILL.md` and README point to it as the default.

## 0.2.0 — 2026-10-31 — Clideo
- Renamed `crias-video` → **Clideo** (skill `clideo`, CLI `clideo`, engine entry `src/clideo`, media under `public/clideo/`).
- Layouts: `SpeakerStage` with `full`/`split` modes (face-anchored zoom, top panel with gradient seam, eased transitions, hard punch-ins, panel grouping, `enter: cut`), `lib/stage.ts` geometry + `captionTopAt`.
- Captions: `CaptionTrack anchor` — one fixed baseline for every card, editorial height limited to the chin; hook small words wrap to rows of 4; `laranja` palette; caption track is now the **default**.
- B-roll: `key-clip.py` (green dominance keyer, timed black key, preview), `capture-page.sh` (headless Chrome, dark, 2x), `PageBroll` (pan + spotlight + underline), `GitHubBadge` (official mark).
- Audio: `mix.py` (voice leveling chain, sidechain-ducked music with configurable ratio/threshold, clips, SFX), `sfx.py` (whoosh/impact/pop); `make-plan` `join`/`fixesAt`.
- CLI `bin/clideo.mjs`: install, setup, plan, check, render, key, capture, sfx, mix, finalize, sheet.
- References: new `layouts.md`, `broll.md`; rewritten `audio.md`, `engine.md`; example `examples/cinco-repos/`.
- Tests: stage geometry and make-plan join/fixesAt (10 total).

## 0.1.0 — 2026-10-31
- First version of the `clideo` skill: workflow with two approval gates, cutting rules, CRIAs caption track (hook / simples / editorial / cta), Instagram Reels safe zones, motion-overlay rules, audio and QA references.
- Engine: separate Remotion entry `src/clideo` for OpenMontage — caption track timeline with minimum holds, hook cards (glow, caps, serif, swap), editorial cards fitted to the safe band, `SafeSlot` regions with face avoidance, per-reel overlay compositions.
- Scripts: `setup.mjs`, `make-plan.mjs`, `check-plan.mjs`, `finalize.sh` (−14 LUFS two-pass, yuv420p), `contact-sheet.sh`; installer `bin/clideo.mjs`.
- Caption track status: proposed default, pending approval of the 2026-10-31 example render.
