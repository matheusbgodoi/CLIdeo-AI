# Create mode — music, SFX and the mix

## Music
- Sources in order: the user's licensed track · a local generator (ACE-Step 1.5, MIT per its model card — install on
  request only, on the machine with the GPU) · a provider the user pays for. Commercial music on Instagram may be
  muted: deliver a version without it when the track is not cleared.
- Prompt with genre, mood, BPM, instruments, "instrumental, no vocals, ad music"; ask for ~6 s MORE than the film:
  generators often end early (sources.md). Several seeds; the user picks by ear.
- Fit by whole bars: `clideo create extend_music SRC OUT --end <film end − 0.5>` (measures BPM, repeats bars on the
  beat grid, 15 ms crossfade). Never time-stretch to fit.

## SFX
On picture events: pops for arriving cards, soft whooshes on camera moves and card lifts, clicks on real cursor
clicks, typing under typed states, a success sound on "live", a notification sound on the push. Align the audible
onset (or the peak of a whoosh) to the frame. Library/provider licences apply — note them in the hand-off.

## Mix
- Narrated cut: `clideo mix` with the voice unprocessed or lightly levelled (TTS is already even),
  `"music": {"bedLuUnderVoice": 16}` — a CONSTANT bed (no ducking, no pumping; heuristic from the approved ad),
  SFX ~6 dB under their sound-only level.
- Sound-only cut: music and SFX carry it; same picture.
- Loudness: −14 LUFS integrated, true peak ≤ −1 dBTP (`clideo finalize`, or two-pass loudnorm on the WAV).
