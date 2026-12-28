"""Probe only the integration test's own temporary files in a fresh process."""

from pathlib import Path
import sys
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, sys.argv[-2])
from curves import channels, validate
from blender_gp_ghibli import compatible


def load(name):
    bpy.ops.wm.open_mainfile(filepath=str(Path(sys.argv[-1]) / name / "scene.blend"), load_ui=False)
    return bpy.context.scene


scene = load("hero")
scene.frame_set(1)
assert scene.compositing_node_group and "Ghibli_Anime_Comp" in bpy.data.node_groups
drawings = bpy.data.objects["Ink"].data.layers["Fills"].frames
a, b = drawings[0].drawing, drawings[1].drawing
assert compatible(a, b)
b.attributes["stroke_id"].data[0].value = 2
assert not compatible(a, b)
for name in ("BG", "MG", "FG"):
    obj = bpy.data.objects[name]
    co = world_to_camera_view(scene, scene.camera, obj.matrix_world @ Vector((0.5, 0.5, 0)))
    assert abs(co.x - 1.1) < 1e-5 and abs(co.y - 1.1) < 1e-5, co

load("pastel")
for name in ("GlassShell", "Milk"):
    obj = bpy.data.objects[name]
    hull = obj.modifiers["Inverted hull"]
    assert hull.use_flip_normals and hull.material_offset == 1 and hull.offset == 1
    assert obj.data.materials[1].use_backface_culling
    assert any(
        n.type == "NEW_GEOMETRY" and n.outputs["Backfacing"].is_linked
        for n in obj.data.materials[0].node_tree.nodes
    )
assert any(m.type == "SHRINKWRAP" for o in bpy.data.objects for m in o.modifiers)

load("comic")
group = bpy.data.node_groups["Comic_Halftone_Shader"]
assert {"Base Color", "Outline Thickness", "Dot Resolution", "Hatching", "Dot Opacity"} <= set(
    group.interface.items_tree.keys()
)
load("explosion")
obj = bpy.data.objects["VFX_Explosion_Anime"]
assert {"Growth", "Evolution"} <= set(obj.data.shape_keys.key_blocks.keys())
assert (
    obj.active_material.surface_render_method == "BLENDED"
    and not obj.active_material.use_transparency_overlap
)

load("curves")
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
mesh = bpy.data.objects["Seed"]
validate(rig, mesh)
root = rig.pose.bones["Contact"]
z = next(c for c in channels(rig) if c.data_path == root.path_from_id("location") and c.array_index == 2)
for owner, attr, wrong in [
    (root.constraints[0], "free_axis", "SAMEVOL_X"),
    (rig.pose.bones["Spin"], "rotation_mode", "QUATERNION"),
    (z.keyframe_points[0], "handle_right_type", "AUTO_CLAMPED"),
]:
    previous = getattr(owner, attr)
    setattr(owner, attr, wrong)
    try:
        validate(rig, mesh)
    except ValueError:
        pass
    else:
        raise AssertionError(f"Failed to reject {attr}")
    setattr(owner, attr, previous)
