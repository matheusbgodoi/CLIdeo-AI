# Light and colour · camera or Cycles

These are starting heuristics. Keep the approved project colour pipeline and compare the result through the actual output transform.

## Design the change

Build a strip of story beats. Give each one a value range, dominant temperature, saturation budget, protected material and exception. Try a warm introduction, a harder crowded middle, a low-chroma cool reversal with one warm practical and a softer return. Keep the same costume swatch in the strip. If the change is emotional, alter the source or setting before recolouring the wardrobe.

## Shape the light

- Sketch windows and practicals on the floor plan. Light the place first. Turn off any travelling face rig. Place a broad key about 45° to one side as a first test. For short lighting, turn the face so the camera sees more of the shadow cheek. Enlarge the apparent source to soften a shadow. Narrow spread or use grid and flags to limit spill. Test key alone at eyes, chest and shoes.
- Remove fill with a negative card before adding another source. Measure patch medians on comparable diffuse planes in linear light. A 4:1 lit-to-shadow ratio is a contrast trial, not a target for every skin or scene. Watch the far eye. Give dark surfaces something to reflect. Shape a small edge only where the subject merges into the set.
- Inspect light links, lamps below the floor, aim and lens-side contributions. If someone looks pasted in, restore environmental bounce and contact under the sole. Check a grey sphere and a chrome sphere on the receiving plane. Reduce reflections at night if their source has disappeared. On set lock exposure and white balance after a chart and skin test.
- Judge values in monochrome, then colour, at hero size and thumbnail. Compare first, key and last frames. Check for a bright background stealing the face, flat black hair, waxy highlights, clipped channels and white cloth losing folds.

## Manage colour once

Log footage needs the actual camera gamut and transfer. Inspect metadata and a known chart. S-Log3 alone does not identify the gamut. Separate HLG/PQ from SDR. Confirm monitoring, working space and display intent. Preserve a high-bit-depth master. Map HDR to SDR deliberately only when required. Retagging cannot convert pixels.

For CG keep scene-linear EXR with primaries and OCIO config recorded. Apply a chosen display look such as AgX to review copies. Keep the same show look on all creative reviews. A neutral diagnostic is useful for repair. Avoid baking a view into EXR and applying it again in Resolve.

## Resolve Studio

Work on a duplicated timeline, export a recoverable project or grade and target explicit clips. With an authorized MCP, inspect version, supported operations, colour management and selected graph before writing. Reacquire nodes after replacing a graph. A static qualifier is not tracked segmentation.

Separate input transform, balance/exposure, shot match, local repairs, shared look and output. Let RCM, ACES or explicit transforms own each conversion once. Compare a clean base with a restrained Film Look Creator or print-emulation branch fed the input it expects. Check halation on high contrast and grain after compression. Do not stack competing tone curves. Match neutral and skin patches on scopes and check the cut in motion for flicker, key chatter and temporal shifts. See studio-editing.md for the SDR encode check.
