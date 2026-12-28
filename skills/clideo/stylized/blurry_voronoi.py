"""Texture-free brushwork for EEVEE: a Manhattan Voronoi whose edges smear along one diagonal."""

import math
import random
import bpy
import organic
from curves import channels
from ink import Graph, camera, close, geometry, group, rgba, scene_setup, use


def voronoi_group():
    """Blurry_Manhattan_Voronoi: Position and Color of a chiselled cell pattern with flat-brush edges."""
    name = "Blurry_Manhattan_Voronoi"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    g, i = group(
        name,
        [("Vector", (0.0, 0.0, 0.0)), ("Scale", 3.0), ("Warp", 0.12), ("Warp Scale", 1.6), ("Smear", 0.16), ("Smear Scale", 160.0)],
        ("Position", "Color"),
    )

    def push(vector, offset, amount):
        scaled = g.op("VectorMath", {0: offset}, operation="SCALE")
        g.put(scaled.node, "Scale", amount)
        return g.op("VectorMath", {0: vector, 1: scaled}, operation="ADD")

    # 1. Low frequency, low amplitude, three independent axes: bends the ruled lines
    bend = g.op("TexNoise", {"Vector": i["Vector"], "Scale": i["Warp Scale"], "Detail": 1}, "Color")
    bent = push(i["Vector"], g.op("VectorMath", {0: bend, 1: (0.5, 0.5, 0.5)}, operation="SUBTRACT"), i["Warp"])
    # 2. Very high frequency through the scalar output. One number moves X, Y and Z together, so the scatter runs
    #    along (1,1,1): edges across that axis go soft, edges parallel to it stay sharp
    grain = g.op("TexNoise", {"Vector": i["Vector"], "Scale": i["Smear Scale"], "Detail": 0}, 0)
    smeared = push(bent, g.math("SUBTRACT", grain, 0.5), i["Smear"])
    cells = g.node("ShaderNodeTexVoronoi", distance="MANHATTAN")
    g.put(cells, "Vector", smeared)
    g.put(cells, "Scale", i["Scale"])
    return close(g, cells.outputs["Position"], cells.outputs["Color"])


def breakup_group():
    """Fresnel_Edge_Breakup: tears the silhouette open where the surface turns away."""
    name = "Fresnel_Edge_Breakup"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    g, i = group(name, [("Shader", None), ("Amount", 0.6), ("Noise Scale", 5.0), ("IOR", 1.45)])
    rim = g.ramp(g.op("Fresnel", {"IOR": i["IOR"]}), [(0.16, "000000"), (0.5, "ffffff")])
    marks = g.op("TexNoise", {"Vector": g.op("TexCoord", output="Object"), "Scale": i["Noise Scale"], "Detail": 3, "Roughness": 0.7})
    torn = g.math("MULTIPLY", rim, g.ramp(marks, [(0.44, "000000"), (0.56, "ffffff")]))
    return close(g, g.op("MixShader", {0: g.math("MULTIPLY", torn, i["Amount"]), 1: i["Shader"], 2: g.op("BsdfTransparent")}))


def paint(name, palette, scale=2.2, relief=0.55, second=0.3, breakup=0.8, smear=0.16, ground=False):
    """Light falls on Voronoi-tilted normals, a second pattern shifts it, a palette ramp turns it into colour.

    `ground=True` reads flat world coordinates: a plane and everything scattered on it share one painted picture.
    """
    g = Graph(name)
    if ground:
        flat = g.op("VectorMath", {0: g.op("NewGeometry", output="Position"), 1: (1, 1, 0)}, operation="MULTIPLY")
        place, normal = flat, g.op("CombineXYZ", {2: 1.0})
    else:
        coord = g.node("ShaderNodeTexCoord")
        place, normal = coord.outputs["Object"], g.op("NewGeometry", output="Normal")
    tree = voronoi_group()
    first = use(g, tree, {"Vector": place, "Scale": scale, "Smear": smear})
    # The cell centre minus the shaded point: a direction that is constant enough to read as one stroke
    lean = g.op("VectorMath", {0: first.outputs["Position"], 1: place}, operation="SUBTRACT")
    lean = g.op("VectorMath", {0: lean}, operation="SCALE")
    g.put(lean.node, "Scale", relief * scale)
    tilted = g.op("VectorMath", {0: g.op("VectorMath", {0: normal, 1: lean}, operation="ADD")}, operation="NORMALIZE")
    lit = g.op("ShaderToRGB", {0: g.op("BsdfDiffuse", {0: (0.8, 0.8, 0.8, 1), "Normal": tilted})})
    other = use(g, tree, {"Vector": place, "Scale": scale * 2.3, "Smear": smear * 0.6})
    tone = g.mix(lit, g.op("RGBToBW", {0: other.outputs["Color"]}), second)
    last = len(palette) - 1
    color = g.ramp(tone, [(0.06 + 0.64 * n / last, c) for n, c in enumerate(palette)])
    shader = g.emit(color)
    if breakup:
        shader = use(g, breakup_group(), {"Shader": shader, "Amount": breakup}).outputs[0]
    return g.output(shader)


def into(collection, *objects):
    for o in objects:
        for owner in list(o.users_collection):
            owner.objects.unlink(o)
        collection.objects.link(o)


def chamfer(obj, width=0.05, segments=3):
    """A light bevel: flat faces give Fresnel nothing to turn on."""
    obj.data.shade_smooth()
    m = obj.modifiers.new("Painted chamfer", "BEVEL")
    m.width, m.segments, m.limit_method, m.harden_normals = width, segments, "ANGLE", True


def island(material):
    """A chunk of floating ground, low-poly on purpose."""
    rng = random.Random(8)
    around, rings = 14, [(0, 0.0), (0.55, 0.0), (1.0, -0.02), (1.04, -0.22), (0.78, -0.75), (0.42, -1.25), (0, -1.6)]
    verts, faces = [], []
    wander = [rng.uniform(0.86, 1.12) for _ in range(around)]
    for n, (r, z) in enumerate(rings):
        for j in range(around):
            a = math.tau * j / around
            k = 1.95 * r * (wander[j] if n > 1 else 1) * (rng.uniform(0.9, 1.1) if n > 3 else 1)
            verts.append((k * math.cos(a), k * 0.86 * math.sin(a), z * rng.uniform(0.94, 1.06)))
    for n in range(len(rings) - 1):
        for j in range(around):
            k = (j + 1) % around
            faces.append((n * around + j, (n + 1) * around + j, (n + 1) * around + k, n * around + k))
    mesh = bpy.data.meshes.new("Island")
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new("Island", mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.001)
    bpy.ops.object.mode_set(mode="OBJECT")
    for m in material:
        mesh.materials.append(m)
    for p in mesh.polygons:
        p.material_index = 0 if p.normal.z > 0.7 and p.center.z > -0.1 else 1
    return obj


def blade(name, material, collection, seed, frames):
    """One grass tuft, already moving."""
    verts, faces = [], []
    for n, (x, lean, h) in enumerate([(-0.05, -0.07, 0.17), (0, 0.02, 0.24), (0.05, 0.08, 0.19)]):
        base = len(verts)
        verts += [(x - 0.018, 0.01 * n, 0), (x + 0.018, 0.01 * n, 0), (x + lean * 0.4 + 0.012, 0.01 * n, h * 0.6), (x + lean * 0.4 - 0.012, 0.01 * n, h * 0.6), (x + lean, 0.01 * n, h)]
        faces += [(base, base + 1, base + 2, base + 3), (base + 3, base + 2, base + 4)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.shape_key_add(name="Basis", from_mix=False)
    wind = obj.shape_key_add(name="Wind", from_mix=False)
    wind.slider_min, wind.slider_max, wind.value = -1, 1, 0
    for v, target in zip(mesh.vertices, wind.data):
        target.co.x = v.co.x + 1.6 * v.co.z**1.5
    organic.noisy(wind, "value", 12, 1.6, seed * 9.1, frames=frames)
    return obj


def build(variant="paint"):
    if variant not in ("paint", "plain"):
        raise ValueError("Expected paint or plain")
    scene = scene_setup("f3c9a5")
    scene.render.resolution_x, scene.render.resolution_y, scene.frame_end = 640, 640, 48
    scene.eevee.taa_render_samples = 24
    frames = scene.frame_end
    cam = camera((4.6, -7.4, 3.6), (0.02, 0, 0.36), None)
    cam.data.lens = 68
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    scene.collection.objects.link(sun)
    sun.data.energy, sun.data.angle, sun.rotation_euler = 3.4, 0.02, (0.75, -0.35, -0.95)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    inked, soft = bpy.data.collections.new("Inked"), bpy.data.collections.new("Soft")
    for c in (inked, soft):
        scene.collection.children.link(c)

    def look(name, palette, **options):
        if variant == "plain":
            g = Graph(name)
            return g.output(g.op("BsdfPrincipled", {"Base Color": rgba(palette[len(palette) // 2 + 1]), "Roughness": 0.8}))
        return paint(name, palette, **options)

    meadow = look("Meadow", ["2f5d62", "4f8a5b", "8fb84e", "d9d765"], scale=1.7, breakup=0, ground=True, second=0.4)
    rock = look("Rock", ["2d2a4d", "5a4672", "a0687f", "e8a583"], scale=1.5, relief=0.8)
    wall = look("Wall", ["6a5488", "c98f9b", "f3dcc0", "fff6e0"], scale=1.8, relief=0.4)
    roof = look("Roof", ["4d2148", "a63a4e", "e8694a", "ffb06a"], scale=2.6)
    leaf = look("Leaf", ["1f3f58", "2f7368", "6da75b", "d0cf62"], scale=2.4, relief=0.8, breakup=1.0)
    bark = look("Bark", ["2f2140", "6d4350", "b57a5c"], scale=4)
    light = look("Lamp", ["ffcf6a", "ffe9a8", "fffbe0"], breakup=0)
    vapour = look("Cloud", ["d98ca0", "f6bfa8", "ffe6cf", "fffaf0"], scale=1.1, relief=0.45, breakup=0.9)

    ground = island((meadow, rock))
    into(inked, ground)
    chamfer(ground, 0.04)
    tower = geometry("cone", "Tower", (-0.35, 0.25, 0.68), wall, vertices=12, radius1=0.42, radius2=0.29, depth=1.4)
    stripe = geometry("cone", "Stripe", (-0.35, 0.25, 0.72), roof, vertices=12, radius1=0.372, radius2=0.345, depth=0.3)
    deck = geometry("cylinder", "Deck", (-0.35, 0.25, 1.42), bark, vertices=12, radius=0.42, depth=0.09)
    lamp = geometry("cylinder", "Lamp", (-0.35, 0.25, 1.6), light, vertices=12, radius=0.2, depth=0.3)
    cap = geometry("cone", "Cap", (-0.35, 0.25, 1.9), roof, vertices=12, radius1=0.4, radius2=0.03, depth=0.4)
    door = geometry("cube", "Door", (-0.2, -0.13, 0.2), bark, size=1)
    door.scale, door.rotation_euler = (0.2, 0.09, 0.4), (-0.09, 0, 0.35)
    parts = [tower, stripe, deck, lamp, cap, door]
    for n, (x, y, s) in enumerate([(0.95, 0.45, 1.0), (1.25, -0.25, 0.7), (-1.25, -0.2, 0.82)]):
        trunk = geometry("cylinder", "Trunk", (x, y, 0.17 * s), bark, vertices=7, radius=0.07 * s, depth=0.4 * s)
        parts.append(trunk)
        for level, (r, z) in enumerate([(0.44, 0.56), (0.35, 0.88), (0.24, 1.17)]):
            crown = geometry("cone", f"Crown {n}{level}", (x, y, z * s), leaf, vertices=8, radius1=r * s, radius2=0.02, depth=0.46 * s)
            crown.rotation_euler.z = n + level * 0.5
            organic.breathe(crown, 0.07 * s, "XY", 11, frames, 1.1, lambda co: min(1, max(0, co.z + 0.3)), seed=n * 5 + level)
            parts.append(crown)
    rng = random.Random(5)
    for x, y, s in [(0.35, -1.0, 0.2), (0.62, -0.92, 0.13), (-0.95, -0.85, 0.16)]:
        stone = geometry("ico_sphere", "Stone", (x, y, s * 0.4), rock, subdivisions=1, radius=s)
        for v in stone.data.vertices:
            v.co *= rng.uniform(0.85, 1.15)
        parts.append(stone)
    for part in parts:
        chamfer(part, 0.018 if part.dimensions.x < 0.3 else 0.035)
    into(inked, *parts)

    clouds = []
    for x, y, z, s, seed in [(1.1, 0.9, 1.9, 0.52, 3), (-1.75, 0.5, 1.3, 0.42, 21)]:
        puffs = [geometry("ico_sphere", "Cloud", (x + dx * s, y, z + dz * s), vapour, subdivisions=4, radius=r * s) for dx, dz, r in [(0, 0, 0.62), (0.7, -0.12, 0.46), (-0.72, -0.14, 0.42), (0.28, 0.32, 0.42)]]
        bpy.ops.object.select_all(action="DESELECT")
        for p in puffs:
            p.select_set(True)
        bpy.context.view_layer.objects.active = puffs[0]
        bpy.ops.object.join()
        puffs[0].data.shade_smooth()
        into(soft, puffs[0])
        organic.soft_lattice(puffs[0], 0.16, 14, frames, 0.1, seed)
        clouds.append(puffs[0])
    tufts = [blade(f"Tuft {n}", meadow, soft, n, frames) for n in range(4)]
    bpy.context.view_layer.update()
    clear = lambda p: (p.x + 0.35) ** 2 + (p.y - 0.25) ** 2 < 0.26 or p.xy.length > 1.7  # noqa: E731
    grass = organic.scatter(ground, tufts, 170, seed=4, clear=clear)
    strokes = 0
    if variant == "paint":
        ink = organic.boil(inked, "33264f", 0.0075, 0.35, 3, tint="7a3b58")
        scene.frame_set(1)
        done = ink.evaluated_get(bpy.context.evaluated_depsgraph_get())
        strokes = sum(len(f.drawing.strokes) for layer in done.data.layers for f in layer.frames)
        if not strokes:
            raise RuntimeError("No Line Art output")
    noisy = sum(any(m.type == "NOISE" for m in c.modifiers) for k in bpy.data.shape_keys for c in channels(k))
    return {"variant": variant, "lineStrokes": strokes, "grass": len(grass), "clouds": len(clouds), "noiseCurves": noisy}
