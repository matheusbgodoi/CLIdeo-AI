# Private Envato inventory and source auditions

This experiment answers which parts of an operator-supplied media collection are actually new and useful, and which source media can be auditioned without opening an Adobe project. It does not register any assets or change CLIdeo's installed libraries.

## Reproduce

Python 3, Pillow, and FFmpeg/ffprobe must already be available. Run from any working directory:

```sh
python3 inventory.py SOURCE_DIRECTORY OUTPUT_ANALYSIS_DIRECTORY
python3 compare_audio.py OUTPUT_ANALYSIS_DIRECTORY/catalog.json ACTIVE_SFX_CATALOG OUTPUT_ANALYSIS_DIRECTORY/audio-overlap.json
python3 render_auditions.py OUTPUT_ANALYSIS_DIRECTORY/direct-media-candidates.json OUTPUT_DEMOS_DIRECTORY
```

`SOURCE_DIRECTORY` is read only. Outputs must be outside it. The inventory hashes every regular source file, parses ZIP/MOGRT member tables, reads MOGRT controls, and probes every audio/video container. It does not run source templates, scripts, or executables. Apple resource metadata is excluded. A `.mbr` Motion Bro package was observed to be ZIP; the inventory supports its member table too. The `.fxm` was observed to start with JSXBIN and remains opaque.

`direct-media-candidates.json` is a private, operator-specific selection manifest, generated during this investigation and kept in the output folder. It contains full source paths and ffprobe metadata. The renderer expects the fifteen candidate IDs selected for the current study; it is a review prototype, not a general import command.

## Evidence boundaries

- SHA-256 identifies source bytes. Identical source-file hashes prove exact copies, including matches against the existing SFX catalog.
- A ZIP member CRC is inventory metadata, not a cryptographic duplicate claim. Full source hashes do not claim every compressed stream was decoded.
- ffprobe establishes codec, resolution, frame rate, alpha pixel format and duration. It does not establish visual quality or reproduce Adobe compositing.
- MOGRT control names establish exposed parameters. They do not establish the underlying animation curves or exact look.
- Auditions demonstrate actual source video/audio decoded and composed by FFmpeg. They are private source derivatives, not original code recipes licensed by this repository.
- Gradient `Shape_*.mov` examples are monochrome light maps, explicitly remapped into color for their audition. They are not pre-colored standalone backgrounds.
- The grunge texture audition overlays the original texture over a simple crossfade. The source is not a monotonic transition matte; this adaptation does not reproduce its original AE blend graph.
- SFX comparison catches byte-identical files. Transcoded duplicates can remain among the unmatched identities.

## Review and integration

Source paths, private thumbnails, private derivatives and commercial archive/project binaries stay outside the repository. The review branch holds original inspection/rendering code only. Approving an audition does not imply permission to redistribute its commercial source. After the user's selection, a private asset registry can point to that source while original procedural recreations can be integrated separately.

All audition statuses start `pending`. Keep source identity and category separate from a human preference verdict. A rejected look can still teach a useful timing technique; a liked look still needs real pipeline integration and safe-zone validation.

## Additional private galleries

```sh
python3 extract_motion_previews.py OUTPUT_ANALYSIS_DIRECTORY/catalog.json OUTPUT_SOURCE_DIRECTORY/motion-bro-previews
python3 extract_audio_candidates.py OUTPUT_ANALYSIS_DIRECTORY/catalog.json OUTPUT_ANALYSIS_DIRECTORY/audio-overlap.json OUTPUT_SOURCE_DIRECTORY/novos-sons
python3 validate_media.py OUTPUT_SOURCE_DIRECTORY/motion-bro-previews/manifest.json OUTPUT_ANALYSIS_DIRECTORY/motion-bro-validation.json
python3 validate_media.py OUTPUT_SOURCE_DIRECTORY/novos-sons/manifest.json OUTPUT_ANALYSIS_DIRECTORY/audio-candidates-validation.json --stream audio
```

The preview extractor only writes bounded MP4/JPG files, using generated destination names. It reads neither executable scripts nor AEP payloads. The private gallery can export selections; a stored decision is valid only while its file SHA-256 matches. Old decisions stored without a hash invalidate to pending. The audio gallery deduplicates exact identities, copies unmatched sources and verifies their hashes before writing them. Its filename-derived tags are explicitly heuristic.

Both galleries link back to the laboratory's `ABRA AQUI.html`. They are private review artifacts, not public application routes. The 301 packaged previews are original vendor examples, not 301 newly implemented CLIdeo effects.

## Current review findings

The six rendered SFX auditions (IDs 27–32) are already present byte-for-byte in the active SFX library. They demonstrate existing source material, not six new capabilities. The separate `novos-sons` gallery exposes 110 unmatched unique file hashes; transcodes of already-known sounds may still be present.

The complete source inventory contains 1,645 non-Apple-metadata files (11,795,376,203 bytes), 1,616 unique SHA-256 identities and 13 duplicate groups. All 393 loose audio/video containers were probed successfully. It includes 360 loose MOGRT, 58 loose AEP, and 44 ZIP archives with 1,844 members. The separate Motion Bro package holds 895 members, including 301 preview videos and 301 AEP presets. Counts of loose files and packaged members are intentionally separate; packaged content is not claimed unique against extracted content.

All 15 source auditions and all 301 packaged preview videos passed full FFmpeg video decoding. Gallery script parsing and stale-SHA/legacy-decision invalidation were checked with Node. A visual contact sheet was inspected, with closer samples for dust, texture-assisted cut, shutter and noise. No claim is made that metadata inspection reconstructs every vendor animation or that a 6-second audition predicts viral performance.

All 110 copied unmatched audio candidates passed full FFmpeg audio-stream decoding. This is a decode check, not a listening verdict.

Dust-source alpha was checked on all 100 original frames: 27 contain nonzero alpha and 73 are transparent. Early still samples missed the sparse particles. Audition 23 makes that alpha dark and expands it for inspection; it does not invent particles or claim this is the untouched original appearance.
