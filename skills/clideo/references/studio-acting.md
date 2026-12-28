# Character acting, physics and saved-scene checks

For impact handles, volume, smear and IK switch checks read studio-curves.md.

Production heuristics below assume 24 fps. Adapt to the character, rig, units and register. Read studio-plugins.md only for the current solve.

## Four visible passes

1. **Story poses.** Inspect actual bone names, rest axes, rotation modes, joint limits, IK/FK switches and shape keys. Set a line of action. Oppose pelvis and ribcage. Put the centre of mass over the loaded support before the free foot rises. In silhouette at film size, check intention, hand shape, grip and negative space. Keep distinct hands in a two-handed task.
2. **Breakdowns.** Place anticipation, contact, compression, release and recovery. Animate the elbow through a consistent pole and respect the hinge direction. Inspect wrists from the reverse angle. Carry large head turns through the spine. Plot a hand in world and screen space. A hand reaches in an arc, slows into touch and rests when its task ends. Use a hand-space prop attachment or one common constraint target during contact. Match transforms before changing parents.
3. **Overlap.** Offset pelvis, chest, shoulder, elbow, wrist and fingers. Try chest two frames behind pelvis and fingertips four to six frames behind the initiating action. Reverse the lead when a hand pulls the body. Let hair settle last. Break a mechanical hold with a weight shift or breath. Keep quaternion signs continuous and filter Euler wraps before interpolation. Review both sides of every bake.
4. **Thought.** Try a gaze change a few frames before the head turns, then change the brow and cheek. Make lids follow gaze. Blink on thought changes. Cover the mouth to check if the emotion still reads. Add dialogue and mouth shapes per studio-voice.md. Keep asymmetry intentional.

## Body solve

For a heavy beat, export the rest rig and a short action from Auto-Rig Pro. Preserve units, axes, bind pose, frame origin, fps, root trajectory, floor and sole thickness. Import into a matching Cascadeur template. A fresh 30 fps scene stretched a 24 fps test. Check gravity against the scene units. Record original joint positions before applying physics. Mark fulcrums, run the physics correction, inspect centre of mass, support switches, ballistic arcs and landing.

On an authorized machine with an existing CEB integration, verify the bridge's own handshake, scene ID and script vocabulary. One production bridge listened on loopback port 8765. This is a site setting. Use a trusted existing tunnel or manual FBX interchange. Never expose the port publicly. Export a second sample after the solve. Transfer only the delta on the intended interval with tapered weight. Restore pinned hands and approved facial/prop layers. Compare matching frames before cloth.

## Fabric and exposure

List skin, underlayers and outer layers in dressing order. Model the whole garment and use reversible masks only where it stays hidden from **every** camera. Close and smooth collider proxies, apply scale consistently and inspect initial intersections. Begin with a preroll such as 32 frames. Check endpoints and intermediate frames, stretch relative to rest, skin exposure and seams. A sleeve can double in length while both pinned ends remain correct. Re-simulate after changing the body or the clock.

For a drawing on twos, hold both pictures from the same revision. Test stepped poses at shutter open, centre and close. Keep background motion and camera on ones if intended. A shutter straddling a held key can produce double arms. Move the change into the gap between exposures or disable deformation blur for that layer and test again.

Run `clideo studio audit` per studio-clock.md. Place markers on heel, ball, fingertips or prop contact points. Split heel-roll contact into intervals with a different support marker. Check the solved result from the film lens in colour as well as a clay reverse view. End with a real-time pass on the final clock.
