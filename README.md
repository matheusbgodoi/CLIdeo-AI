<p align="center">
  <img src="docs/logo/banner.gif" width="760" alt="CLIdeo AI, the agent-first video editor: an SD card painted orange in boiling ink, a pencil passing across it and drawing the cut">
</p>

# CLIdeo AI

**Send footage or one sentence. Get back a finished video.** Your agent does the cutting, captions, colour, animation, 3D, music, sound effects and mastering. You never open an editor.

It is a skill for Claude Code, Codex and other agents that read files, plus the command line tools the agent calls. The work runs on your own machine, macOS or Linux.

[Example](#editing-example) · [Gallery](#gallery): [edit](#edit-footage) · [safe zones](#safe-zones-on-every-vertical-video) · [colour](#colour-and-log) · [animate](#animate) · [3D](#3d) · [sound](#sound) · [create](#create-from-a-sentence) · [Install](#install) · [Guides](#documentation)

## Editing example

<p align="center">
  <img src="docs/images/demo.gif" width="240" alt="Excerpt of a reel edited by CLIdeo AI: colour hook, split screen with a GitHub page spotlight and repo badge, editorial line, CTA">
</p>
<p align="center"><sub>Excerpt of the example reel (Brazilian Portuguese, posted on Instagram). Hook → split screen with the real repo page, spotlight on the spoken line and a GitHub badge → editorial line → CTA.</sub></p>

### What you say, what you get

| You say | You get |
|---|---|
| "Edit take-03.mp4 into a reel" | The pauses and false starts are gone, the captions follow your voice, real pages and b-roll sit on the right words, the sound is mastered, and the post caption is written |
| "I shot this in S-Log3, give it colour" | Log converted and graded, checked on a frame with skin first |
| "This is horizontal, make it a Reel" | A 9:16 version whose frame follows your face |
| "Make a b-roll of my PC turning on" | A 3D scene of that exact model with its sound, transparent, ready to lay over your take |
| "Add the sound effects" | One sound per picture event, on its frame |
| "A 30 second ad for my product" | Script, voice, your real app on screen, music, and one file per channel |
| "Make it like this video" | The reference measured first (pace, shots, colour, loudness), then your version |

The agent fills in the [rest of the brief](skills/clideo/references/short-request.md) itself, shows stills early when the picture is hard, watches the finished file and fixes what is wrong before it hands it over. It asks only what it cannot find out: which exact product, a claim that needs proof, anything that costs extra, publishing, or using someone's voice.

## Gallery

One gallery, grouped by what you want to make. Each group starts with a sentence you could say. The technical part is folded under the pictures.

### Edit footage

For talking takes, lists, lessons, news and podcasts. **Say:** *"Edit this take."*

<table>
<tr>
<td width="33%" valign="top"><a href="docs/guide/captions.md"><img src="docs/images/tiles/captions.gif" alt="Caption hooks animating: a violet glow, giant capitals, a serif word"></a><br><b>Captions&nbsp;on&nbsp;the&nbsp;word</b><br><sub>Word&nbsp;by&nbsp;word,&nbsp;in&nbsp;one&nbsp;fixed&nbsp;place</sub></td>
<td width="33%" valign="top"><a href="docs/guide/editing.md"><img src="docs/images/tiles/split-screen.jpg" alt="Three split-screen moments: a cut-out character, a product page and a lit line of a real page above the speaker"></a><br><b>Split&nbsp;screen&nbsp;with&nbsp;proof</b><br><sub>The&nbsp;real&nbsp;page&nbsp;when&nbsp;you&nbsp;point&nbsp;up</sub></td>
<td width="33%" valign="top"><a href="docs/guide/editing.md#horizontal-take--vertical-reel"><img src="docs/images/tiles/follow-face.gif" alt="A presenter walks across a wide room and the vertical frame follows her face"></a><br><b>Follow&nbsp;the&nbsp;face</b><br><sub>Horizontal&nbsp;take,&nbsp;vertical&nbsp;result</sub></td>
</tr>
<tr>
<td width="33%" valign="top"><a href="docs/guide/animation.md#animation-styles"><img src="docs/images/tiles/drawn-panels.gif" alt="Three reels with a drawn panel above the speaker"></a><br><b>Drawings&nbsp;that&nbsp;explain</b><br><sub>Cued&nbsp;to&nbsp;the&nbsp;word&nbsp;you&nbsp;say</sub></td>
<td width="33%" valign="top"><a href="docs/guide/effects.md#3d-screen-camera-over-a-page-capture"><img src="docs/images/tiles/page-3d.gif" alt="A GitHub page filmed by a moving 3D camera with highlights drawn on it"></a><br><b>A&nbsp;page&nbsp;filmed&nbsp;in&nbsp;3D</b><br><sub>The&nbsp;highlight&nbsp;is&nbsp;drawn&nbsp;on&nbsp;the&nbsp;page</sub></td>
<td width="33%" valign="top"><a href="docs/guide/stylized.md#eight-transparent-passes"><img src="docs/images/tiles/effects.gif" alt="Eight drawn effects on navy: fire, halftone, waterfall, explosion, liquid, smoke, impact, slash"></a><br><b>Effects&nbsp;over&nbsp;your&nbsp;shot</b><br><sub>Fire,&nbsp;smoke,&nbsp;impact,&nbsp;slash,&nbsp;liquid</sub></td>
</tr>
</table>

<details>
<summary>How it is done: commands, defaults and limits</summary>
<br>

| Part | What happens | Command or guide |
|---|---|---|
| Cut | Word timestamps in the spoken language. Cuts fall on measured silence, never inside a word | `clideo transcribe`, `silences` · [Editing](docs/guide/editing.md) |
| Long recordings | Dead time is found where sound, picture and words agree that nothing happens. The rough cut comes out finished, with chapters and ideas for shorts. Tested on synthetic recordings so far | `clideo deadtime rec.mp4 cuts.json --render rough.mp4` |
| Hook | A written headline that adds to the spoken line, clear of the measured face | [Editing intent](docs/guide/edit-intent.md) |
| Captions | Hook, simple, editorial and CTA cards on one baseline | `clideo plan`, `check`, `render` · [Captions](docs/guide/captions.md) |
| Follow the face | A dead zone keeps the frame still, eased pans follow a real move. A cut in the take starts a new framing, and the crop closes in only when the whole face needs it to stay in the safe zone. Works on faces, not on people seen from behind. Choosing the speaker among several people is a heuristic, not yet tested on a real conversation | `clideo reframe take.mp4 out.mp4` · [Editing](docs/guide/editing.md#horizontal-take--vertical-reel) |
| B-roll | Page captures, cut-out clips, GitHub badges | `clideo capture`, `key` · [Effects](docs/guide/effects.md) |
| Another language | Translated voice fitted to your timing, same music and effects, new captions. The mouth is not changed | `clideo dub` · [Audio](docs/guide/audio.md#the-same-reel-in-another-language) |
| [Drawn effects](docs/assets/vfx.gif) | Eight passes with alpha for live action or 3D. Drawn, not simulated realism | `clideo studio vfx-2d`, `clideo style vfx` · [Stylized](docs/guide/stylized.md#eight-transparent-passes) |
| Post caption | Written for Instagram or TikTok, with each platform's own rules | `clideo post-caption` · [Captions](docs/guide/captions.md#post-captions-for-instagram-and-tiktok) |
| Attention check | Hook, pace and dead air measured on the finished reel | `clideo retention` · [Retention](docs/guide/retention.md) |

The room of the *Follow the face* picture is an original drawing. The crop is the real output of `clideo reframe` on it.
</details>

### Safe zones, on every vertical video

**This is not optional.** Reels, TikTok and Shorts draw their own name, text and buttons over your video. CLIdeo keeps the **face, the hook and the captions** inside the area each app leaves free.

<p align="center"><img src="docs/images/safe-zones.png" alt="Four phones. Without safe zones the app writes over the captions. On Reels, TikTok and Shorts the headline, the face and the captions stay inside a dashed green area"></p>
<p align="center"><sub>The same drawn presenter with the areas CLIdeo uses, in pixels of a 1080×1920 frame.</sub></p>

<p align="center"><img src="docs/images/safe-zones-platforms.png" alt="A frame of a real reel with the unsafe areas painted red for Reels, TikTok, Shorts and all platforms together"></p>
<p align="center"><sub>The check on a real take: the agent renders the frame with the covered areas in red and looks at it. Hair may touch the edge. Eyes, mouth and words may not.</sub></p>

One render can go to all three: ask for *"all platforms"* and the common area is used. The numbers were measured on the author's reference sheets of each app, and apps change their screens.

<details>
<summary>How it is checked</summary>
<br>

- Choose the area with `"safeZone"`: `instagram-reels` (default), `tiktok`, `youtube-shorts` or `all-platforms`. `"showSafeZones": true` paints the red areas on a test render ([synthetic example](docs/assets/captions.gif)).
- The face is measured on each take before the layout is set. In split screen the head sits under the seam and above the bottom text.
- `clideo faces video.mp4 --platform all` checks the finished file. It fails when a face is cut by the frame, under the app's buttons or behind the captions, and suggests the fix. The agent runs it before every delivery.
- `clideo check` stops a plan whose headline crosses a protected face. It cannot see a face nobody measured, so the frames are always looked at.

More: [layout pictures](docs/images/reels-safe-zones.png) · [Editing](docs/guide/editing.md#safe-zones-reels-tiktok-and-shorts) · [every number](skills/clideo/references/safe-zones.md)
</details>

### Colour and log

For grey, flat camera footage, or to give any video a look. **Say:** *"I shot this in S-Log3, give it the Venice look."*

<p align="center"><img src="docs/images/log-to-colour.jpg" alt="Three scenes split in half, flat S-Log3 on the left and graded on the right, then one frame flat and with the looks Neutro, Venice and ArriBlue"></p>
<p align="center"><sub>Renders from this repository encoded as S-Log3, then converted by <code>clideo lut apply --log sony-slog3</code> with the author's own LUTs. A simulation of log footage, not a camera test.</sub></p>

| Sony | Apple | Canon | DJI | Fujifilm | Nikon | Samsung |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **S-Log3**, S-Log2 | Apple Log | C-Log | D-Log | F-Log | N-Log | Samsung Log |

You bring the `.cube` pack made for your camera. CLIdeo ships no LUTs, because packs are sold for use and not for sharing. It indexes your folder once, keeps log LUTs apart from normal looks, and compares before and after on a frame with skin. A LUT is made for one exact profile and gamut, so the agent asks how you recorded. Panasonic V-Log and ARRI LogC are not on the list yet.

<details>
<summary>Commands, and looks for normal footage</summary>
<br>

```bash
clideo lut index "<pack folder>"                                       # once
clideo lut compare take.mov check.png --look Venice --log sony-slog3    # before | after
clideo lut apply take.mov graded.mp4 --look Venice --log sony-slog3 --strength 0.8 [--prores]
```

![The same normal take with no look, Venice, Warm and ArriBlue](docs/images/lut-looks.jpg)

A log LUT on normal footage turns skin orange, and a normal look leaves log footage grey. `clideo lut detect` gives a hint, not a verdict. Conforming and grading in DaVinci Resolve Studio is also possible: [colour guide](skills/clideo/references/studio-color.md) · [LUT reference](skills/clideo/references/lut.md)
</details>

### Animate

For ideas you cannot film. **Say:** *"Explain this with an animation in the sketchbook style."*

<table>
<tr>
<td width="33%" valign="top"><a href="docs/guide/animation.md#golden-hour-anime"><img src="docs/images/tiles/golden-hour.gif" alt="Three vertical moments of a hand-painted anime film"></a><br><b>Anime&nbsp;film</b><br><sub>Characters,&nbsp;painted&nbsp;skies,&nbsp;low&nbsp;sun</sub></td>
<td width="33%" valign="top"><a href="docs/guide/animation.md#painted-storybook"><img src="docs/images/painted-storybook.gif" alt="A painted box character under a shooting star"></a><br><b>Painted&nbsp;storybook</b><br><sub>Watercolour,&nbsp;with&nbsp;your&nbsp;own&nbsp;mascot</sub></td>
<td width="33%" valign="top"><a href="docs/guide/stylized.md#one-camera-three-treatments"><img src="docs/assets/anime.gif" alt="A cel-shaded cable car crossing layered pine ridges"></a><br><b>Drawn&nbsp;world&nbsp;with&nbsp;depth</b><br><sub>A&nbsp;camera&nbsp;through&nbsp;painted&nbsp;layers</sub></td>
</tr>
<tr>
<td width="33%" valign="top"><a href="docs/guide/animation.md#spot-ink"><img src="docs/images/tiles/spot-ink.gif" alt="Isometric ink scenes with robots and light in blue and purple"></a><br><b>Spot&nbsp;Ink</b><br><sub>Ink scenes for tech and AI topics</sub></td>
<td width="33%" valign="top"><a href="docs/guide/animation.md#animation-styles"><img src="docs/images/tiles/eight-looks.gif" alt="Eight drawing looks in a grid"></a><br><b>Paper,&nbsp;print,&nbsp;pixel,&nbsp;maths</b><br><sub>Eight looks for one explained idea</sub></td>
<td width="33%" valign="top"><a href="docs/guide/stylized.md#a-folded-sky"><img src="docs/assets/pastel.gif" alt="A see-through lavender carton holding a ringed planet"></a><br><b>Pastel&nbsp;props</b><br><sub>Glass&nbsp;with&nbsp;a&nbsp;small&nbsp;world&nbsp;inside</sub></td>
</tr>
<tr>
<td width="33%" valign="top"><a href="docs/guide/animation.md#morph-ui--mono-and--flood"><img src="docs/images/tiles/morph-ui.gif" alt="One shape becoming a player, a slider and other app screens"></a><br><b>App&nbsp;motion</b><br><sub>One&nbsp;shape&nbsp;becomes&nbsp;every&nbsp;screen</sub></td>
<td width="33%" valign="top"><a href="docs/guide/animation.md#noir-cut--noir"><img src="docs/images/tiles/noir-cut.gif" alt="Letters cut from paper morph on dark textured paper"></a><br><b>Noir&nbsp;Cut&nbsp;titles</b><br><sub>Paper letters that change shape</sub></td>
<td width="33%" valign="top"><a href="docs/guide/effects.md#typewriter-titles"><img src="docs/images/typewriter.gif" alt="A real typewriter typing a title on paper"></a><br><b>Typed&nbsp;titles</b><br><sub>One key strike per letter, with its sound</sub></td>
</tr>
</table>

<details>
<summary>Which style for what, engines and commands</summary>
<br>

| Style | Good for | Not for | Engine · start with |
|---|---|---|---|
| Golden Hour Anime | Short character films | Same-hour sketches | Painted in code · [guide](docs/guide/animation.md#golden-hour-anime) |
| Painted Storybook (the picture is the demo of the bundled MIT kit by John Heibel) | Small stories with emotion, no text | Data | p5.brush · `clideo paint new` |
| Drawn world, Grease Pencil | Hand-drawn accents, a camera through painted layers | UI or type | Blender EEVEE · `clideo studio anime` |
| [The same move in WebGL](docs/assets/three.gif) | Loops and web looks in seconds | Acting | Three.js · `clideo studio three` |
| Spot Ink | Tech and AI news | Soft, warm stories | React canvas · [guide](docs/guide/animation.md#spot-ink) |
| Sketchbook, Crosshatch, Cut Paper, Riso, Math, Pixel, Isometric light and dark | One idea per line | Long acted scenes | `clideo animate` · [guide](docs/guide/animation.md#animation-styles) |
| Pastel | 2.5D props, glass with a world inside | Physical glass | Blender EEVEE · `clideo studio pastel` |
| Morph UI, Mono and Flood | Product demos on a song's beat | Real screen recordings | React canvas · `clideo beatgrid` |
| Noir Cut | 16:9 titles | Vertical clips | Python and FFmpeg · `clideo noir-cut` |
| [Type, UI, overlays](docs/assets/motion.gif) | Titles and lower thirds with alpha | Long acted scenes | HTML, HyperFrames · `clideo studio motion` |
| [Smear, bounce, contact](docs/assets/smear.gif) | Jumps and landings | Ambient motion | Blender curves · `clideo studio curves` |
</details>

### 3D

For real products, characters and places you cannot film. **Say:** *"Make a b-roll of my graphics card opening up."*

<table>
<tr>
<td width="33%" valign="top"><a href="docs/guide/effects.md#3d-b-roll-in-blender"><img src="docs/images/tiles/pc-broll.gif" alt="A graphics card opens into its layers, a PC assembles, lights up and turns"></a><br><b>Real&nbsp;products</b><br><sub>From&nbsp;photos&nbsp;and&nbsp;manuals,&nbsp;<a href="https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/blender-broll-with-sound.mp4">with&nbsp;sound</a></sub></td>
<td width="33%" valign="top"><a href="docs/images/character-jaci-stages.jpg"><img src="docs/images/character-jaci.gif" alt="A girl with a black fringe, one braid over her shoulder and leaf earrings turns her head, and the braid and earrings follow"></a><br><b>Character&nbsp;from&nbsp;a&nbsp;picture</b><br><sub>Hair&nbsp;grown&nbsp;from&nbsp;the&nbsp;scalp,&nbsp;real&nbsp;gravity, compared with its references from six sides</sub></td>
<td width="33%" valign="top"><a href="docs/assets/painterly-before-after.png"><img src="docs/assets/painterly.gif" alt="An owl painted in visible oil strokes, turning"></a><br><b>Oil&nbsp;paint&nbsp;on&nbsp;3D</b><br><sub>Visible&nbsp;strokes&nbsp;inside&nbsp;real&nbsp;light</sub></td>
</tr>
<tr>
<td width="33%" valign="top"><a href="docs/assets/painterly-voronoi-before-after.png"><img src="docs/assets/painterly-voronoi.gif" alt="A gouache cube and ball with the light circling them"></a><br><b>Gouache,&nbsp;soft&nbsp;Voronoi</b><br><sub>Illustrated objects and places</sub></td>
<td width="33%" valign="top"><a href="docs/assets/painterly-normal-before-after.png"><img src="docs/assets/painterly-normal.gif" alt="A copper jug with brushed facets under a moving light"></a><br><b>Brushed&nbsp;metal&nbsp;and&nbsp;glaze</b><br><sub>Strokes that answer to the light</sub></td>
<td width="33%" valign="top"><a href="docs/guide/stylized.md#paint-a-character-and-motion-without-a-rig"><img src="docs/assets/organic.gif" alt="Four fried eggs with faces in a pan ringed by drawn fire"></a><br><b>Food&nbsp;that&nbsp;breathes</b><br><sub>Life without a skeleton</sub></td>
</tr>
</table>

<details>
<summary>Engines, commands, limits and lesson credits</summary>
<br>

| Piece | Good for | Not for | Start with |
|---|---|---|---|
| Product b-roll | Hardware and objects, transparent over a take | Parts that no photo shows: they are approximated and said so | `clideo blender render` · [guide](docs/guide/effects.md#3d-b-roll-in-blender) |
| Character from a picture | A hero who keeps the same face and haircut from every side. 200,000 strands | Crowds, or a talking face before it is rigged | `clideo studio character-from-art` · [stages](docs/images/character-jaci-stages.jpg) |
| Oil paint | Characters and props, no UV maps on rigid props | Very thin shapes, distant crowds | `clideo studio painterly` |
| Brushed normals | Metal, glaze, gloss | Meshes without a clean UV map | `clideo studio painterly-normal` |
| Gouache | Soft illustrated b-roll, coloured shadows | Real reflections | `clideo studio painterly-voronoi` |
| Life without a rig | Food, props, boiling ink, drawn fire | Weight, contact or acting | `clideo studio organic` |

Blender is free. The character also starts from an image-to-3D model on your machine. These studies run on a MacBook M5. Long finals are faster on an NVIDIA card: [measured times](docs/HARDWARE_ROUTING.md). [Mistakes already made for you](skills/clideo/references/ANTI_PATTERNS.md).

The code and scenes are original. The techniques were learned from lessons by [SouthernShotty](https://www.youtube.com/watch?v=UfSw6428bcc), [Cody Gindy](https://www.youtube.com/watch?v=s8N00rjil_4), [lassyla](https://www.youtube.com/watch?v=mNlL77U0IL8), [Isaac](https://www.youtube.com/watch?v=rjWToAEEcdI), [Kenny Praise](https://www.youtube.com/watch?v=qy-wwP-b9HY), [Zha Art](https://www.youtube.com/shorts/5aHML0L9tyg), SharpWind and PolyPaint: [all links](docs/guide/stylized.md#technique-references).
</details>

### Sound

For every video, designed and never pasted on. **Say:** *"Add the sound effects and an original score."*

<p align="center"><img src="docs/images/sound-on-frames.jpg" alt="Seven frames of the PC film joined by lines to their sounds on a spectrogram and a waveform, with the loudness of the file before and after mastering below"></p>
<p align="center"><sub>Measured on the finished <a href="https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/blender-broll-with-sound.mp4">PC film</a>. The five hits marked "attack" start within 4 ms of their planned time, and one frame lasts 33 ms.</sub></p>

<p align="center"><a href="https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/original-score.mp4"><img src="docs/images/original-score.jpg" alt="The notes of an original piece in coloured bars, one row for each of twelve instruments, with the peak marked at 18.5 seconds"></a></p>
<p align="center"><sub><b><a href="https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/original-score.mp4">▶ Listen to "Paper Boats"</a></b>, 34 seconds of original music. Twelve recorded instruments play a score the agent wrote, and the peak lands exactly on second 18.5. <a href="skills/clideo/examples/score/score.json">The score</a> is in the repository, and one command plays it again.</sub></p>

| Step | How it is made |
|---|---|
| **Voice** | Room noise and hum come down gently, breaths and phrase levels are evened out. Clipped camera audio is repaired first |
| **Original music** | Written for your picture and played with recorded instruments that are free to use (CC0). The big note lands on the cut that needs it. You can also hand over a track of yours |
| **Sound effects** | One sound per visible event. A hit lands by its attack, a whoosh by its loudest point, a riser by its end, on the exact frame |
| **Mix** | The music stays at one constant level under the voice. It does not pump up and down between phrases |
| **Master** | −14 LUFS and a true peak under −1 dBTP, measured on the encoded file you receive, not on the project |
| **Mouths** | Drawn and 3D characters get mouth shapes from the recorded line |

**For sound effects we recommend [ElevenLabs](https://elevenlabs.io).** Every effect in the film above came from it. The agent writes the prompts, generates takes, keeps the cleanest one, trims it to its attack and places it. You need your own ElevenLabs key, and each sound costs credits, so the agent shows the estimate first. The free ways are your own sound library, which CLIdeo indexes and searches, and a small set of whooshes, impacts and pops made on your machine.

**Listen:** [original music](https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/original-score.mp4) · [PC film](https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/blender-broll-with-sound.mp4) · [painted story, 21 cues](https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/sfx-on-animation.mp4) · [app motion on the beat](https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/morph-ui-mono.mp4) · [typewriter](https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/typewriter-with-sound.mp4) · [page in 3D](https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/screen3d-with-sound.mp4) (each one opens in your browser)

<details>
<summary>Commands, one shared clock, and before and after noise reduction</summary>
<br>

| Job | Command | Guide |
|---|---|---|
| Instruments, score, music master | `clideo score bank`, `score render`, `score master` | [score](skills/clideo/references/studio-score.md) |
| Generate effects with ElevenLabs | `clideo sfx gen "heavy glass door closing softly, close, dry" glass.wav --dur 1.2 --dry-run` | [sound design](skills/clideo/references/sfx-design.md) |
| Your library | `clideo sfxlib index`, `sfxlib find "whoosh short"` | [effects](skills/clideo/references/sfx.md) |
| Free local effects | `clideo sfx whoosh`, `impact`, `pop` | [effects](skills/clideo/references/sfx.md) |
| Clean a noisy take | `clideo denoise take.mp4 clean.mp4` | [audio](docs/guide/audio.md#noise-reduction) |
| Mouth shapes | `clideo lips` | [voice](skills/clideo/references/studio-voice.md) |
| Mix, then master and encode | `clideo mix plan.json mix.wav`, `clideo finalize in.mov out.mp4` | [audio](skills/clideo/references/audio.md) |

```mermaid
flowchart LR
  T["One timeline<br/>exact frame rate, 24000/1001 included"] --> C["Every cue becomes<br/>a 48 kHz sample"]
  C --> M["Score"]
  C --> F["Effects"]
  C --> P["Picture"]
  V["Voice"] --> X["Mix"]
  M --> X
  F --> X
  X --> Z["clideo finalize<br/>−14 LUFS, true peak, H.264"]
  P --> Z
```

![Spectrogram of seven seconds of speech, with room noise and after noise reduction](docs/images/denoise.jpg)

The author's take with noise added on purpose: the pauses went from −39.9 to −57.6 dB, the speech lost 1.1 dB. The default is gentler than this test. A very spiky mix can land a little under the target: the PC film finished at −14.5 LUFS.
</details>

### Create from a sentence

For when there is no footage. **Say:** *"Make a 30 second ad for my product."*

<table>
<tr>
<td width="33%" valign="top"><a href="docs/guide/create.md"><img src="docs/images/tiles/product-ad.gif" alt="A real app filling in a form, choosing a post and sending a message"></a><br><b>Ad&nbsp;with&nbsp;your&nbsp;real&nbsp;product</b><br><sub>Your&nbsp;app&nbsp;is&nbsp;captured,&nbsp;not&nbsp;invented</sub></td>
<td width="33%" valign="top"><a href="docs/images/create-formats.png"><img src="docs/images/tiles/every-format.jpg" alt="The same moment composed for vertical and for widescreen"></a><br><b>Every&nbsp;channel</b><br><sub>Vertical&nbsp;and&nbsp;wide,&nbsp;composed&nbsp;apart</sub></td>
<td width="33%" valign="top"><a href="https://cdn.jsdelivr.net/gh/matheusbgodoi/CLIdeo-AI@main/docs/videos/orrery.mp4"><img src="docs/assets/cinema.gif" alt="An enamel moon crossing a brass orrery"></a><br><b>Short&nbsp;film</b><br><sub>Story&nbsp;and&nbsp;light,&nbsp;in&nbsp;2D&nbsp;or&nbsp;3D</sub></td>
</tr>
</table>

<details>
<summary>Studio modes: start one job at a time</summary>
<br>

Each command prints one production guide and calls no service, so the agent reads only what the job needs.

| You need | Start here |
|---|---|
| Ideas, script, camera positions and b-roll before recording | `clideo studio brief` |
| A finished cut from supplied footage | `clideo studio edit` |
| A sketch, overlay or 3D insert for another timeline | `clideo studio asset` |
| A complete animated story | `clideo studio film-2d` or `film-3d` |
| A launch film or ad | `clideo studio create` |
| A score, Foley, composite or grade | `clideo studio score`, `sound`, `vfx` or `color` |
| One technique | `clideo studio painterly`, `painterly-normal`, `painterly-voronoi`, `character`, `character-from-art`, `pastel`, `vfx-2d`, `curves`, `organic`, `motion`, `three`, `anime` or `hardware` |

[Studio guide](docs/guide/studio.md) · [Rebuild the orrery](docs/guide/studio.md#try-the-miniature) · [Audit board of that shot](docs/assets/cinema-qa.png) · [Tool contracts](skills/clideo/references/studio-clock.md)

A reference can also be rebuilt as an editable project and compared frame by frame with `clideo reverse`. The tool measures; the agent does the rebuilding: [workflow and limits](skills/clideo/references/reverse.md).
</details>

## Install

```bash
# the skill, for any agent supported by the skills CLI
npx skills add matheusbgodoi/CLIdeo-AI -g -y

# or the bundled installer: one copy in ~/.agents/skills, linked into ~/.claude/skills and ~/.codex/skills
npx github:matheusbgodoi/CLIdeo-AI install

# then, once per machine: the render workspace, a Python environment, fonts and a type-check
node ~/.agents/skills/clideo/scripts/clideo.mjs setup
```

You can also paste this page's link to your agent and ask it to install CLIdeo. Then start a new session and ask in plain language, in any language. To call it by name: `/clideo` in Claude Code, `$clideo` in Codex.

```text
Edita ~/Movies/take-03.mov em um reel com a edição viral tela dividida e deixa na minha mesa.
```

That asks for the viral split screen edit, left on the desktop. The reply and the captions come in the language you use.

### Requirements

- **Needed:** macOS or Linux, ffmpeg, Node 22.19 or newer with npm, Python 3.10 or newer, Google Chrome or Chromium.
- **For 3D and the Blender styles:** Blender, free. Tested with 5.2.
- **Optional, with your own accounts:** ElevenLabs for sound effects and voices, DaVinci Resolve Studio for conforming.
- **Optional fonts:** Chamberi Display and Redaction Italic are used if you own them. The bundled Playfair is the alternative (`"serifFont": "playfair"`).

`setup` installs [HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0) and React at fixed versions in `~/Developer/clideo-engine`. Change the place with `CLIDEO_ENGINE` or `setup --engine <dir>`.

### Update and uninstall

```bash
npx github:matheusbgodoi/CLIdeo-AI install                       # update: reinstall the skill
node ~/.agents/skills/clideo/scripts/clideo.mjs setup --skip-pip   # refresh the engine
npx github:matheusbgodoi/CLIdeo-AI uninstall                     # removes the skill and its links; the engine workspace stays
```

Stable versions are [GitHub releases](https://github.com/matheusbgodoi/CLIdeo-AI/releases) with notes. The CLI looks for a new one once a day and `clideo update` installs it. `CLIDEO_NO_UPDATE_CHECK=1` turns the check off.

## Documentation

- **[Guides with pictures](docs/guide/README.md)**: captions, editing, effects, audio, animation, retention, create mode, studio, CLI.
- **[29 use cases](docs/use-cases.md)**: what to say and what the agent does.
- **For agents**: [`SKILL.md`](skills/clideo/SKILL.md) and one [reference per topic](skills/clideo/references). Numbers state their source in [`sources.md`](skills/clideo/references/sources.md).
- **[Every command and flag](docs/guide/cli.md)** · **[Changes](CHANGELOG.md)** · **[Research behind the studio](docs/studio-research.md)**
- **Development**: `npm test` runs the suite. Conventions are in [`AGENTS.md`](AGENTS.md). The pictures of this page [can be rebuilt](docs/guide/stylized.md#rebuild-the-readme-gallery).

## Credits and license

MIT for this repository's code and docs. The vendored kits keep their own MIT notices: `skills/clideo/animate/` (cth9191/animate), `skills/clideo/paint/` (JohnHeibel/ClaudeAnimationBase) and [Cinetic](skills/clideo/cinetic/LICENSE.txt).

Caption look: CRIAs Captions (Premiere extension by the author). GitHub mark from primer/octicons (MIT). Typewriter face: Special Elite (Apache 2.0, fetched at setup). The demo excerpt and the photos of a speaker show the author's own reels. Product names and marks in the 3D scenes belong to their owners.
