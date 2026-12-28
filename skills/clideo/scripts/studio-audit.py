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
    require(set(config) <= {"first", "last", "contacts", "joints", "pairs"}, "Unknown audit option")
    first, last = frame(config["first"]), frame(config["last"])
    require(0 <= last - first < 100000, "Invalid frame range")
    for kind in ("contacts", "joints", "pairs"):
        require(isinstance(config.setdefault(kind, []), list), f"Expected {kind} array")
    require(config["contacts"] or config["joints"] or config["pairs"], "No checks selected")
    for spec in config["contacts"]:
        require(set(spec) == {"object", "from", "to", "mm"}, "Invalid contact fields")
        require(first <= frame(spec["from"]) < frame(spec["to"]) <= last, "Invalid contact range")
        require(type(spec["mm"]) in (float, int) and 0 <= spec["mm"] < math.inf, "Invalid contact tolerance")
    for spec in config["joints"]:
        require(set(spec) <= {"object", "bone", "degrees"} and first < last, "Invalid joint fields or range")
        require(type(spec["degrees"]) in (float, int) and 0 < spec["degrees"] <= 180, "Invalid rotation tolerance")
        require("bone" not in spec or bool(spec["bone"]), "Missing bone")
    for pair in config["pairs"]:
        require(isinstance(pair, list) and len(pair) == 2 and pair[0] != pair[1], "Invalid mesh pair")
    return first, last


def tree(obj):
    require(obj.type == "MESH" and obj.data.polygons, f"Expected nonempty mesh: {obj.name}")
    vertices = [obj.matrix_world @ v.co for v in obj.data.vertices]
    return BVHTree.FromPolygons(vertices, [p.vertices[:] for p in obj.data.polygons])


def audit(config):
    first, last = validate(config)
    scene = bpy.context.scene
    mm = scene.unit_settings.scale_length * 1000
    anchors, previous, hits = {}, {}, {}
    for n in range(first, last + 1):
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
