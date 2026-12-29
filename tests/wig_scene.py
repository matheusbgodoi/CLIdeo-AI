"""A head that turns and stops, shoulders, long hair and a braid: the smallest scene that shows what hair does."""

import math
import sys

import bpy
import numpy as np

bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = scene.render.resolution_y = 256
scene.frame_start, scene.frame_end = 1, 40
head = bpy.data.objects.new("Head", None)
scene.collection.objects.link(head)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.1, segments=48, ring_count=24)
bpy.context.object.name, bpy.context.object.parent = "Skull", head
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.2, location=(0, 0, -0.34))
bpy.context.object.name = "Shoulders"

rng = np.random.default_rng(0)
count, points = 900, 20
around = rng.uniform(0.55, math.tau - 0.55, count) - math.pi / 2
up = rng.uniform(0.3, 1.5, count)
around = np.where(up > 0.85, rng.uniform(0, math.tau, count), around)  # a hairline in front, a full crown
roots = np.stack([np.cos(up) * np.cos(around), np.cos(up) * np.sin(around), np.sin(up)], 1)
hair = np.empty((count + 60, points, 3))
hair[:count, 0], way = roots * 0.103, roots * 0.5 + [0, 0, 0.2]
for i in range(1, points):
    way = way * 0.72 + np.array([0, 0, -0.28])
    p = hair[:count, i - 1] + way / np.linalg.norm(way, axis=1, keepdims=True) * 0.018
    for center, radius in ((np.zeros(3), 0.106), (np.array([0, 0, -0.34]), 0.206)):
        far = np.linalg.norm(p - center, axis=1, keepdims=True)
        p = np.where(far < radius, center + (p - center) / far * radius, p)
    hair[:count, i] = p
hair[count:] = np.stack([np.full(points, 0.085), np.full(points, -0.1), np.linspace(0.04, -0.12, points)], 1) + rng.normal(0, 0.004, (60, 1, 3))
curves = bpy.data.hair_curves.new("Wig")
curves.add_curves([points] * len(hair))
curves.points.foreach_set("position", hair.astype("f4").ravel())
curves.points.foreach_set("radius", np.full(hair.size // 3, 0.0008, "f4"))
curves.attributes.new("group", "INT", "CURVE").data.foreach_set("value", np.r_[np.zeros(count, int), np.full(60, 2)])
wig = bpy.data.objects.new("Wig", curves)
scene.collection.objects.link(wig)
wig.parent = head
# the same wig with a hole at the back and a tuft that starts in the air: what a check has to catch
root = hair[:count, 0]
patchy = hair[:count][~((np.abs(np.arctan2(root[:, 0], root[:, 1])) < 0.6) & (root[:, 2] > 0.045))]
patchy = np.concatenate([patchy, patchy[:80] + [0, 0, 0.05]])
data = bpy.data.hair_curves.new("Patchy")
data.add_curves([points] * len(patchy))
data.points.foreach_set("position", patchy.astype("f4").ravel())
bad = bpy.data.objects.new("Patchy", data)
scene.collection.objects.link(bad)
bad.parent, bad.hide_render = head, True
# head and shoulders in one mesh, shoulders first, with the crown named: the check looks at the head only
parts = [bpy.data.objects[n] for n in ("Shoulders", "Skull")]
corners = [np.array([o.matrix_basis @ v.co for v in o.data.vertices]) for o in parts]
faces = [[tuple(i + shift for i in f.vertices) for f in o.data.polygons] for o, shift in zip(parts, (0, len(corners[0])))]
mesh = bpy.data.meshes.new("Bust")
mesh.from_pydata(np.concatenate(corners).tolist(), [], faces[0] + faces[1])
bust = bpy.data.objects.new("Bust", mesh)
scene.collection.objects.link(bust)
bust.hide_render = True
high = np.concatenate(corners)[:, 2]
bust.vertex_groups.new(name="Crown").add(np.where(high > 0.06)[0].tolist(), 1, "REPLACE")
bust.vertex_groups.new(name="Chin").add(np.where((high < -0.06) & (np.arange(len(high)) >= len(corners[0])))[0].tolist(), 1, "REPLACE")
for name, parent in (("Stud", head), ("Loose", None)):  # one earring in the ear, one that stays behind when the head turns
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    o.location, o.parent = (0.1, 0, 0) if parent else (0.1, -0.02, -0.01), parent
bpy.data.objects["Loose"].keyframe_insert("location", frame=1)
bpy.data.objects["Loose"].location.x += 0.04
bpy.data.objects["Loose"].keyframe_insert("location", frame=12)
for frame, angle in ((1, 0), (4, 0), (12, 0.7), (40, 0.7)):
    head.rotation_euler.z = angle
    head.keyframe_insert("rotation_euler", frame=frame)
camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
scene.collection.objects.link(camera)
camera.location, camera.rotation_euler = (0, -1.4, -0.12), (math.pi / 2, 0, 0)
scene.camera = camera
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
scene.collection.objects.link(sun)
sun.data.energy, sun.rotation_euler = 4, (0.7, 0.3, 0)
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1])
