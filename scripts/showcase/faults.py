"""Plant one sliding contact, one rotation jump and one surface crossing in a copy of the orrery study."""

import math
import sys
import bpy

scene = bpy.context.scene
base, moon, camera = (bpy.data.objects[n] for n in ("Base0", "Moon", "Camera"))
for frame, slip in ((19, 0), (20, 0.06), (21, 0)):
    scene.frame_set(frame)
    base.location.x = slip
    base.keyframe_insert("location", frame=frame)
scene.frame_set(30)
camera.rotation_euler.z += math.radians(9)
camera.keyframe_insert("rotation_euler", frame=30)
moon.location = bpy.data.objects["Sun"].location.copy()
moon.location.y -= 0.5
moon.keyframe_insert("location", frame=30)
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1], copy=True)
