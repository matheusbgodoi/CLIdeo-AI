"""Pose blocking and native layered actions for Blender 5.2."""

import math
import bpy
from ink import camera, flat, geometry, keys, outline, scene_setup


def channels(owner):
    data = owner.animation_data
    if not data or not data.action:
        return
    for layer in data.action.layers:
        for strip in layer.strips:
            bag = strip.channelbag(data.action_slot)
            if bag:
                yield from bag.fcurves


def block(owner, finish=False):
    for curve in channels(owner):
        for p in curve.keyframe_points:
            p.interpolation = "BEZIER" if finish else "CONSTANT"
            if finish:
                p.handle_left_type = p.handle_right_type = "AUTO_CLAMPED"
        curve.update()


def launch(root, rig):
    # Extra keys a quarter frame from contact keep the VECTOR secants
    # local. The interior Bezier spans use analytic ballistic tangents.
    samples = {}
    for start, duration, height in [(1, 12, 1.5), (13, 6, 0.375)]:
        for t in (0, 0.25, duration / 2, duration - 0.25, duration):
            u = t / duration
            samples[start + t] = (4 * height * u * (1 - u), 4 * height * (1 - 2 * u) / duration)
    frames = [(f, v[0]) for f, v in samples.items()]
    keys(root, "location", [(f, ((f - 1) * 0.14, 0, z)) for f, z in frames])
    block(rig)
    block(rig, finish=True)
    for c in channels(rig):
        if c.data_path != root.path_from_id("location"):
            continue
        for index, point in enumerate(c.keyframe_points):
            if c.array_index != 2:
                point.interpolation = "LINEAR"
                point.handle_left_type = point.handle_right_type = "VECTOR"
            elif point.co.y == 0:
                point.handle_left_type = point.handle_right_type = "VECTOR"
            else:
                x, y = point.co
                slope = samples[x][1]
                left = (x - c.keyframe_points[index - 1].co.x) / 3
                right = (c.keyframe_points[index + 1].co.x - x) / 3
                point.handle_left_type = point.handle_right_type = "FREE"
                point.handle_left = (x - left, y - left * slope)
                point.handle_right = (x + right, y + right * slope)
        c.update()


def corrective(mesh, rig, name, bone, axis, angle, deform):
    key = mesh.shape_key_add(name=name, from_mix=False)
    for v in key.data:
        v.co = deform(v.co.copy())
    driver = key.driver_add("value").driver
    var = driver.variables.new()
    var.name, var.type = "bend", "TRANSFORMS"
    target = var.targets[0]
    target.id, target.bone_target = rig, bone
    target.transform_type, target.transform_space = "ROT_" + axis, "LOCAL_SPACE"
    driver.expression = f"min(1,max(0,bend/{angle}))"
    return key


def validate(rig, mesh):
    root, spin = rig.pose.bones["Contact"], rig.pose.bones["Spin"]
    if spin.rotation_mode != "XYZ" or spin.parent != root:
        raise ValueError("Use an XYZ child for a long turn")
    if not any(c.type == "MAINTAIN_VOLUME" and c.free_axis == "SAMEVOL_Z" for c in root.constraints):
        raise ValueError("Missing Z volume constraint")
    curves = {(c.data_path, c.array_index): c for c in channels(rig)}
    loc = root.path_from_id("location")
    for axis in [0, 1]:
        for p in curves[loc, axis].keyframe_points:
            if p.interpolation != "LINEAR" or (p.handle_left_type, p.handle_right_type) != (
                "VECTOR",
                "VECTOR",
            ):
                raise ValueError("Horizontal motion must be linear")
    z = curves[loc, 2]
    for p in z.keyframe_points:
        if p.co.y == 0 and (p.handle_left_type, p.handle_right_type) != ("VECTOR", "VECTOR"):
            raise ValueError("Landing eases into the floor")
    for start, duration, height in [(1, 12, 1.5), (13, 6, 0.375)]:
        for frame in range(duration + 1):
            u = frame / duration
            if abs(z.evaluate(start + frame) - 4 * height * u * (1 - u)) > 0.0001:
                raise ValueError("Incorrect ballistic arc or bounce decay")
    if not z.evaluate(12) > 2 * z.evaluate(12.6) or z.evaluate(13) > 0.001:
        raise ValueError("Check impact velocity")
    turn = curves[spin.path_from_id("rotation_euler"), 1]
    if turn.evaluate(13) - turn.evaluate(1) < math.pi * 1.9:
        raise ValueError("Turn collapsed to shortest path")
    data = mesh.data.shape_keys
    if not mesh.add_rest_position_attribute or any(
        len(k.data) != len(mesh.data.vertices) for k in data.key_blocks
    ):
        raise ValueError("Shape topology or rest attribute missing")
    smear = next(c for c in channels(data) if "Smear" in c.data_path)
    if [f for f in range(1, 25) if smear.evaluate(f) > 0.01] != [8, 9]:
        raise ValueError("Smear must occupy the two designated exposures")
    if not data.animation_data.drivers:
        raise ValueError("Missing corrective driver")
    return {
        "turn": "XYZ",
        "impact": "VECTOR",
        "volume": "SAMEVOL_Z",
        "smear": [8, 9],
        "bounceHeightRatio": z.evaluate(16) / z.evaluate(7),
    }


def build():
    scene_setup("ffdfaf")
    camera((0, -9, 1.2), (0, 0, 1.2), 5)
    bpy.ops.object.armature_add(enter_editmode=True, location=(-1.3, 0, 0))
    rig = bpy.context.object
    base = rig.data.edit_bones[0]
    base.name = "Contact"
    base.tail = (0, 1, 0)
    child = rig.data.edit_bones.new("Spin")
    child.head, child.tail, child.parent = (0, 0, 0.36), (0, 1, 0.36), base
    bpy.ops.object.mode_set(mode="OBJECT")
    root, spin = rig.pose.bones["Contact"], rig.pose.bones["Spin"]
    root.constraints.new("MAINTAIN_VOLUME").free_axis = "SAMEVOL_Z"
    spin.rotation_mode = "XYZ"
    keys(spin, "rotation_euler", [(1, (0, 0, 0)), (13, (0, math.tau, 0))])
    keys(
        root,
        "scale",
        [(1, (1, 1, 0.7)), (3, (1, 1, 1)), (12, (1, 1, 1.08)), (13, (1, 1, 0.62)), (15, (1, 1, 1))],
    )
    launch(root, rig)
    # A switch channel for handoff testing. Actual foot solvers are rig-specific.
    for frame, value in [(1, 1), (2, 0), (12, 0), (13, 1)]:
        root["IK"] = value
        root.keyframe_insert(data_path='["IK"]', frame=frame)
    for c in channels(rig):
        if c.data_path.endswith('["IK"]'):
            for p in c.keyframe_points:
                p.interpolation = "CONSTANT"
    mesh = geometry("uv_sphere", "Seed", (0, -1, 0), flat("Berry", "ee5268"), radius=0.34)
    mesh.parent, mesh.parent_type, mesh.parent_bone = rig, "BONE", "Spin"
    mesh.add_rest_position_attribute = True
    mesh.shape_key_add(name="Basis")
    smear = mesh.shape_key_add(name="Smear", from_mix=False)
    for v in smear.data:
        v.co.x *= 1.7
    keys(smear, "value", [(7, 0), (8, 1), (9, 1), (10, 0)])
    block(mesh.data.shape_keys)
    corrective(mesh, rig, "Fold", "Spin", "Y", 1.4, lambda v: (v.x, v.y, v.z + 0.08 * max(v.x, 0)))
    outline(mesh, flat("Ink", "271336"))
    return validate(rig, mesh)
