"""Studio order for one character: collections, names, scale, transforms and leftover vertex groups.

    clideo style hygiene FILE.blend NAME            # report only
    clideo style hygiene FILE.blend NAME COPY.blend # fix, then save a copy
"""

import json
import re
import sys
import bpy
from mathutils import Matrix

LAYOUT = {"Model": ("Clothes", "Hair_Scalp"), "Rig": ("Rig_Helpers",)}
TEMPORARY = re.compile(r"^(tmp|temp|test|group)([ _.\-]?\d*)?$", re.I)


def _child(parent, name):
    found = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if name not in parent.children:
        parent.children.link(found)
    return found


def collections(name, scene=None):
    """CH_<Name>_Model (_Clothes, _Hair_Scalp), CH_<Name>_Rig (_Rig_Helpers), Render (Lights, Backdrop)."""
    scene = scene or bpy.context.scene
    character = _child(scene.collection, f"CH_{name}")
    made = {"Character": character}
    for part, inner in LAYOUT.items():
        made[part] = _child(character, f"CH_{name}_{part}")
        for label in inner:
            made[label] = _child(made[part], f"CH_{name}_{label}")
    made["Render"] = _child(scene.collection, "Render")
    for label in ("Lights", "Backdrop"):
        made[label] = _child(made["Render"], label)
    return made


def place(collection, *objects):
    """Move objects between scene collections. Light Linking receivers are collections too: leave those alone."""
    scene = bpy.context.scene.collection
    visible = {scene, *scene.children_recursive}
    for o in objects:
        for owner in [c for c in o.users_collection if c in visible]:
            owner.objects.unlink(o)
        collection.objects.link(o)


def members(name):
    root = bpy.data.collections.get(f"CH_{name}")
    return list(root.all_objects) if root else []


def used_groups(obj):
    """Vertex groups something reads: modifiers, bones, shape keys and constraints."""
    used = {k.vertex_group for k in obj.data.shape_keys.key_blocks} if getattr(obj.data, "shape_keys", None) else set()
    for m in obj.modifiers:
        for p in m.bl_rna.properties:
            if p.type == "STRING" and "vertex_group" in p.identifier or p.identifier.endswith("_vertex_group"):
                used.add(str(getattr(m, p.identifier)))
        if m.type == "ARMATURE" and m.object:
            used.update(b.name for b in m.object.data.bones)
    for other in bpy.data.objects:
        for c in other.constraints:
            if getattr(c, "target", None) == obj:
                used.add(getattr(c, "subtarget", ""))
    return used


def height(objects):
    corners = [o.matrix_world @ v.co for o in objects if o.type == "MESH" and not o.hide_render for v in o.data.vertices]
    return max(c.z for c in corners) if corners else 0.0


def audit(name, low=1.6, high=1.7):
    """Problems as short sentences. An empty list is clean."""
    bpy.context.view_layer.update()
    hits, objects = [], members(name)
    if not objects:
        return [f"CH_{name} is missing or empty"]
    tall = height(objects)
    if not low <= tall <= high:
        hits.append(f"The top is {tall:.3f} m above the floor, expected {low} to {high}")
    for o in objects:
        prefix = {"MESH": "GEO", "CURVES": "CURV", "CURVE": "CURV"}.get(o.type)
        if prefix and not o.name.startswith(f"{prefix}_{name}_"):
            hits.append(f"{o.name}: expected the prefix {prefix}_{name}_")
        if o.data and o.data.users == 1 and o.data.name != o.name:
            hits.append(f"{o.name}: its data is called {o.data.name}")
        if o.type == "MESH":
            if any(abs(s - 1) > 1e-5 for s in o.scale) or any(abs(r) > 1e-5 for r in o.rotation_euler):
                hits.append(f"{o.name}: unapplied rotation or scale")
            for g in o.vertex_groups:
                if TEMPORARY.match(g.name) and g.name not in used_groups(o):
                    hits.append(f"{o.name}: unused temporary group {g.name}")
    return hits


def fix(name):
    """Rename, sync data names, apply rotation and scale, and drop unused temporary groups."""
    changed = []
    for o in members(name):
        prefix = {"MESH": "GEO", "CURVES": "CURV", "CURVE": "CURV"}.get(o.type)
        if prefix and not o.name.startswith(f"{prefix}_{name}_"):
            old = o.name
            o.name = f"{prefix}_{name}_" + re.sub(r"^(GEO|CURV)_", "", old).replace(" ", "_")
            changed.append(f"{old} is now {o.name}")
        if o.data and o.data.users == 1 and o.data.name != o.name:
            o.data.name = o.name
        if o.type != "MESH":
            continue
        # A rigged, animated, parented or shared mesh keeps its transform: baking it in would move something else
        blocked = o.parent or o.children or o.animation_data or o.data.users > 1 or any(m.type in {"ARMATURE", "MIRROR", "ARRAY"} for m in o.modifiers)
        _, rotation, scale = o.matrix_basis.decompose()
        turn = Matrix.LocRotScale(None, rotation, scale)
        if turn != Matrix.Identity(4) and not blocked:
            o.data.transform(turn, shape_keys=True)
            if turn.determinant() < 0:
                o.data.flip_normals()
            o.matrix_basis = Matrix.Translation(o.matrix_basis.translation)
            changed.append(f"{o.name}: applied rotation and scale")
        used = used_groups(o)
        for g in [g for g in o.vertex_groups if TEMPORARY.match(g.name) and g.name not in used]:
            changed.append(f"{o.name}: removed {g.name}")
            o.vertex_groups.remove(g)
    return changed


if __name__ == "__main__":
    name, *target = sys.argv[sys.argv.index("--") + 1 :]
    changes = fix(name) if target else []
    result = {"character": name, "changed": changes, "problems": audit(name)}
    if target:
        bpy.ops.wm.save_as_mainfile(filepath=target[0], copy=True)
    print("CLIDEO_HYGIENE", json.dumps(result))
