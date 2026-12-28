"""Hair curves in four steps, built from the hair assets that ship with Blender."""

import math
from pathlib import Path
import bpy
import numpy as np

ASSETS = Path("datafiles/assets/nodes/procedural_hair_node_assets.blend")
PARTS = ("Interpolate Hair Curves", "Clump Hair Curves", "Create Guide Index Map", "Hair Curves Noise", "Trim Hair Curves")


def assets():
    missing = [n for n in PARTS if n not in bpy.data.node_groups]
    if missing:
        path = Path(bpy.utils.resource_path("LOCAL")) / ASSETS
        with bpy.data.libraries.load(str(path)) as (source, target):
            target.node_groups = [n for n in missing if n in source.node_groups]
    return {n: bpy.data.node_groups[n] for n in PARTS}


def stack():
    """Guides in. 1 interpolate, 2 clump, 3 clump again on random strands, 4 loosen and trim a few flyaways."""
    name = "Groom_4_Step"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    parts = assets()
    tree = bpy.data.node_groups.new(name, "GeometryNodeTree")
    tree.is_modifier = True
    face, nodes, links = tree.interface, tree.nodes, tree.links
    face.new_socket(name="Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    for label, kind, value in [
        ("Density", "Float", 60000.0), ("Viewport Amount", "Float", 1.0), ("Clump", "Float", 0.75), ("Second Clump", "Float", 0.6),
        ("Second Clump Guides", "Float", 0.06), ("Flyaways", "Float", 0.14), ("Flyaway Noise", "Float", 0.006), ("Radius", "Float", 0.00022),
        ("Seed", "Int", 0), ("Material", "Material", None),
    ]:
        socket = face.new_socket(name=label, in_out="INPUT", socket_type="NodeSocket" + kind)
        if value is not None:
            socket.default_value = value
    face.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    i = nodes.new("NodeGroupInput").outputs

    def add(kind, args, **options):
        n = nodes.new(kind)
        for k, v in options.items():
            setattr(n, k, v)
        for k, v in args.items():
            links.new(v, n.inputs[k]) if isinstance(v, bpy.types.NodeSocket) else setattr(n.inputs[k], "default_value", v)
        return n

    def part(label, **args):
        return add("GeometryNodeGroup", {k.replace("_", " "): v for k, v in args.items()}, node_tree=parts[label])

    def chance(probability, offset):
        seed = add("ShaderNodeMath", {0: i["Seed"], 1: float(offset)}, operation="ADD").outputs[0]
        return add("FunctionNodeRandomValue", {"Probability": probability, "Seed": seed}, data_type="BOOLEAN").outputs[0]

    dense = part("Interpolate Hair Curves", Geometry=i["Geometry"], Part_by_Mesh_Islands=True, Density=i["Density"], Viewport_Amount=i["Viewport Amount"], Seed=i["Seed"]).outputs[0]
    first = part("Clump Hair Curves", Geometry=dense, Factor=i["Clump"], Shape=0.35, Tip_Spread=0.002, Existing_Guide_Map=True).outputs[0]
    drop = add("ShaderNodeMath", {0: 1.0, 1: i["Second Clump Guides"]}, operation="SUBTRACT").outputs[0]
    few = add("GeometryNodeDeleteGeometry", {"Geometry": first, "Selection": chance(drop, 1)}, domain="CURVE").outputs[0]
    remap = part("Create Guide Index Map", Geometry=first, Guides=few).outputs[0]
    second = part("Clump Hair Curves", Geometry=remap, Factor=i["Second Clump"], Shape=0.6, Tip_Spread=0.001, Existing_Guide_Map=True).outputs[0]
    split = add("GeometryNodeSeparateGeometry", {"Geometry": second, "Selection": chance(i["Flyaways"], 2)}, domain="CURVE")
    loose = part("Hair Curves Noise", Geometry=split.outputs[0], Distance=i["Flyaway Noise"], Scale=9.0, Offset_per_Curve=1.0, Shape=0.4).outputs[0]
    loose = part("Trim Hair Curves", Geometry=loose, Scale_Uniform=False, Replace_Length=False, Length_Factor=0.95, Random_Offset=0.3).outputs[0]
    joined = add("GeometryNodeJoinGeometry", {})
    links.new(split.outputs[1], joined.inputs[0])
    links.new(loose, joined.inputs[0])
    along = add("GeometryNodeSplineParameter", {}).outputs[0]
    taper = add("ShaderNodeMapRange", {"Value": along, "From Min": 0.55, "From Max": 1.0, "To Min": 1.0, "To Max": 0.15}).outputs[0]
    width = add("ShaderNodeMath", {0: taper, 1: i["Radius"]}, operation="MULTIPLY").outputs[0]
    sized = add("GeometryNodeSetCurveRadius", {0: joined.outputs[0], "Radius": width}).outputs[0]
    look = add("GeometryNodeSetMaterial", {"Geometry": sized, "Material": i["Material"]}).outputs[0]
    links.new(look, nodes.new("NodeGroupOutput").inputs[0])
    return tree


def grow(name, scalp, guides, material, master=None, **settings):
    """Hair on `scalp` (a UV-mapped mesh) from (guides, points, 3) positions in the scalp's space.

    `master` is an Empty whose "hair_amount" property drives the viewport share of every groom.
    """
    guides = np.asarray(guides, np.float32)
    data = bpy.data.hair_curves.new(name)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = scalp
    data.surface, data.surface_uv_map = scalp, scalp.data.uv_layers.active.name
    data.add_curves([guides.shape[1]] * len(guides))
    data.position_data.foreach_set("vector", guides.ravel())
    hit = [scalp.closest_point_on_mesh(p.tolist()) for p in guides[:, 0]]
    data.attributes.new("surface_uv_coordinate", "FLOAT2", "CURVE").data.foreach_set("vector", _uv(scalp.data, hit).ravel())
    data.materials.append(material)
    mod = obj.modifiers.new("Groom", "NODES")
    mod.node_group = stack()
    values = {"Material": material, **{k.replace("_", " ").title(): v for k, v in settings.items()}}
    for item in mod.node_group.interface.items_tree:
        if item.in_out != "INPUT" or item.name == "Geometry":
            continue
        socket = getattr(mod.properties.inputs, item.identifier)
        if item.name in values:
            socket.value = values[item.name]
        if item.name == "Viewport Amount" and master:
            if "hair_amount" not in master:
                master["hair_amount"] = 1.0
                # Without the tag the first evaluation misses the new property and the driver stays invalid at zero
                master.update_tag()
            driver = socket.driver_add("value").driver
            var = driver.variables.new()
            var.name, var.targets[0].data_path, var.targets[0].id = "amount", '["hair_amount"]', master
            driver.expression = "amount"
    return obj


def _uv(mesh, hits):
    """UV under each closest point, by barycentric weights."""
    from mathutils.geometry import barycentric_transform

    layer, out = mesh.uv_layers.active.data, []
    for _, point, _, index in hits:
        loops = mesh.polygons[index].loop_indices
        best = min(
            ((loops[0], loops[k], loops[k + 1]) for k in range(1, len(loops) - 1)),
            key=lambda t: (sum((mesh.vertices[mesh.loops[j].vertex_index].co for j in t), start=point * 0) / 3 - point).length,
        )
        corners = [mesh.vertices[mesh.loops[j].vertex_index].co for j in best]
        flat = barycentric_transform(point, *corners, *[layer[j].uv.to_3d() for j in best])
        out.append(flat[:2])
    return np.array(out, np.float32)


def flow(roots, normals, direction, length, points=9, lift=0.25, curl=0.0, seed=1):
    """Guides that leave the scalp along its normal, then settle along a direction field."""
    rng = np.random.default_rng(seed)
    out = np.empty((len(roots), points, 3), np.float32)
    out[:, 0] = roots
    phase = rng.uniform(0, math.tau, len(roots))
    lengths = np.broadcast_to(length, len(roots)) * rng.uniform(0.85, 1.12, len(roots))
    for n in range(1, points):
        t = n / (points - 1)
        d = normals * lift * (1 - t) ** 1.5 + direction(out[:, n - 1], t)
        side = np.cross(normals, d)
        d = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
        d = d + curl * np.sin(phase + 7 * t)[:, None] * side
        out[:, n] = out[:, n - 1] + d * (lengths / (points - 1))[:, None]
    return out
