"""Painted normals: bake Object Space normals, restate them as brush strokes, light the result as usual.

Import `paint_object` in Blender, or run it on a saved file:
    clideo style paint-normals FILE.blend OBJECT OUT [--size 2048] [--stroke 0.055] [--density 1] [--for-animation]
"""

import math
from pathlib import Path
import sys
import time
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import brushes  # noqa: E402
from ink import Graph, camera, cinema, cyclorama, rgba, softbox  # noqa: E402

np = brushes.np


def _pixels(image):
    values = np.empty(len(image.pixels), np.float32)
    image.pixels.foreach_get(values)
    return values.reshape(image.size[1], image.size[0], 4)[..., :3]


def bake(obj, name, size, kind="NORMAL", space="OBJECT", fill=(0.5, 0.5, 1, 1), margin=12):
    """Bake the active material of one mesh into a float image."""
    scene = bpy.context.scene
    image = bpy.data.images.new(name, size, size, float_buffer=True, is_data=True)
    image.generated_color = fill
    targets = []
    for material in obj.data.materials:
        node = material.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        material.node_tree.nodes.active = node
        targets.append((material.node_tree.nodes, node))
    before = scene.render.engine, scene.cycles.samples, scene.cycles.use_denoising
    hidden = [(m, m.show_render) for m in obj.modifiers if m.type == "MIRROR"]
    try:
        for modifier, _ in hidden:  # a mirrored half would bake over the first one
            modifier.show_render = False
        scene.render.engine, scene.cycles.samples, scene.cycles.use_denoising = "CYCLES", 4, False
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        extra = {"normal_space": space} if kind == "NORMAL" else {}
        bpy.ops.object.bake(type=kind, margin=margin, margin_type="EXTEND", use_clear=True, **extra)
    finally:
        scene.render.engine, scene.cycles.samples, scene.cycles.use_denoising = before
        for modifier, state in hidden:
            modifier.show_render = state
        for nodes, node in targets:
            nodes.remove(node)
    return image


def bake_flat(obj, name, size, graph, value, fill):
    """Bake one shader value as pure emission, with the object's own materials put back afterwards."""
    own = list(obj.data.materials)
    slots = [p.material_index for p in obj.data.polygons]
    try:
        obj.data.materials.clear()
        obj.data.materials.append(graph.output(graph.emit(value)))
        return bake(obj, name, size, "EMIT", fill=fill)
    finally:
        obj.data.materials.clear()
        for material in own:
            obj.data.materials.append(material)
        obj.data.polygons.foreach_set("material_index", slots)


def island_map(obj, size):
    """UV island number per pixel, -1 outside."""
    from bpy_extras.mesh_utils import mesh_linked_uv_islands

    mesh = obj.data
    islands = mesh_linked_uv_islands(mesh)
    ids = np.zeros(len(mesh.polygons), np.float32)
    for index, faces in enumerate(islands):
        ids[list(faces)] = index + 1
    layer = mesh.attributes.new("clideo_island", "FLOAT", "FACE")
    layer.data.foreach_set("value", ids)
    try:
        g = Graph("Island numbers")
        value = g.op("Attribute", output="Fac", attribute_name="clideo_island")
        image = bake_flat(obj, "islands", size, g, value, (0, 0, 0, 1))
        # Shader emission is scene linear and the image is data: values arrive unchanged
        result = np.rint(_pixels(image)[..., 0]).astype(int) - 1
        bpy.data.images.remove(image)
    finally:
        mesh.attributes.remove(mesh.attributes["clideo_island"])
    return result, len(islands)


def paint_object(obj, size=1024, stroke=0.055, density=1.0, seed=11, for_animation=False, out=None, color=True):
    """Replace the normals (and base colour) of a UV-unwrapped mesh with brush strokes. Returns facts for a report."""
    mesh = obj.data
    if not mesh.uv_layers.active:
        raise ValueError(f"{obj.name} needs a UV map without overlaps")
    if len(mesh.materials) != 1 or not mesh.materials[0].node_tree:
        raise ValueError(f"{obj.name}: join or bake its looks into one node material first")
    material = mesh.materials[0]
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not shader:
        raise ValueError(f"{material.name} needs a Principled BSDF")
    then = time.perf_counter()
    islands, count = island_map(obj, size)
    smooth = _pixels(bake(obj, "smooth_normal", size))
    base = None
    if color:
        socket = shader.inputs["Base Color"]
        if socket.is_linked:
            source = socket.links[0].from_socket
            emission = nodes.new("ShaderNodeEmission")
            surface = next(n for n in nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output).inputs["Surface"]
            old = surface.links[0].from_socket
            links.new(source, emission.inputs[0])
            links.new(emission.outputs[0], surface)
            image = bake(obj, "smooth_color", size, "EMIT", fill=(0, 0, 0, 1))
            links.new(old, surface)
            nodes.remove(emission)
            linear = np.clip(_pixels(image), 0, 1)
        else:
            linear = np.broadcast_to(np.array(socket.default_value[:3], np.float32), smooth.shape).copy()
        base = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * np.power(np.maximum(linear, 1e-8), 1 / 2.4) - 0.055)
    baked = time.perf_counter()
    normal, paint, marks = brushes.paint_over(smooth, islands, base, seed, density, stroke)
    vectors = normal * 2 - 1
    vectors /= np.maximum(np.linalg.norm(vectors, axis=2, keepdims=True), 1e-6)
    painted = time.perf_counter()
    folder = Path(out) if out else None

    def save(name, pixels, data):
        return brushes.to_image(bpy, name, pixels, folder / f"{obj.name}_{name}.png" if folder else None, data)

    coordinates = nodes.new("ShaderNodeUVMap")
    coordinates.uv_map = mesh.uv_layers.active.name
    texture, normal_map = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeNormalMap")
    texture.image, normal_map.space = save("normal_object", vectors * 0.5 + 0.5, True), "OBJECT"
    normal_map.uv_map = coordinates.uv_map
    links.new(coordinates.outputs[0], texture.inputs[0])
    links.new(texture.outputs["Color"], normal_map.inputs["Color"])
    links.new(normal_map.outputs[0], shader.inputs["Normal"])
    if paint is not None:
        albedo = nodes.new("ShaderNodeTexImage")
        albedo.image = save("base_color", paint, False)
        links.new(coordinates.outputs[0], albedo.inputs[0])
        links.new(albedo.outputs["Color"], shader.inputs["Base Color"])
    if for_animation:
        # Object Space normals stay behind when a bone turns the surface. Tangent Space follows it.
        tangent = _pixels(bake(obj, "tangent", size, space="TANGENT"))
        texture.image, normal_map.space = save("normal_tangent", tangent, True), "TANGENT"
    return {
        "object": obj.name,
        "space": normal_map.space,
        "size": size,
        "islands": count,
        "strokes": marks,
        "bakeSeconds": baked - then,
        "strokeSeconds": painted - baked,
    }


def ewer():
    """An original jug, lathed in one piece with a swept handle."""
    profile = [
        (0.0, -0.9), (0.42, -0.9), (0.46, -0.86), (0.36, -0.78), (0.3, -0.72), (0.44, -0.6), (0.66, -0.36),
        (0.74, -0.08), (0.66, 0.2), (0.44, 0.42), (0.27, 0.58), (0.23, 0.74), (0.27, 0.9), (0.38, 1.02), (0.4, 1.05), (0.35, 1.04),
        (0.24, 0.9), (0.19, 0.74), (0.0, 0.7),
    ]
    around, verts, faces = 48, [], []
    for r, z in profile:
        for j in range(around):
            a = math.tau * j / around
            lip = max(0.0, (z - 0.8) / 0.25) * max(0.0, math.cos(a)) ** 6  # a pulled spout on +X
            verts.append(((r + 0.26 * lip * (r > 0)) * math.cos(a), r * math.sin(a), z + 0.05 * lip))
    for i in range(len(profile) - 1):
        for j in range(around):
            k = (j + 1) % around
            faces.append((i * around + j, i * around + k, (i + 1) * around + k, (i + 1) * around + j))
    mesh = bpy.data.meshes.new("Ewer")
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new("Ewer", mesh)
    bpy.context.scene.collection.objects.link(obj)
    curve = bpy.data.curves.new("Handle", "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = "3D", 0.062, 5, True
    line = curve.splines.new("BEZIER")
    points = [(-0.2, 0.8), (-0.66, 0.92), (-0.93, 0.5), (-0.62, 0.1)]
    line.bezier_points.add(len(points) - 1)
    for p, (x, z) in zip(line.bezier_points, points):
        p.co, p.handle_left_type, p.handle_right_type = (x, 0, z), "AUTO", "AUTO"
    handle = bpy.data.objects.new("Handle", curve)
    bpy.context.scene.collection.objects.link(handle)
    bpy.ops.object.select_all(action="DESELECT")
    handle.select_set(True)
    bpy.context.view_layer.objects.active = handle
    bpy.ops.object.convert(target="MESH")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.join()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0005)
    bpy.ops.mesh.subdivide(number_cuts=1, smoothness=1)
    bpy.ops.mesh.normals_make_consistent()
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.012)
    bpy.ops.object.mode_set(mode="OBJECT")
    mesh.shade_smooth()
    return obj


def glaze(obj, metal):
    g = Graph("Glaze")
    height = g.op("SeparateXYZ", {0: g.op("TexCoord", output="Object")}, 2)
    band = g.op("MapRange", {"Value": height, "From Min": -0.9, "From Max": 1.05})
    stops = (
        [(0, "7a3a1e"), (0.45, "c98638"), (0.75, "f0c368"), (1, "d98b3a")]
        if metal
        else [(0, "173f5c"), (0.3, "1f7a86"), (0.44, "e9d9b2"), (0.5, "d2643c"), (0.56, "e9d9b2"), (0.75, "2a8a8f"), (1, "f0c368")]
    )
    g_out = g.op("BsdfPrincipled", {"Base Color": g.ramp(band, stops), "Metallic": 1.0 if metal else 0.0, "Roughness": 0.3, "Coat Weight": 0.0 if metal else 0.4})
    obj.data.materials.clear()
    obj.data.materials.append(g.output(g_out))


def build(variant="paint", surface="metal", *folder):
    if variant not in ("paint", "smooth", "tangent") or surface not in ("metal", "ceramic"):
        raise ValueError("Expected paint, smooth or tangent, then metal or ceramic")
    scene, device = cinema()
    camera((0.5, -5.2, 0.85), (-0.05, 0, 0.05), None).data.lens = 62
    cyclorama("3b2f3d", floor=-0.9)
    softbox("Fill", (-3.2, -2.4, 1.0), (0, 0, 0), 2.6, 40, "88a4ff", 2.4)
    softbox("Wash", (0.5, 1.6, 2.2), (0.4, 7, 0.8), 2.0, 260, "ff9e78", 2.2)
    orbit = bpy.data.objects.new("Orbit", None)
    scene.collection.objects.link(orbit)
    key = softbox("Orbiting key", (1.5, -2.6, 2.1), (0, 0, 0.1), 0.8, 190, "ffe0b8", 1.6)
    key.parent = orbit
    orbit.driver_add("rotation_euler", 2).driver.expression = f"(frame-1)*{math.tau / 48}"
    obj = ewer()
    glaze(obj, surface == "metal")
    facts = {}
    if variant != "smooth":
        facts = paint_object(obj, for_animation=variant == "tangent")
    return {"device": device, "variant": variant, "surface": surface, **facts}


def main(argv):
    import argparse
    import json

    parser = argparse.ArgumentParser(prog="clideo style paint-normals FILE.blend")
    parser.add_argument("object")
    parser.add_argument("out")
    parser.add_argument("--size", type=int, default=2048)
    parser.add_argument("--stroke", type=float, default=0.055)
    parser.add_argument("--density", type=float, default=1.0)
    parser.add_argument("--seed", type=int, default=11)
    parser.add_argument("--normal-only", action="store_true")
    parser.add_argument("--for-animation", action="store_true")
    a = parser.parse_args(argv)
    if not 256 <= a.size <= 8192 or not 0.005 <= a.stroke <= 0.3 or not 0.1 <= a.density <= 5:
        parser.error("size 256..8192, stroke 0.005..0.3, density 0.1..5")
    obj = bpy.data.objects.get(a.object)
    if not obj or obj.type != "MESH":
        parser.error(f"No mesh named {a.object}")
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=False)
    started = time.perf_counter()
    facts = paint_object(obj, a.size, a.stroke, a.density, a.seed, a.for_animation, out, not a.normal_only)
    # A new file: the source .blend is never saved
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "painted.blend"), copy=True)
    report = {"mode": "paint-normals", "engine": "CYCLES", "frames": 0, "seconds": time.perf_counter() - started, "details": facts}
    (out / "report.json").write_text(json.dumps(report, indent=2))


if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--") + 1 :])
