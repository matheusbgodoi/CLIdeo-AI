"""Run in background Blender on a saved shot with baked motion."""

import json
import math
from pathlib import Path
import sys

import bpy
from mathutils.bvhtree import BVHTree


def require(condition, message):
    if not condition:
        raise ValueError(message)


def frame(n):
    require(type(n) is int and -1048574 <= n <= 1048574, "Invalid frame")
    return n


def validate(config):
    kinds = ("contacts", "joints", "pairs", "arcs", "smears", "switches")
    require(set(config) <= {"first", "last", *kinds}, "Unknown audit option")
    first, last = frame(config["first"]), frame(config["last"])
    require(0 <= last - first < 100000, "Invalid frame range")
    for kind in kinds:
        require(isinstance(config.setdefault(kind, []), list), f"Expected {kind} array")
    require(any(config[k] for k in kinds), "No checks selected")
    for spec in config["contacts"]:
        require(set(spec) == {"object", "from", "to", "mm"}, "Invalid contact fields")
        require(first <= frame(spec["from"]) < frame(spec["to"]) <= last, "Invalid contact range")
        require(
            type(spec["mm"]) in (float, int) and 0 <= spec["mm"] < math.inf, "Invalid contact tolerance"
        )
    for spec in config["joints"]:
        require(
            set(spec) <= {"object", "bone", "degrees"} and first < last, "Invalid joint fields or range"
        )
        require(
            type(spec["degrees"]) in (float, int) and 0 < spec["degrees"] <= 180,
            "Invalid rotation tolerance",
        )
        require("bone" not in spec or bool(spec["bone"]), "Missing bone")
    for pair in config["pairs"]:
        require(isinstance(pair, list) and len(pair) == 2 and pair[0] != pair[1], "Invalid mesh pair")
    for spec in config["arcs"]:
        require(set(spec) == {"rig", "root", "spin", "from", "to", "height"}, "Invalid arc fields")
        require(first <= frame(spec["from"]) < frame(spec["to"]) <= last, "Invalid flight range")
        require(0 < spec["height"] < math.inf, "Invalid apex height")
    for spec in config["smears"]:
        require(set(spec) == {"mesh", "key"}, "Invalid smear fields")
    for spec in config["switches"]:
        require(set(spec) == {"rig", "bone", "property", "takeoff", "landing"}, "Invalid IK fields")
        require(first <= frame(spec["takeoff"]) < frame(spec["landing"]) - 1 < last, "Invalid IK range")
    return first, last


def tree(obj):
    require(obj.type == "MESH" and obj.data.polygons, f"Expected nonempty mesh: {obj.name}")
    vertices = [obj.matrix_world @ v.co for v in obj.data.vertices]
    return BVHTree.FromPolygons(vertices, [p.vertices[:] for p in obj.data.polygons])


def motion_checks(config):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "stylized"))
    from curves import channels

    objects = bpy.context.view_layer.objects

    for spec in config["arcs"]:
        rig = objects[spec["rig"]]
        root, spin = (rig.pose.bones[spec[k]] for k in ("root", "spin"))
        require(spin.rotation_mode == "XYZ" and spin.parent == root, "Expected XYZ spin child")
        require(
            any(
                c.type == "MAINTAIN_VOLUME"
                and c.free_axis == "SAMEVOL_Z"
                and not c.mute
                and c.influence > 0
                for c in root.constraints
            ),
            "Missing Z volume constraint",
        )
        paths = {(c.data_path, c.array_index): c for c in channels(rig)}
        start, end = spec["from"], spec["to"]
        for axis in (0, 1, 2):
            curve = paths[root.path_from_id("location"), axis]
            points = [p for p in curve.keyframe_points if start <= p.co.x <= end]
            require(
                len(points) >= 2 and points[0].co.x == start and points[-1].co.x == end,
                "Missing contact keys",
            )
            if axis == 2:
                require(
                    all(
                        p.handle_right_type == p.handle_left_type == "VECTOR"
                        for p in (points[0], points[-1])
                    ),
                    "Expected VECTOR impact",
                )
            else:
                require(
                    all(
                        p.interpolation == "LINEAR" and p.handle_right_type == "VECTOR" for p in points[:-1]
                    ),
                    "Expected linear horizontal flight",
                )
            for n in range(start, end + 1):
                u = (n - start) / (end - start)
                expected = (1 - u) * points[0].co.y + u * points[-1].co.y
                if axis == 2:
                    expected += 4 * spec["height"] * u * (1 - u)
                require(abs(curve.evaluate(n) - expected) < 1e-4, f"Flight mismatch at {n}, axis {axis}")

    for spec in config["smears"]:
        mesh = objects[spec["mesh"]].data
        key = mesh.shape_keys.key_blocks[spec["key"]]
        require(len(key.data) == len(mesh.vertices), "Shape key vertex count changed")
        curve = next(c for c in channels(mesh.shape_keys) if c.data_path == key.path_from_id("value"))
        exposures = [n for n in range(config["first"], config["last"] + 1) if abs(curve.evaluate(n)) > 0.01]
        require(bool(exposures) and exposures[-1] - exposures[0] <= 1, "Expected a one or two frame smear")

    for spec in config["switches"]:
        rig = objects[spec["rig"]]
        control = rig.pose.bones[spec["bone"]]
        prop = spec["property"]
        require(prop in control, "Missing IK switch property")
        path = control.path_from_id() + '["' + bpy.utils.escape_identifier(prop) + '"]'
        curve = next(c for c in channels(rig) if c.data_path == path)
        points = {p.co.x: p for p in curve.keyframe_points}
        for n in (spec["takeoff"] + 1, spec["landing"]):
            require(
                n - 1 in points and n in points and points[n - 1].interpolation == "CONSTANT",
                "Expected matched adjacent IK/FK keys",
            )
        for n in range(config["first"], config["last"] + 1):
            expected = int(n <= spec["takeoff"] or n >= spec["landing"])
            require(abs(curve.evaluate(n) - expected) < 1e-4, f"IK/FK hold mismatch at {n}")


def audit(config):
    first, last = validate(config)
    if config["arcs"] or config["smears"] or config["switches"]:
        motion_checks(config)
    scene = bpy.context.scene
    mm = scene.unit_settings.scale_length * 1000
    anchors, previous, hits = {}, {}, {}
    for n in range(first, last + 1) if any(config[k] for k in ("contacts", "joints", "pairs")) else ():
        scene.frame_set(n)
        graph = bpy.context.evaluated_depsgraph_get()
        trees = {}

        def evaluated(name):
            return bpy.context.view_layer.objects[name].evaluated_get(graph)

        def report(kind, index, value, limit):
            require(math.isfinite(value), "Non-finite measurement")
            if value > limit:
                item = hits.setdefault((kind, index), {"kind": kind, "index": index, "count": 0, "max": 0})
                item["count"] += 1
                if value > item["max"]:
                    item.update(frame=n, max=value)

        for i, spec in enumerate(config["contacts"]):
            if spec["from"] <= n <= spec["to"]:
                point = evaluated(spec["object"]).matrix_world.translation.copy()
                delta = (point - anchors.setdefault(i, point)).length * mm
                report("slide_mm", i, delta, spec["mm"])
        for i, spec in enumerate(config["joints"]):
            obj = evaluated(spec["object"])
            if "bone" in spec:
                bone = obj.pose.bones[spec["bone"]]
                basis = bone.parent.matrix.inverted() @ bone.matrix if bone.parent else bone.matrix
            else:
                basis = obj.matrix_local
            q = basis.to_quaternion().normalized()
            if i in previous:
                dot = abs(previous[i].dot(q))
                require(math.isfinite(dot), "Invalid quaternion")
                report("step_degrees", i, math.degrees(2 * math.acos(min(1, dot))), spec["degrees"])
            previous[i] = q
        for i, (a, b) in enumerate(config["pairs"]):
            for name in (a, b):
                if name not in trees:
                    trees[name] = tree(evaluated(name))
            report("surface_pairs", i, len(trees[a].overlap(trees[b])), 0)
    return {"first": first, "last": last, "mmPerUnit": mm, "hits": list(hits.values())}


config = json.loads(Path(sys.argv[-1]).read_text(encoding="utf8"))
result = audit(config)
print("CLIDEO_AUDIT " + json.dumps(result), flush=True)
if result["hits"]:
    raise RuntimeError("Motion or geometry outside shot tolerances")
