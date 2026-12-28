"""Build an original, silent Cycles lighting study with no external assets."""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

out = Path(sys.argv[-1]).resolve()
out.mkdir(parents=True, exist_ok=False)
# Not read_factory_settings: that also deletes the Python packages of the user's installed extensions
bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 768, 432
scene.render.resolution_percentage = 100
scene.render.fps = 24
scene.frame_start, scene.frame_end = 1, 48
scene.render.filepath = str(out / "study_")
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.world = bpy.data.worlds.new("Night")
scene.world.color = (0.012, 0.024, 0.055)


def finish(name, rgb, metal=0, rough=0.35, glow=0):
    mat = bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    for key, value in {"Base Color": (*rgb, 1), "Metallic": metal, "Roughness": rough,
                       "Emission Color": (*rgb, 1), "Emission Strength": glow}.items():
        shader.inputs[key].default_value = value
    return mat


def part(name, mat, primitive, location, **kwargs):
    primitive(location=location, **kwargs)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return obj


def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def lamp(name, xyz, power, width, tint):
    bpy.ops.object.light_add(type="AREA", location=xyz)
    obj = bpy.context.object
    obj.name, obj.data.energy, obj.data.size, obj.data.color = name, power, width, tint
    aim(obj, (0, 0, 1.5))


mesh = bpy.ops.mesh
brass = finish("Turned brass", (0.83, 0.41, 0.106), 0.89, 0.23)
blue = finish("Midnight enamel", (0.018, 0.114, 0.151), 0.46, 0.21)
stone = finish("Stage", (0.008, 0.036, 0.057), 0.22, 0.39)
ember = finish("Sun", (1.0, 0.31, 0.044), 0.28, 0.32, 2.5)
ivory = finish("Stars", (1.0, 0.67, 0.29), 0.35, 0.21, 0.48)
part("Ground", stone, mesh.primitive_plane_add, (0, 0, 0), size=80)
part("Wall", stone, mesh.primitive_plane_add, (0, 3, 0), size=80, rotation=(math.pi / 2, 0, 0))
for index, (radius, bottom, height, mat) in enumerate([
        (1.1, 0, .12, brass), (1.03, .12, .24, blue), (.94, .36, .05, brass),
        (.61, .41, .07, blue), (.52, .48, .03, brass), (.08, .51, 1.4, brass)]):
    base = part(f"Base{index}", mat, mesh.primitive_cylinder_add, (0, 0, bottom + height / 2),
                radius=radius, depth=height, vertices=96)
    bevel = base.modifiers.new("Turned edge", "BEVEL")
    bevel.width, bevel.segments = .012, 3
center = Vector((0, 0, 1.90))
for i, (radius, tilt, width) in enumerate([(1.45, 0, .036), (1.36, 0, .009), (1.17, .60, .024)]):
    part(f"Orbit{i}", brass, mesh.primitive_torus_add, center, major_radius=radius,
         minor_radius=width, major_segments=120, rotation=(math.pi / 2, 0, tilt))
for i in range(36):
    angle = i * math.tau / 36
    part("Hour", ivory, mesh.primitive_uv_sphere_add,
         center + Vector((1.405 * math.cos(angle), 0, 1.405 * math.sin(angle))),
         radius=.023 if i % 3 == 0 else .009)
part("Sun", ember, mesh.primitive_uv_sphere_add, center, radius=.54, segments=64, ring_count=32)
moon = part("Moon", blue, mesh.primitive_uv_sphere_add, center, radius=.36, segments=64, ring_count=32)
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.lens = 55
for n in range(1, 49):
    t = (n - 1) / 47
    angle = math.pi * (.84 - .68 * t * t * (3 - 2 * t))
    moon.location = center + Vector((1.36 * math.cos(angle), -.99, .52 - .33 * math.sin(angle)))
    moon.keyframe_insert(data_path="location", frame=n)
    camera.location = (.75 - .5 * t, -11.7 + .50 * t, 3.4 - .45 * t)
    aim(camera, (0, 0, 1.68))
    camera.keyframe_insert(data_path="location", frame=n)
    camera.keyframe_insert(data_path="rotation_euler", frame=n)
lamp("Window", (-3, -3, 5), 550, 3, (1, .68, .38))
lamp("Edge", (2, 1.7, 4), 720, 2, (.38, .8, 1))
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out / "study.blend"))
