# Audio — voice, music, SFX, loudness

Order for a recorded voice: repair clipping (`adeclip`, below) → `clideo denoise` when there is audible room noise or hiss (gentle: 12 dB; denoise.md) → the voice chain (leveling) → mix → −14 LUFS.

Everything is mixed by `clideo mix audio-plan.json mix.wav` (`scripts/mix.py`, one ffmpeg graph), muxed under the muted render, then normalised once by `clideo finalize`.

## Audio plan (`audio-plan.json`)
Paths are relative to the directory `clideo mix` runs in (the project folder). Example: `examples/five-repos/audio-plan.json`.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `duration` | seconds | **required** | Length of the mix (the cut's duration) |
| `voice.path` | path | required when there is a voice | Lossless voice of the cut (`cut_voice.wav`); omit `voice` for animations and b-roll (silent base track) |
| `voice.level` | bool | `true` | Voice chain below |
| `music` | object | none | Omit for a no-music mix |
| `music.path` | path | required with `music` | Track (WAV) |
| `music.offsetS` | seconds | `0` | Where the track starts playing: `dropInTrack − targetTime` |
| `music.gainDb` | dB | unset | Fixed bed gain (overrides the measured `bedLuUnderVoice`) |
| `music.duck` | bool | `false` | Legacy sidechain ducking — off by default since 2026-11-04 (constant-bed rule) |
| `music.duckRatio` / `music.duckThreshold` | number | `3` / `0.05` | Ducking strength (see Music) |
| `music.bedLuUnderVoice` | LU | `15` (with a voice) | Constant bed: the gain is measured once so the music sits this far under the voice (create mode uses 16; create-music.md) |
| `music.fadeInS` / `music.fadeOutS` | seconds | `0.3` / `0.8` | Fades at the start and end of the mix |
| `clips[]` | array | `[]` | B-roll audio: `{path, atS, durS, fromS = 0, gainDb = −18}` — `atS` reel time, `fromS` clip time, `durS` required |
| `sfx[]` | array | `[]` | `{path \| sfx (catalogue id) \| find + category + seed, atS, align?, peakDb? \| gainDb = −14, rate?, durS?, fadeInS?, fadeOutS?, clipStartS?, clipEndS?}` — sfx.md §4. Optional finite nonnegative clip bounds restrict actual sound playback to a composed picture interval; trimmed source samples are removed, not moved before the insert. Existing entries without bounds keep their behavior |

Output: 48 kHz stereo WAV, not loudness-normalised (`clideo finalize` does that once, at the end).

## Voice (always)
`"voice": {"path": "cut_voice.wav", "level": true}` applies: high-pass 80 Hz → breath gate (`agate`, −12 dB between words) → gentle `dynaudnorm` (max gain 4×) → 3:1 compressor (−22 dB threshold) → limiter at −1.5 dBFS. Measured on the "5 repos" take with the first chain (no gate, max gain 8×): LRA 5.4 → 1.9 LU, peak +0.1 → −1.5 dBFS. On the "calendário 2030" take that chain lifted breaths and room noise to −41 dB between words (the author heard them); the current chain keeps phrase-to-phrase spread at 1.96 dB (was 1.79) with the pauses at −49.8 dB. Keep the voice dry otherwise.

**Before mixing, check the take for clipping** (camera audio recorded too hot): count samples at ≥ 0.995 per kept block. If there are any, rebuild `cut_voice.wav` through `adeclip` (with 0.25 s of context around each block, −1 dB first) and **match the blocks to each other**: integrated loudness per block, gain to the median, clamp ±6 dB, written with 6 dB of headroom. On "calendário 2030": 18–456 clipped samples per block, a 7 LU spread between blocks, then peak −3.4 dBFS and no flat tops.

Extract the voice from the cut losslessly (`pcm_s24le`, 48 kHz) and keep it separate from the picture until the final mux.

## Music (optional — ask or follow the brief)
- Matheus's taste: clean trap / hip-hop instrumentals, often "slowed" (e.g. "Tell Em" slowed, "Ransom" instrumental). Find with the `youtube-downloader` MCP or `yt-dlp "ytsearch10:<query>"`; prefer high-view instrumental uploads, no vocals.
- **Find the drop**: momentary loudness / low-end RMS per 100 ms; the drop is the largest sustained jump (e.g. +55 dB in 20–120 Hz at 7.55 s).
- **Sync the drop** to the reel's biggest visual beat (reveal, flash, first item): `offsetS = dropInTrack − targetTime` (example: 7.55 − 4.20 → start the track at 3.35 s so the drop hits the Superman flash).
- **Level — constant bed, never ducking (Matheus's rule, 2026-11-04, every reel and film):** the music sits at one fixed level for the whole piece, low enough that it never fights the voice. Use `"duck": false` with `"bedLuUnderVoice"` (start at 14–16 LU under the voice and measure). No pumping, no dips between phrases, no rises in the gaps. Deliberate editorial effects that the user asked for — a full stop of the track on a climax with a reverb wash, the drop coming back — are cuts, not level automation, and stay allowed.
- Historical (ducked mixes, superseded): `"gainDb": -7, "duck": true, "duckRatio": 3, "duckThreshold": 0.05` left a trap bed ~12.5 LU under continuous speech; ratio 5 / thr 0.03 left it 19.5 LU under — inaudible on a phone.
- Fade in 0.3 s, fade out 0.8 s.
- **Rights**: commercial tracks can get the reel muted or demoted on Instagram. Always also deliver a **version without music** so the track can be added from Instagram's own library at the same drop.

## B-roll audio
`"clips": [{"path", "atS", "fromS", "durS", "gainDb": -16..-20}]` — only while the clip is visible, faded 80/150 ms; loud clips (−10 LUFS) at −20 dB.

## SFX
The user's own library comes first — catalogue, categories, alignment (onset/peak/end) and levels: `sfx.md`. A plan
entry can name a catalogue sound (`{"sfx": "whoosh-04", "atS": 4.33, "peakDb": -10}`) and the mixer lands it on the
frame. Without a library, the synthesized set below.

### Synthesized (`clideo sfx`, royalty-free)
| Effect | Use | Level in plan |
|---|---|---|
| `whoosh` (0.45 s, peak at 55 %) | every layout change (full↔split); start 20 ms before the change so the peak lands mid-transition | −14 dB |
| `whoosh --dur 0.35` (soft) | panel swaps inside a split, phone/card entrances | −16/−17 dB |
| `impact` | flashes, reveals, the drop moment | −10 dB |
| `pop` | badges, small UI (sparingly) | −18 dB |

Never on every jump cut; thin them out during dense speech. Every SFX belongs to a visual event.

## Loudness and delivery
- `clideo finalize in.mov out.mp4`: a measured gain to **−14 LUFS**; when that gain would push peaks past −1.6 dBFS (spiky audio: typewriter keys, clicks, SFX-only clips) a tanh soft clip and a 4×-oversampled limiter follow it; the encoded AAC is measured and gain/ceiling corrected until true peak ≤ −1 dBTP (≤ 5 rounds, best kept). H.264 yuv420p (Remotion renders yuvj420p), AAC 256k — macOS AudioToolbox `aac_at` when ffmpeg has it (on a typewriter clip: −2.7 dBTP where ffmpeg's `aac` gave −0.8), faststart. Voice/music reels need no limiting and get a pure gain.
- Verify: `ffmpeg -i out.mp4 -af ebur128=peak=true -f null -` → I ≈ −14.0, peak ≤ −1.
- Re-transcribe the final and diff against the cut transcript: same words, timing offset ≈ 0 (example: median 0 ms, max 140 ms).

## Drops and lines on a re-cut song (Graffiti Cut reel, 2026-11-11) [practice]
A drop lands **on a picture cut, after a payoff line** — never under someone speaking. When the story before it runs
longer than the song's intro, re-cut the song on bar lines (repeat intro bars) rather than letting the drop fall early;
verify by measuring the music stem's level jump against the cut time. With an instrumental and a vocal version of one
song, measure their offset by cross-correlating the low band and switch on bar lines: instrumental under any voice,
vocals on montages. Limit each spoken line's peaks before the mix (a shout must not clip) in addition to the master
limiter.
