"""
Starter scene for `clideo blender render` — copy it and replace the object and the moves.
Everything is built from code; the render settings are the ones the approved example uses.

  blender -b --factory-startup --python starter.py -- HDRI.exr OUT.blend [--preview]

A rounded black block enters from the bottom edge with an ease-and-whizz move, holds, and turns.
Frame: 9:16, transparent background; the object sits below the speaker's chin (camera shift_y).
"""
import bpy, math, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
HDRI, OUT = argv[0], argv[1]
PREVIEW = '--preview' in argv
FPS, N = 30, 60

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
sc = bpy.context.scene
sc.render.fps = FPS
sc.frame_start, sc.frame_end = 1, N

# ---- the object: a bevelled block in glossy black plastic with a brushed-metal band
bpy.ops.mesh.primitive_cube_add(size=1)
block = bpy.context.object
block.scale = (0.16, 0.06, 0.1)
bpy.ops.object.transform_apply(scale=True)
bev = block.modifiers.new('bevel', 'BEVEL'); bev.width = 0.008; bev.segments = 4
bpy.ops.object.shade_smooth()
m = bpy.data.materials.new('black_gloss'); m.use_nodes = True
b = m.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.015, 0.015, 0.018, 1)
b.inputs['Roughness'].default_value = 0.35
b.inputs['Coat Weight'].default_value = 0.4
block.data.materials.append(m)

bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.031, 0))
band = bpy.context.object
band.scale = (0.16, 0.002, 0.012)
mb = bpy.data.materials.new('alu'); mb.use_nodes = True
bb = mb.node_tree.nodes['Principled BSDF']
bb.inputs['Base Color'].default_value = (0.85, 0.86, 0.88, 1)
bb.inputs['Metallic'].default_value = 1.0
bb.inputs['Roughness'].default_value = 0.25
band.data.materials.append(mb)
band.parent = block

# ---- ease and whizz, baked one key per frame (references/blender-broll.md §4)
def whizz(t, x1=0.9, y1=0.0, x2=0.1, y2=1.0):
    """cubic-bezier(0.9, 0, 0.1, 1): slow off, fast middle, soft landing."""
    t = min(max(t, 0.0), 1.0)
    lo, hi = 0.0, 1.0
    for _ in range(40):  # solve x(u) = t
        u = (lo + hi) / 2
        x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u ** 2 * x2 + u ** 3
        lo, hi = (u, hi) if x < t else (lo, u)
    return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u ** 2 * y2 + u ** 3

def move(f, f0, f1, a, b):
    k = whizz((f - f0) / (f1 - f0))
    return a + (b - a) * k

for f in range(1, N + 1):
    z = move(f, 1, 16, -0.9, 0.0)                                    # enters from below the frame, fast
    turn = move(f, 1, 16, -40, 0) if f <= 34 else move(f, 34, 60, 0, 360)   # settles, holds, one turn
    block.location = (0, 0, z); block.rotation_euler = (0, 0, math.radians(turn))
    block.keyframe_insert('location', frame=f); block.keyframe_insert('rotation_euler', frame=f)

# ---- light: a top key hidden from glossy rays + side strips (black stays black, no white card in the gloss)
def area(name, loc, size, power, target=Vector((0, 0, 0))):
    d = bpy.data.lights.new(name, 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size; d.energy = power
    o = bpy.data.objects.new(name, d); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o)
    return o

key_top = area('key_top', (-0.1, 0.25, 1.45), (1.0, 0.7), 220)
key_top.visible_glossy = False
area('strip_left', (-0.95, -0.35, 0.45), (0.12, 1.0), 120)
area('rim_strip', (0.95, 0.7, 0.7), (0.12, 1.1), 150)

world = bpy.data.worlds.new('world'); sc.world = world; world.use_nodes = True
nt = world.node_tree
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color'])
nt.nodes['Background'].inputs['Strength'].default_value = 0.35

# ---- camera: full 9:16 frame so things enter through the real edges; object below the chin
cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 46
cam_d.sensor_fit = 'VERTICAL'; cam_d.sensor_height = 64; cam_d.shift_y = 0.125
cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam.location = Vector((0.55, -0.78, 0.33)).normalized() * 0.9
cam.rotation_euler = (-cam.location).to_track_quat('-Z', 'Y').to_euler()

# ---- render settings (the approved example's)
r = sc.render
r.engine = 'CYCLES'
r.resolution_x, r.resolution_y = (1080, 1920) if not PREVIEW else (540, 960)
r.film_transparent = True
r.image_settings.color_mode = 'RGBA'
c = sc.cycles; c.film_transparent_glass = True
c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03 if not PREVIEW else 0.08
c.samples = 384 if not PREVIEW else 64
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.sample_clamp_indirect = 3; c.blur_glossy = 1.0
r.use_persistent_data = True; r.use_motion_blur = True; r.motion_blur_shutter = 0.5
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'

bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
print('BUILT', OUT)
