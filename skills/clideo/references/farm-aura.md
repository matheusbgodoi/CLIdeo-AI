# Farm Aura — cinematic founder edit

Status: **approved and posted by Matheus, 2026-11-05** ("founder aura" reel for Keymatic, v4; the v5 ending below fixes what he flagged after posting). Use it when he asks for an "edit farm aura", a "founder aura" / cinematic founder / build-in-public edit, or "like the startup reference". Every new one keeps the recipe and **changes the script and the b-roll**. The complete archive of the first one — sources, plans, timings, levels, mistakes — is `examples/farm-aura/README.md`; its private media (sting, generated SFX, LUT, voice take) are listed with hashes in `~/.config/clideo/farm-aura/manifest.json`.

For a group or event story with a drawn layer (sketch, spray, halftone, polaroids), continue in `graffiti-cut.md`.

## 1. Format
- 1080×1920 frame, the picture as a **16:9 window** (1080×608, y 656–1264) on pure black bars. Letterboxing is an intentional cinema look; there is no primary evidence that it helps reach [practice].
- Captions live **inside** the picture, anchored to its bottom edge (CaptionTrack `anchor.baselineY` = 1230), the card never moving as it fills (`captions.md` §5). The window is wider than the Reels rail: keep running lines ≤ 600 px centred.
- 24–30 fps footage, 29.97 output, ~40–45 s.

## 2. Structure (beats, not seconds)
1. **Raw opening, no narration** (~6 s): his own sound, plain Rec709, no look; a **Snapchat-style roast** caption (full-width translucent black bar, Helvetica Neue ~40 px white, emoji) from **frame 0** — e.g. "pov: o cara largou tudo pra programar 💀". Show real action: arriving, taking the laptop out, opening it. Never a take where he waits for the camera to start.
2. **B&W burst → blackout**: 5 shots × 0.15 s in high-contrast B&W with a shutter click each, then ~0.7 s of black and silence.
3. **"0,01 %" counter** on the music's first strong bar: cut-paper digits (cobalt on torn white paper, ink shadow, yellow scribble) built word by word over archive b-roll of famous builders (shown, never narrated as facts).
4. **Body**: archive/idol b-roll, one paper-cut newspaper shot on "the rest watches", eye close-up #1 (side), his trajectory clips, build-in-public proof (dashboard, map, code). Cuts accelerate act by act on the beat grid: ~1.8 → 0.9 → 0.6 → 0.3 → 0.15 s.
5. **Climax**: eye close-up #2 (frontal), the music **stops dead** on the question line with a reverb wash; one line in silence.
6. **Drop** on the payoff line, results montage (product, dashboard, map, logo on screen).
7. **Ending / logo sting** (approved 2026-11-05, also delivered standalone as a 16:9 1920×1080 sting with and without sound): the Noir Cut title render of the brand word with its cobalt recoloured to the brand colour, kept as is through burst, explosion and the word **assembling itself** (do not cut away from Noir's own flow). From the frame where Noir has the whole word, the word is **locked** in Noir's own box — same width, same centre line, never growing or moving. Each letter, left to right (~0.05 s stagger), keeps Noir's own pixels until its turn, then swaps **in place** through 3 cut-paper typefaces (~0.12 s each) and lands on the official wordmark letter in the brand colour. Erased letters reveal Noir's background reconstructed by inpainting (filling with a flat colour leaves a visible box). A **TV look** (bloom, scanlines, slight RGB split, flicker) and the paper grain cover the whole sting; **as the slogan starts to appear, both dissolve (~0.6 s) into a solid resting frame** - one flat background colour, the clean wordmark - and the slogan fades in and **holds to the last frame**. **Lockup in the golden ratio**, measured on ink: slogan ink width = wordmark width / phi (1.609 measured), gap from the wordmark's ink bottom to the slogan's cap top = wordmark ink height / phi^2 (2.609 measured), both centred on the wordmark's ink axis; small sans (Inter Medium ~28.6 px at 1920 wide, +2 % tracking).

**Sting sound design** (approved 2026-11-05): never reuse the Noir title's own track - it was cut for another picture (its impact landed 0.6 s before this explosion). Measure the picture's events frame by frame, run one Sonilo video-to-sfx pass with a segmented action map on those times, then engineer on top: keep what lands (riser into the flash, explosion, letter snaps), re-cut Sonilo's own snaps onto every typeface swap with a tiny rising tuned tick per official letter, move the stamp onto the measured settle, and give the slogan a **clean notification pop** (Sonilo pop body + a two-note glass ping E6 -> B6) as the brand's sound identity, at the same momentary loudness as the letter snaps (about -19 LUFS) and below the stamp. No hiss/CRT bed (it read as noise). Linear gain to -16 LUFS plus a peak limiter: single-pass loudnorm flattens the explosion against the silence. No symbol, no "free / no credit card" line.

Only **two** eye close-ups, far apart. Only him on screen. Each take used once.

## 3. Voice and script
- Narration in the reference's register: serious, slow, motivational, **third person** ("ele não espera estar pronto"), never describing what he does on screen. With a cloned voice (ElevenLabs instant clone from his own clean reel voice tracks), still third person.
- ElevenLabs v4 with direction tags (`[serious, slow]`) and `--lang pt`; check the take's language detection before use.
- Cut every line at **sustained** silence (≥ 150 ms under −45 dBFS) found in the take, never at the aligner's word end: aligners end words before the last syllable decays, and a stop consonant's closure (the gap before "te" in "diferente") is not an edge. Lines glued in the take share their quietest point; a line never carries the start of the next.

## 4. Picture
- **Grade with a static LUT** (`clideo lut`; for Sony S-Log3 the library's `FilmGreens` S-Log3 variant), plain LC-709 for the raw opening. A Resolve node graph with a luma-qualifier key flickered (frame-to-frame luma jitter 1.08 vs 0.03 on the source, measured on a static close-up); the fixed LUT measured 0.06. Do not key highlights per frame on noisy log footage.
- Phone (HLG) clips: tonemap to SDR, then match them to the neighbouring camera shots' look (mean/std transfer in Lab).
- Finish: fine grain, light halation, vignette; none on the raw opening beyond light grain.
- Flashes only where they mean something: the final burst and the drop. A flash on an ordinary cut reads as flicker.

## 5. Music and SFX
- Hype hip-hop instrumental; drop on the payoff. Music enters dry on the first narrated beat. **Constant bed** (`audio.md`): one gain, ~12 LU under the voice; the dead stop at the climax is an editorial cut, not automation.
- Shutter clicks on burst cuts, a motor-drive run under the 0.15 s flashes, a riser into the drop, a **clean** sub drop (no saturation) at moderate level, a master peak limiter, then −14 LUFS. Check the drop's peak after normalisation (target ≤ −1 dBTP, zero samples ≥ 0.99).

## 6. Deliver
`_upload.mp4` + `legenda_instagram.txt` (build-in-public promise, follow CTA), a no-music version, and before the final render a labelled storyboard PNG of real rendered frames (time, shot, line) plus an asset close-up sheet — he likes reviewing the sequence visually.
