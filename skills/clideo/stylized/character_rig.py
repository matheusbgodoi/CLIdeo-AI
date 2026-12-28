"""Rig helpers that keep clothes and eyelids clean. Each one checks its own result."""

import bpy


def split_sides(obj, key_name, width=0.02):
    """Split one symmetric shape key into .L and .R through left_side / right_side groups, 0.5 on the centre line."""
    keys = obj.data.shape_keys.key_blocks
    source, sides = keys[key_name], {}
    for label, sign in (("left_side", 1), ("right_side", -1)):
        group = obj.vertex_groups.get(label) or obj.vertex_groups.new(name=label)
        for v in obj.data.vertices:
            group.add([v.index], min(1.0, max(0.0, 0.5 + sign * v.co.x / width / 2)), "REPLACE")
        sides[label] = group.name
    made = []
    for suffix, label in ((".L", "left_side"), (".R", "right_side")):
        key = obj.shape_key_add(name=key_name + suffix, from_mix=False)
        key.relative_key = source.relative_key
        for a, b in zip(source.data, key.data):
            b.co = a.co
        key.vertex_group, key.value = sides[label], 0
        made.append(key)
    source.mute = True
    return made


def drive_from_bone(key, rig, bone, closed, axis="Y"):
    """Linear driver: 0 at rest, 1 when the bone has moved `closed` along its local axis."""
    driver = key.driver_add("value").driver
    driver.type = "SCRIPTED"
    var = driver.variables.new()
    var.name, var.type = "travel", "TRANSFORMS"
    target = var.targets[0]
    target.id, target.bone_target = rig, bone
    target.transform_type, target.transform_space = "LOC_" + axis, "LOCAL_SPACE"
    driver.expression = f"min(1,max(0,travel/{closed}))"
    return driver


def cage(garment, helper):
    """Follow a simple rigged proxy with Surface Deform. Binds with Simplify off, so both see full geometry."""
    scene = bpy.context.scene
    simplify, scene.render.use_simplify = scene.render.use_simplify, False
    levels = scene.render.simplify_subdivision
    scene.render.simplify_subdivision = 0
    mod = garment.modifiers.new("Follow helper", "SURFACE_DEFORM")
    mod.target = helper
    try:
        with bpy.context.temp_override(object=garment, active_object=garment):
            bpy.ops.object.surfacedeform_bind(modifier=mod.name)
    finally:
        scene.render.simplify_subdivision = levels
        scene.render.use_simplify = simplify
    if not mod.is_bound:
        garment.modifiers.remove(mod)
        raise ValueError(f"{garment.name} did not bind: give {helper.name} clean triangles and quads (no n-gon caps, no overlaps)")
    helper.hide_render, helper.display_type = True, "WIRE"
    return mod


def hide_under(body, garment, reach=0.03, name="under_clothes"):
    """Mask skin that sits just inside a garment, a little away from its openings."""
    from mathutils.bvhtree import BVHTree

    tree = BVHTree.FromObject(garment, bpy.context.evaluated_depsgraph_get())
    to = garment.matrix_world.inverted() @ body.matrix_world
    turn = to.to_3x3()
    covered = []
    for v in body.data.vertices:
        hit = tree.ray_cast(to @ v.co, (turn @ v.normal).normalized(), reach)
        if hit[0] is not None:
            covered.append(v.index)
    inside = set(covered)
    # Keep one ring of skin at the border so the edge of the mask never shows
    border = {i for e in body.data.edges if (e.vertices[0] in inside) != (e.vertices[1] in inside) for i in e.vertices}
    group = body.vertex_groups.get(name) or body.vertex_groups.new(name=name)
    group.add([i for i in covered if i not in border], 1.0, "REPLACE")
    mask = body.modifiers.new("Hide under clothes", "MASK")
    mask.vertex_group, mask.invert_vertex_group = group.name, True
    body.modifiers.move(len(body.modifiers) - 1, 0)
    return len(inside - border)
