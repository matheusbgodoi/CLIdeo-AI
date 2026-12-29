# Short request · one line in, a finished piece out

Read this first when the request is a sentence or two ("make a b-roll of my PC", "edit this", "an ad for X"). The user should not have to list what a good director would have done anyway. Write the full brief yourself, tell them in three or four lines what you will make, and start. Evidence: practice, from the approved b-roll of 2026-12-28, where every item in §3 was first missing and had to be asked for.

## 1. Fill the brief yourself
Take each answer from the first source that has it: the request, the files and links given, the user's profile (`profiles.md`) and earlier approved work, then the default.

| Question | Default when nothing says otherwise |
|---|---|
| What is it for? | Footage given → a finished vertical edit. A thing named, no footage → an insert over their take. A product, launch or offer → an ad. A story → a film. |
| Format | 1080×1920, 30 fps, safe areas clear. **The speaker's face always whole, inside the safe zone and clear of the captions**, following them when they move (`clideo reframe`), checked with `clideo faces` |
| Length | Edit: one idea 25 to 45 s, a list or lesson 45 to 90 s. Insert: one beat per idea, 6 to 22 s. Ad: 15 to 30 s. |
| Delivery | A file they can use at once, plus a light preview when the main file is heavy. An insert as a transparent master (`--premultiplied` for a Mac editor). Folder: the profile's, else beside the source footage, else `~/Downloads/<title>/`. |
| Sound | Always designed. Music when the piece stands alone, none baked into an insert. |
| Language | The one they speak; captions in the language of the recording |
| Look | Their approved style for this kind of piece. If there is none, choose one direction and commit to it. |

Then write one sentence each for: what the viewer must feel, the one image they will remember, the first second, the last second. If the remembered image is ordinary, change the idea before building.

**Ask only** when the answer changes the piece and cannot be found or shown: which exact product or person, a claim that needs proof, the call to action. Put everything in one message, with your proposal as the default, and keep working on what does not depend on it. Generated sound or voice inside the quota of a plan the user already pays for is fine when the profile or request names that tool: check the balance first and report what was used. Anything that costs extra, publishing, someone's voice or likeness and deleting files always need a yes.

**The brand in a profile belongs to that brand's pieces.** Its logo, colours, claims and call to action stay out of a personal video. Taste, tools and delivery habits apply to everything.

**When guides disagree:** the request, then the profile, then this page, then the guide of the deliverable, then the general ones.

### What to read, and no more
| Request | Read after this page |
|---|---|
| "Edit this" with an hour of recording | the same; start with `clideo deadtime REC decisions.json --lang pt --render rough.mov` (`cutting.md` §8). Never hand the user a list of cuts to approve |
| "Edit this" with a talking take | `studio-edit.md`, `viral-split.md` (the default look), then `workflow.md` stage by stage. `captions.md`, `layouts.md` and `qa.md` when their stage starts |
| A real object, device or place as b-roll | `blender-broll.md`, `sfx-design.md` when the picture is locked |
| A drawn or typographic insert | `studio-asset.md`, then the one style it picks |
| Original music for something, or on its own | `studio-score.md`, `score-format.md` |
| A mouth that has to speak a recording | `studio-voice.md` |
| An ad or launch | `studio-create.md`, `create.md` |
| Only an idea or a script | `studio-brief.md` |

## 2. Find the real thing before making it
Anything that exists is reproduced **one to one**: a product, an app, a place, a logo, a tool.
1. Name the exact model or version. Ask if it is unknown and visible in the piece.
2. Collect front, back, side, detail, in use, switched on in the dark and taken apart; the manual; the official logo.
3. List every visible part, print, connector, light and moving element, and **how each one behaves** (what lights first, what turns which way, what plugs in where).
4. Measure from the sharpest photo. Real app screens are captured, not redrawn.
5. Put the result beside the photo at the size it will be seen. Fix the largest difference, repeat.
6. Say what could not be known and was approximated.

## 3. Cover before it is asked for
Go through the list and either do it or drop it on purpose.

| Area | The user should not have to say |
|---|---|
| Physical things | Real materials and edges; screws, seams, cables, supports; nothing floats and nothing passes through anything; whatever hangs or grows starts at a real point of attachment; no large empty wall or bare surface the real object does not have |
| Light | A key, an edge and a reflection that shape the subject, also on a transparent background; practical lights lead when they come on |
| Movement | Gravity and timing at the real size of the thing; ease and whizz, overlap, weight on arrival, motion blur; every part enters from outside the frame; no empty beat between two shots |
| Living detail | What would move in reality moves: fans, light patterns, air, cables, breathing |
| Camera | A chosen lens, focus on the subject, a reason for each move, one close-up of what matters most |
| Edits | Dead air and false starts out, no clipped word, hook in the first second, captions checked for names, a picture change at each new idea |
| Sound | One weighty sound per gesture, on the frame; contrast and a breath before the main hit; no hiss, no row of small synthetic clicks |
| Finish | Colour tags right in the player, edges clean on light and dark, no jump at the end |

## 4. Work so that the first delivery is the good one
1. **Stills first.** Three to five frames of the hardest moments, at full quality, beside the references. Look for what a stranger would notice. Correct before rendering the film.
2. **Show early.** Post those stills with one line on what comes next; go on without waiting unless a choice is truly theirs.
3. **Give an honest time**, counted from a measured frame, and a new one when the scope changes.
4. **Judge it as a critic**: cover the notes and name the three weakest things in the piece. Fix them. Stop when the next fix would not be seen at phone size. For sound, use a model that hears audio and compare versions blind; never sign off a sound by its levels alone.
5. **Check the finished file**, not the project: every frame (`qa.md`; `clideo faces` for anyone on camera; `flicker.py` for any film and `clash.py` for 3D, both in `examples/blender-broll/`; for a character `clideo style views`, `pairs` and `hair-check` against a reference set that agrees from every side, step 0 of `studio-character-from-art.md`), the joins, sync, peaks, alpha in the target player.
6. **Deliver short**: the links to open, what was checked, what was not, what is approximate. Offer the next step in one line.

When the user corrects something, repair the cause, look for the same fault everywhere else, and save the preference in their profile so the next short request already includes it.

## 5. Example
Request: *"make a b-roll of my PC turning on"*.
Brief: an insert for a vertical take, 12 s, transparent, with sound. Asked once: the parts list, because each part is visible. Researched: photos of each part, the board's manual, how the card's lights start. Beats: dark case → finger-size button, one click → current along the cables → a breath → fans and lights come up in the order of the real machine → a slow turn. Remembered image: the dark glass coming alive from inside. Covered without being asked: cables in the right headers, lights that move, air from the fans, the case's supports, the mark on the pump upright, glass that reflects. Stills shown: the dark case, the first light, the turn.
