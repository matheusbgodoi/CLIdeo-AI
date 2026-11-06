# CLIdeo 0.22.0 — native reference validation

## Scope

Local reference reconstruction and portable video craft, using the existing Pillow/numpy/OpenCV/FFmpeg toolchain. HyperFrames study pinned at a81b34410868208035095fe454a09403bf4aaaba; no upstream runtime, source vendoring, account, generation or browser launch.

## Executed evidence

- Native reference integration tests use real encoded FFmpeg clips, not mocked persistence/render boundaries: fractional and high frame rates, one-frame flash, local caption switch, rotated dimensions, VFR rejection for sources and video assets, picture duration with longer audio, measured foreground bounds, consecutive full-resolution crops, cropped media provenance, editable motion and media rendering, missing/extra cuts, shortened picture, spatial differences, delayed/missing/ambiguous audio, narrow ROI, output preservation, pending scenes and reference passthrough rejection.
- Every-frame comparison of an independently generated synthetic reference against a separately authored native project: matching decoded picture count, rate and dimensions; no duration delta, missing frames or missing/extra cut candidates. The RGB SSIM result for this controlled synthetic example was 1.0. This is not evidence of automatic reconstruction or arbitrary-video fidelity.
- Opened and inspected the reference storyboard and the comparison sheet (reference | reconstruction | absolute difference). The sample includes typography, a translated shape, a resized shape and hard scene changes. Its sound is intentionally absent; audio lag behavior is verified separately with nonperiodic sound and silence fixtures.
- Installed CLI smoke also completed check → native render with original audio → every-frame comparison on the synthetic fixture; audio-envelope lag measured as zero.
- Full repository `npm test`: 180 passed, zero failures, zero skips. The existing Remotion source/dependencies were not modified, and no browser-based Remotion render or GUI test was run.

![Native reference storyboard](images/reverse-validation-storyboard.png)

## Retained local review artifact

`~/Developer/clideo-engine/reels/reference-rebuild-validation-20261106/` contains the reference, editable project, reconstructed MP4, comparison JSON/report/sheet and consecutive decoded output frames. It is synthetic validation material, not a user's reference film.

## Review fixes

Independent Standards/Spec review found output-overwrite risk, an existing extraction-sidecar collision, empty spatial cells for very narrow ROI, VFR assets treated by their average frame rate, and full-frame reference-derived extraction reuse. Each observed behavior was reproduced with a failing regression before correction. JSON reports now create files exclusively; extraction protects the sidecar; comparison adapts the grid; video layers reject VFR; validation reads the native extraction provenance.

## Limits

The agent must author/review actual scene content. Native JSON supports rect/ellipse/text/image/video with finite keyframes, not arbitrary shaders, masks or recovered hidden layers. Sophisticated existing CLIdeo scene sources can be retained and rendered as replaceable media. Cut/ink detection is heuristic; RGB similarity is not semantic equivalence; audio-envelope lag is not phoneme verification. Untracked re-encoded passthrough and flattened media still require honest provenance review. Nonzero audio/video timestamp offsets need explicit stream inspection, as documented in reverse.md.
