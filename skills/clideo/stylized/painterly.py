"""Procedural oil paint in Cycles + AgX: brushed normal facets, warm/cool pigment, a broken outline.

Reusable on any mesh: `apply(obj, warm="...", cool="...")`. A mesh with an Armature gets rest-pose coordinates.
"""

import math
import bmesh
import bpy
from mathutils import Vector
import brushes
from ink import Graph, camera, cinema, close, cyclorama, drive, geometry, group, rgba, softbox


def brush_images(diffuse=None, normal=None, size=1024):
    """The generated pair, or the user's own tileable maps."""
    if bool(diffuse) != bool(normal):
        raise ValueError("Give both brush maps or neither")
    if diffuse:
        pair = [bpy.data.images.load(str(p), check_existing=True) for p in (diffuse, normal)]
        pair[1].colorspace_settings.name = "Non-Color"
        return pair
    names = ("brush_diffuse", "brush_normal")
    if all(n in bpy.data.images for n in names):
        return [bpy.data.images[n] for n in names]
    maps = brushes.tile(size)
    return [brushes.to_image(bpy, n, m, data=n.endswith("normal")) for n, m in zip(names, maps)]


def _attribute(g, name):
    return g.op("Attribute", output="Vector", attribute_name=name)


def _vector(g, kind, a, b=None, output=0):
    return g.op("VectorMath", {0: a} if b is None else {0: a, 1: b}, output, operation=kind)


def _add(g, a, b, factor):
    """Linear Light in vector form, unclamped: a + 2 * factor * (b - 0.5)."""
    n = g.node("ShaderNodeMix", data_type="RGBA", blend_type="LINEAR_LIGHT", clamp_factor=False)
    for key, value in ((0, factor), (6, a), (7, b)):
        g.put(n, key, value)
    return n.outputs[2]


def shader_group(images, rigged=False):
    name = "Painterly_Cycles" + ("_Rigged" if rigged else "")
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    g, i = group(
        name,
        [
            ("Warm Color", "d9814a"),
            ("Cool Color", "4b2a63"),
            ("Facet Scale", 4.0),
            ("Brush Scale", 0.9),
            ("Edge Roughness", 0.15),
            ("Impasto Strength", 5.0),
            ("Impasto Mix", 0.35),
            ("Pigment Contrast", 0.7),
            ("Stroke Variation", 0.5),
        ],
    )
    coord = g.node("ShaderNodeTexCoord")
    if rigged:
        place, normal = _attribute(g, "rest_position"), _attribute(g, "rest_normal")
        flat = coord.outputs["UV"]
    else:
        place, normal, flat = coord.outputs["Object"], coord.outputs["Normal"], coord.outputs["Object"]
    mapping = _vector(g, "SCALE", flat)
    g.put(mapping.node, "Scale", i["Brush Scale"])

    def brush(image):
        n = g.node("ShaderNodeTexImage", image=image, projection="FLAT" if rigged else "BOX")
        n.projection_blend = 0 if rigged else 1
        g.put(n, 0, mapping)
        return n.outputs["Color"]

    pigment, bristles = brush(images[0]), brush(images[1])
    soft = _add(g, normal, g.op("TexNoise", {"Vector": place, "Scale": 5, "Detail": 2}), i["Edge Roughness"])
    ragged = _add(g, soft, bristles, i["Edge Roughness"])
    cells = g.node("ShaderNodeTexVoronoi")
    for key, value in {"Vector": ragged, "Scale": i["Facet Scale"], "Detail": 1, "Roughness": 0.5}.items():
        g.put(cells, key, value)
    facet = cells.outputs["Position"]
    if rigged:
        # Express the facet in the rest tangent frame, then let Normal Map rebuild it on the deformed surface.
        tangent = _attribute(g, "rest_tangent")
        side = _vector(g, "CROSS_PRODUCT", normal, tangent)
        side = _vector(g, "SCALE", side)
        g.put(side.node, "Scale", g.op("Attribute", output="Fac", attribute_name="rest_sign"))
        unit = _vector(g, "NORMALIZE", facet)
        axes = [g.op("VectorMath", {0: unit, 1: a}, "Value", operation="DOT_PRODUCT") for a in (tangent, side, normal)]
        packed = g.op("CombineXYZ", dict(enumerate(axes)))
        color = _vector(g, "MULTIPLY_ADD", packed, (0.5, 0.5, 0.5))
        color.node.inputs[2].default_value = (0.5, 0.5, 0.5)
        plane = g.op("NormalMap", {"Color": color, "Strength": 1})
    else:
        # The cell centre is an object-space normal. Principled reads world space: without this step the light
        # would turn with the object.
        plane = g.op("VectorTransform", {0: facet}, vector_type="NORMAL", convert_from="OBJECT", convert_to="WORLD")
    impasto = g.op("NormalMap", {"Color": bristles, "Strength": i["Impasto Strength"]})
    final = g.op("Mix", {0: i["Impasto Mix"], 4: plane, 5: impasto}, 1, data_type="VECTOR")
    patches = g.ramp(cells.outputs["Color"], [(0.12, "000000"), (0.88, "ffffff")])
    mask = g.mix(patches, pigment, i["Pigment Contrast"], "MULTIPLY")
    # Every stroke is its own mix on the palette: small hue, chroma and value steps per facet
    parts = g.node("ShaderNodeSeparateColor")
    g.put(parts, 0, cells.outputs["Color"])

    def step(channel, base, reach):
        return g.math("ADD", base, g.math("MULTIPLY", g.math("MULTIPLY", g.math("SUBTRACT", parts.outputs[channel], 0.5), reach), i["Stroke Variation"]))

    color = g.op(
        "HueSaturation",
        {"Hue": step(0, 0.5, 0.16), "Saturation": step(1, 1.05, 0.9), "Value": step(2, 1.0, 0.95), "Color": g.mix(i["Warm Color"], i["Cool Color"], mask)},
    )
    rough = g.ramp(mask, [(0.0, (0.32,) * 3 + (1,)), (0.75, (0.78,) * 3 + (1,))])
    paint = g.op(
        "BsdfPrincipled",
        {"Base Color": color, "Roughness": rough, "Normal": _vector(g, "NORMALIZE", final)},
    )
    return close(g, paint)


def outline_group():
    name = "Painterly_Outline_Cycles"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    g, i = group(name, [("Outline Color", "2a1530"), ("Outline Breakup", 0.45), ("Breakup Scale", 10.0)])
    noise = g.op("TexNoise", {"Vector": g.op("TexCoord", output="Object"), "Scale": i["Breakup Scale"]})
    # 0 is a closed line; 1 leaves only scattered marks
    edge = g.op("MapRange", {"Value": i["Outline Breakup"], "To Min": 0.2, "To Max": 0.72})
    alpha = g.op("MapRange", {"Value": noise, "From Min": edge, "From Max": g.math("ADD", edge, 0.06)})
    ink = g.op("BsdfPrincipled", {"Base Color": i["Outline Color"], "Roughness": 0.1, "Alpha": alpha})
    clear = g.op("BsdfTransparent")
    shadowless = g.op("MixShader", {0: g.op("LightPath", output="Is Shadow Ray"), 1: ink, 2: clear})
    culled = g.op("MixShader", {0: g.op("NewGeometry", output="Backfacing"), 1: shadowless, 2: clear})
    return close(g, culled)


def store_rest(obj):
    """Freeze the undeformed frame of a rigged mesh as attributes the shader can read."""
    mesh = obj.data
    if not mesh.uv_layers.active:
        raise ValueError(f"{obj.name} deforms: it needs a UV map for painterly strokes")
    obj.add_rest_position_attribute = True
    # Tangents need triangles and quads: split larger faces in a copy and read the corners back by face and vertex
    work = bmesh.new()
    work.from_mesh(mesh)
    source = work.faces.layers.int.new("source")
    for face in work.faces:
        face[source] = face.index
    bmesh.ops.triangulate(work, faces=[f for f in work.faces if len(f.verts) > 4])
    copy = bpy.data.meshes.new("rest")
    work.to_mesh(copy)
    work.free()
    copy.calc_tangents()
    corners = {}
    for polygon, owner in zip(copy.polygons, copy.attributes["source"].data):
        for index in polygon.loop_indices:
            corner = copy.loops[index]
            corners[owner.value, corner.vertex_index] = (tuple(corner.normal), tuple(corner.tangent), (corner.bitangent_sign,))
    copy.free_tangents()
    order = [corners[p.index, mesh.loops[i].vertex_index] for p in mesh.polygons for i in p.loop_indices]
    for slot, (name, kind) in enumerate(
        [("rest_normal", "FLOAT_VECTOR"), ("rest_tangent", "FLOAT_VECTOR"), ("rest_sign", "FLOAT")]
    ):
        if name in mesh.attributes:
            mesh.attributes.remove(mesh.attributes[name])
        layer = mesh.attributes.new(name, kind, "CORNER")
        layer.data.foreach_set("vector" if kind == "FLOAT_VECTOR" else "value", [x for c in order for x in c[slot]])
    bpy.data.meshes.remove(copy)


def apply(obj, warm="d9814a", cool="4b2a63", outline="2a1530", images=None, silhouette=1.0, rigged=None, **controls):
    """Paint one mesh. Extra keywords set group inputs, e.g. facet_scale=5, impasto_strength=3, outline_breakup=0.6.

    `silhouette` scales the ragged edge. Keep it low on smooth bodies: real bumps catch light and read as clay.
    """
    if rigged is None:
        rigged = any(m.type == "ARMATURE" for m in obj.modifiers)
    if rigged:
        store_rest(obj)
    paint, line = Graph(obj.name + " paint"), Graph(obj.name + " outline")
    body = paint.node("ShaderNodeGroup", node_tree=shader_group(images or brush_images(), rigged))
    edge = line.node("ShaderNodeGroup", node_tree=outline_group())
    settings = {"Warm Color": rgba(warm), "Cool Color": rgba(cool), "Outline Color": rgba(outline)}
    settings.update({k.replace("_", " ").title(): v for k, v in controls.items()})
    for key, value in settings.items():
        owner = body if key in body.inputs else edge
        owner.inputs[key].default_value = value
    obj.data.materials.clear()
    obj.data.materials.append(paint.output(body.outputs[0]))
    extent = max(obj.dimensions) or 1
    if silhouette:
        texture = bpy.data.textures.new(obj.name + " silhouette", "VORONOI")
        texture.distance_metric, texture.noise_scale = "DISTANCE", extent * 0.14
        rough = obj.modifiers.new("Brushed silhouette", "DISPLACE")
        rough.texture, rough.texture_coords = texture, "LOCAL"
        rough.strength, rough.mid_level = 0.045 * extent / 2 * float(silhouette), 0.5
        bend = next((i for i, m in enumerate(obj.modifiers) if m.type == "ARMATURE"), None)
        if rigged and bend is not None:  # shape the rest pose, so the ragged edge bends with the limb too
            obj.modifiers.move(len(obj.modifiers) - 1, bend)
        obj.data.materials.append(line.output(edge.outputs[0]))
        hull = obj.modifiers.new("Painted outline", "SOLIDIFY")
        hull.thickness, hull.offset = 0.015 * extent / 2, 1
        hull.use_flip_normals, hull.material_offset, hull.use_rim = True, 1, False
    return body, edge


def owl():
    """An original little owl. Returns [(object, warm, cool)]."""
    parts = []

    def ball(name, at, scale, warm, cool, radius=1.0):
        o = geometry("uv_sphere", name, at, radius=radius, segments=128, ring_count=64)
        o.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        o.data.shade_smooth()
        parts.append((o, warm, cool))
        return o

    body = ball("Body", (0, 0, -0.18), (0.72, 0.64, 0.82), "ee7426", "7d1f4f")
    for v in body.data.vertices:  # two ear tufts and a flat base, sculpted from the same surface
        x, y, z = v.co
        top = max(0.0, (z - 0.42) / 0.4)
        v.co.z += 0.62 * top * max(0.0, 1 - abs(abs(x) - 0.33) / 0.2) * max(0.0, 1 - abs(y) / 0.42)
        v.co.z = max(v.co.z, -0.64)
    ball("Belly", (0, -0.3, -0.36), (0.47, 0.4, 0.5), "ffd591", "d8743f")
    for side in (-1, 1):
        ball("Disc", (side * 0.24, -0.5, 0.2), (0.25, 0.1, 0.25), "fff0cc", "f0a878")
        ball("Eye", (side * 0.235, -0.57, 0.2), (0.12, 0.08, 0.12), "20243f", "0e0b1c")
        wing = ball("Wing", (side * 0.62, 0.02, -0.26), (0.17, 0.4, 0.52), "27a596", "1f3f8f")
        wing.rotation_euler = (0.18, side * -0.2, 0)
    beak = geometry("cone", "Beak", (0, -0.66, 0.07), vertices=64, radius1=0.09, radius2=0.012, depth=0.24, rotation=(2.45, 0, 0))
    beak.data.shade_smooth()
    parts.append((beak, "f4b23c", "a84a2a"))
    return parts


def stage(target=(0, 0, -0.08)):
    """Short lighting: the key falls on the far cheek, a black card takes the fill from the near side."""
    camera((1.35, -4.3, 0.55), target, None).data.lens = 62
    softbox("Key", (-2.3, -2.7, 2.6), target, 0.9, 118, "ffdcb0", 1.2)
    softbox("Bounce", (2.6, -2.6, 0.2), target, 2.2, 26, "ff9f8a", 1.8)
    softbox("Rim", (1.9, 2.3, 1.9), target, 0.7, 120, "8fb8ff", 1.0)
    softbox("Wash", (0.5, 1.6, 2.2), (-0.4, 7, 0.8), 2.0, 420, "9a86ff", 2.2)
    g = Graph("Negative fill")
    flag = geometry("plane", "Negative fill", (2.4, -1.4, 0.4), g.output(g.op("BsdfDiffuse", {0: rgba("050505")})), size=2.4)
    flag.rotation_euler = (Vector((0, 0, 0)) - flag.location).to_track_quat("Z", "Y").to_euler()
    flag.visible_camera = False


def build(variant="paint", diffuse=None, normal=None):
    if variant not in ("paint", "smooth"):
        raise ValueError("Expected paint or smooth")
    _, device = cinema()
    images = brush_images(diffuse, normal)
    stage()
    backdrop = cyclorama("2d2a4a", floor=-0.84)
    turn = bpy.data.objects.new("Turntable", None)
    bpy.context.scene.collection.objects.link(turn)
    drive(turn, "rotation_euler", f"(frame-1)*{math.tau / 48}", 2)
    parts = owl()
    plinth = geometry("cylinder", "Plinth", (0, 0, -0.835), vertices=128, radius=0.8, depth=0.05)
    parts.append((plinth, "6d5a86", "2a2140"))
    for obj, warm, cool in parts:
        bpy.context.view_layer.update()
        keep = obj.matrix_world.copy()
        obj.parent, obj.matrix_world = turn, keep
        if variant == "paint":
            eye = obj.name.startswith("Eye")
            apply(obj, warm, cool, images=images, silhouette=0 if obj is plinth else 0.3, brush_scale=0.95, facet_scale=4.6, edge_roughness=0.24, impasto_strength=1.5 if eye else 3.4, impasto_mix=0.24, pigment_contrast=0.8, stroke_variation=0.25 if eye else 0.75)
        else:
            g = Graph(obj.name)
            obj.data.materials.append(g.output(g.op("BsdfPrincipled", {"Base Color": rgba(warm), "Roughness": 0.45})))
    if variant == "paint":
        apply(backdrop, "4a4590", "231f52", images=images, silhouette=False, brush_scale=0.35, facet_scale=3.0, impasto_strength=1.5)
    pair = [brushes.np.empty(len(i.pixels), "f4") for i in images]
    for image, buffer in zip(images, pair):
        image.pixels.foreach_get(buffer)
    return {
        "device": device,
        "seams": [brushes.seam(b.reshape(i.size[1], i.size[0], 4)[..., :3]) for i, b in zip(images, pair)],
    }
