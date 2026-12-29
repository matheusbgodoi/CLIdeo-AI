---
name: clideo
description: Script, shoot, edit or animate video. Use for reels, captions, ads, B-roll, sketch assets, full 2D or 3D films, Blender physics, Grease Pencil, Three.js, pastel or painterly 3D, stylized characters, VFX, camera and lighting, grading, lip sync, original scoring and SFX. Also handles roteiro, edição viral, tela dividida, legendas, animação, trilha and post copy.
---

# CLIdeo AI

Pick one output. Read its guide **once** using `clideo studio MODE` or the file in `references/`. No installed binary? Run `node <skill-dir>/scripts/clideo.mjs`. Open another guide only when that task starts. Never preload the library.

**Short request?** One or two sentences are enough. Read `references/short-request.md` first: it turns them into the full brief, covers what a good director would not wait to be told, and sets the bar for the first delivery. Real things are reproduced one to one.

| Deliverable | Mode | Guide |
|---|---|---|
| Idea, script, camera plan, pickups before recording | brief | studio-brief.md |
| Footage drives the timeline, including mixed edits | edit | studio-edit.md |
| Insert, sketch, loop, B-roll or transparent overlay | asset | studio-asset.md |
| Animation tells the whole story in drawings or motion graphics | film-2d | studio-film-2d.md |
| 3D short or hero sequence with staged action | film-3d | studio-film-3d.md |
| Ad, launch or explainer from a brief | create | studio-create.md |
| Original music ("faça uma trilha original"), played and mastered by `clideo score` | score | studio-score.md |
| Foley, SFX or mix | sound | studio-sound.md |
| Plate integration or simulated effect | vfx | studio-vfx.md |
| Lighting, matching or grade | color | studio-color.md |
| Pastel 2.5D prop, toon glass, inverted hull | pastel | studio-pastel.md |
| Oil paint on lit 3D, brushed facets, broken outline | painterly | studio-painterly.md |
| Strokes that catch light on metal, gloss or a rigged mesh | painterly-normal | studio-painterly-normal.md |
| Soft gouache diorama, torn edges | painterly-voronoi | studio-painterly-voronoi.md |
| Stylized character: skin, eyes, hair, clothes, turntable | character | studio-character.md |
| An approved picture turned into a 3D character, hair that moves | character-from-art | studio-character-from-art.md |
| Living props, soft clouds, bubbles, grass, line boil | organic | studio-organic.md |
| Stylized fire, comic, water, blast, smoke, impact or slash | vfx-2d | studio-vfx-2d.md |
| Shape keys, flips, handles, IK/FK or bounce | curves | studio-curves.md |
| Anime, Grease Pencil, Line Art, hybrid character | anime | studio-anime.md |
| Kinetic type, UI, lower thirds, alpha overlays in HTML | motion | studio-motion.md |
| Layered PNG or WebGL parallax | three | studio-three.md |
| Mac, Windows or render workers | hardware | studio-hardware.md |

For a focused task below, go directly to its file. A named technique takes precedence over the general asset or film guide. A recorded voice can drive a full animated film. A script request ends at the script.

## Working agreement

- The current brief and locked material lead. Read relevant defaults from `$CLIDEO_PROFILE` or `~/.config/clideo/profile.md` when present. Profiles never authorize uploads, publishing, voice use, external jobs or spending beyond the quota of a tool they name.
- Own routine direction and QA. Keep decisions, source rights, clock, accepted ranges and remaining issues in the project. Keep one writer per scene. Preserve approved versions. Use original or cleared material.
- Measured cuts, faithful speech in the spoken language, safe placement clear of faces, real product evidence. A person on camera stays whole inside the safe zone: `clideo reframe` follows them, `clideo faces` must pass before delivery. Never insert headlines into transcript words. Align on placed audio.
- Preflight only the next stage. Keep shared engines and active renders intact. Use short command results and selected frames. For motion or sync inspect adjacent frames and listen to the actual cut.
- Deliver in the user's language. Include requested files, duration, decisions, checks actually run and remaining limitations. One finished music mix by default. Keep intermediates private. A render is not approval.

## Read when needed · files in references/

| Need | Read |
|---|---|
| Clock, review sheet, sample offsets, scheduling, Blender audit | studio-clock.md |
| Opus 5.6, GPT-6.3 Astra, tool budgets | studio-agents.md |
| Story, blocking, lens and movement | studio-direction.md |
| Flow concepts or Three.js | studio-design.md |
| Rig, plugins, acting, cloth, farm | studio-plugins.md · studio-acting.md · studio-render.md |
| Casting, lip sync ("sincronize a boca", `clideo lips`) · recorded instruments and score format | studio-voice.md · studio-sampler.md · score-format.md |
| Proxy, VFR, multicam · procedure | studio-editing.md · workflow.md |
| Intent, dual hook, evidence, pacing | edit-intent.md · dual-hook.md · dual-hook-evidence.md · retention.md |
| Viral preset, founder, event | viral-split.md · farm-aura.md · graffiti-cut.md |
| Cut (long recordings: `clideo deadtime`), reframe, layout, captions, language | cutting.md · reframe.md · layouts.md · captions.md · language.md |
| Post copy by platform | post-caption.md · post-caption-instagram.md · post-caption-tiktok.md · post-caption-tiktok-evals.md |
| Plates, overlays, drawings, 3D | broll.md · broll-effects.md · animated-broll.md · blender-broll.md |
| Styles | spot-ink.md · spot-ink-api.md · morph-ui.md · golden-hour-anime.md · noir-cut.md |
| Motion and Cinetic | direction-motion.md · approved-motion.md · motion-overlays.md · film.md |
| Create and UGC | create.md · create-script.md · hook-library.md · create-direction.md · ugc-phone-pov.md |
| Voice and mix | create-voice.md · create-music.md · audio.md · denoise.md · dub.md |
| Sound library or design · looks | sfx.md · sfx-design.md · lut.md |
| Reference analysis or reconstruction | analyze.md · reverse.md · video-craft.md · hyperframes-study.md |
| Known 3D mistakes and their fixes | ANTI_PATTERNS.md |
| Safe areas, QA, CLI flags | safe-zones.md · qa.md · engine.md |
| Profiles, updates, evidence | profiles.md · releases.md · references/sources.md |
