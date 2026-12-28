# Poses, shape keys and F-curves

`clideo style curves bounce 1,7,8,9,13,16,19` builds and verifies a contact rig. See stylized/curves.py for native layered Action strips and channel bags in Blender 5.2.2. Use the owner's slot. Restrict edits to owned channels on a versioned Action. The example validator targets its named controls and timing. Adapt those names and intervals to a working rig.

- Preserve point count, order and connectivity across shape keys. Finish topology before Basis. Add Rest Position when Geometry Nodes needs the rest attribute. For procedural Displace keep object scale stable, animate shape deltas before displacement and check texture space.
- Correct elbow, shoulder and knee folds with pose-space keys. At the problem angle sculpt the residual over the evaluated pose, drive the correction from a local bend channel, clamp it and test both sides of the interval. Avoid driver cycles. A fast smear occupies one or two exposures with zero keys on either side. Inspect direction and silhouette at speed.
- For turns over 180° or flips, set the rotating control to XYZ Euler before keying. Key unwrapped angles through the turn and sample intermediate poses. Check for gimbal lock. Split axes across controls if needed. Avoid shortest-path quaternion interpolation for this move.
- Block in CONSTANT. Once poses read, convert the intended channels to BEZIER with AUTO_CLAMPED handles. Keep switches, stepped exposures and smears discrete. Put the root at the contact, Maintain Volume with Z free (RNA SAMEVOL_Z) on that root. Rotate a child at the centre.
- In flight use linear X/Y with VECTOR handles. For normalized time u, height = 4 H u (1-u) above equal takeoff and landing levels. Use a horizontal tangent at the apex and VECTOR handles at both contacts. The fixture adds near-contact keys and checks every integer sample. Never ease into impact. If retained speed is b, scale the next duration by b and peak by b² under constant gravity. Here b = 0.5.
- For legs, hold the planted IK target and pole, match FK transforms in world space at takeoff, change influence in one frame under acceleration. Match IK back before contact, key the return and hold the target. Roll heel → ball → toe with Foot Roll. Compare the evaluated ankle at both switches and run contact markers over each planted interval using studio-clock.md. The bounce fixture has no legs.

Check the report for XYZ, VECTOR, volume, smear exposures and height ratio. The integration suite deliberately damages three controls to check rejection. No Graph Pilot dependency.

## Audit another shot

Run `clideo studio audit bounce/scene.blend checks.json` after building the fixture. For another rig substitute its names and local-axis values. Each array is optional. Use one shot interval per smear and switch. The example switch is a keyed custom property with 1 for IK and 0 for FK.

```json
{"first":1,"last":13,
 "arcs":[{"rig":"Armature","root":"Contact","spin":"Spin","from":1,"to":13,"height":1.5}],
 "smears":[{"mesh":"Seed","key":"Smear"}],
 "switches":[{"rig":"Armature","bone":"Contact","property":"IK","takeoff":1,"landing":13}]}
```

These checks read active Action channels, assume Z up in control space and fail on invalid structure. Height is above the linear baseline in local units. Use evaluated contact markers separately for IK solver continuity and sliding.
