"""Texture-free brushwork for EEVEE: a Manhattan Voronoi whose edges smear along one diagonal."""

import math
import random
import bpy
import organic
from mathutils import Vector, noise
from curves import channels
from ink import Graph, camera, close, group, rgba, scene_setup, use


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


def paint(name, palette, scale=2.2, relief=0.55, second=0.3, breakup=0.8, smear=0.16, ground=False, fade=None, span=(0.06, 0.7)):
    """Light falls on Voronoi-tilted normals, a second pattern shifts it, a palette ramp turns it into colour.

    `ground=True` reads flat world coordinates: a plane and everything scattered on it share one painted picture.
    `fade=(axis, low, high, amount)` leans the tone along a world axis, the way a gouache wash runs from cool to warm.
    `span` is the light range the palette covers.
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
    if fade:
        axis, low, high, amount = fade
        along = g.op("SeparateXYZ", {0: g.op("NewGeometry", output="Position")}, "XYZ".index(axis))
        tone = g.mix(tone, g.op("MapRange", {"Value": along, "From Min": low, "From Max": high}), amount)
    last = len(palette) - 1
    color = g.ramp(tone, [(span[0] + (span[1] - span[0]) * n / last, c) for n, c in enumerate(palette)])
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


def shape(name, verts, faces, material, collection=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def hill(x, y):
    """Height of the ground, shared by the mesh and everything that stands on it. It rolls off at the sides."""
    return 0.35 * math.exp(-((x - 0.2) ** 2) / 14 - ((y - 1.8) ** 2) / 7) - 0.05 * max(0, abs(x) - 3.2) ** 2 - 0.035 * max(0, -y - 1.5) ** 2


def meadow(material, size=(5.6, 6.2), cells=70):
    verts, faces = [], []
    for j in range(cells + 1):
        for i in range(cells + 1):
            u, v = 2 * i / cells - 1, 2 * j / cells - 1
            # A rounded sheet, so the edge is a soft curve and never a ruled line
            x, y = size[0] * u * math.sqrt(1 - v * v / 3), 0.2 + size[1] * v * math.sqrt(1 - u * u / 2.4)
            verts.append((x, y, hill(x, y) + 0.05 * noise.noise((x * 0.8, y * 0.8, 3))))
            if i < cells and j < cells:
                n = j * (cells + 1) + i
                faces.append((n, n + 1, n + cells + 2, n + cells + 1))
    return shape("Meadow", verts, faces, material)


def palm(x, y, tall, lean, bark, leaf, glow, seed, frames, spread=1.0):
    """`glow` is the material of the fronds the sun shines through. A stout faceted trunk and broad paddle fronds. The crown sways on noise curves."""
    rng = random.Random(seed)
    base = Vector((x, y, hill(x, y) - 0.08))
    line = [base + Vector((lean * (t / 4) ** 1.6, 0.05 * math.sin(seed + t), tall * t / 4)) for t in range(5)]
    verts, faces = [], []
    for n, spot in enumerate(line):
        r = [0.27, 0.21, 0.17, 0.14, 0.115][n] * tall / 2.2
        twist = 0.25 * n + seed
        verts += [spot + Vector((r * math.cos(math.tau * j / 7 + twist), r * math.sin(math.tau * j / 7 + twist), 0)) for j in range(7)]
        if n:  # triangles: each one catches the light alone and shows as a painted wedge
            for j in range(7):
                a, b, c, d = (n - 1) * 7 + j, (n - 1) * 7 + (j + 1) % 7, n * 7 + (j + 1) % 7, n * 7 + j
                faces += [(a, b, c), (a, c, d)]
    trunk = shape("Trunk", verts, faces, bark)
    trunk.data.shade_flat()
    verts, faces, lit = [], [], []
    for ring, (count, rise, length) in enumerate([(7, 0.12, 1.3), (6, 0.5, 1.2), (3, 0.95, 0.8)]):
        for k in range(count):
            turn = math.tau * (k + 0.45 * ring) / count + rng.uniform(-0.22, 0.22) + seed
            reach = spread * length * rng.uniform(0.85, 1.12)
            way, side = Vector((math.cos(turn), math.sin(turn), 0)), Vector((-math.sin(turn), math.cos(turn), 0))
            first, steps = len(verts), 5
            tilt = rng.uniform(-0.25, 0.25)
            bright = ring == 2 or (ring == 1 and rng.random() < 0.55)
            for n in range(steps + 1):
                t = n / steps
                spine = way * reach * (t - 0.22 * t**3) + Vector((0, 0, reach * ((0.12 + rise * 1.6) * t - (0.74 + 0.8 * rise) * t**2.3)))
                wide = reach * [0.05, 0.17, 0.215, 0.2, 0.13, 0.0][n]
                over = side + Vector((0, 0, tilt))
                fold = Vector((0, 0, -wide * 0.5))
                verts += [spine - over * wide + fold, spine, spine + over * wide + fold]
                if n:
                    a = first + 3 * n
                    faces += [(a - 3, a - 2, a + 1, a), (a - 2, a - 1, a + 2, a + 1)]
                    lit += [bright, bright]
    crown = shape("Crown", verts, faces, leaf)
    crown.data.materials.append(glow)
    for p, on in zip(crown.data.polygons, lit):
        p.material_index = on
    crown.data.shade_flat()
    crown.location = line[-1] + Vector((0, 0, -0.03))
    organic.breathe(crown, 0.1, "XYZ", 13, frames, 1.0, lambda co: min(1.4, co.length), seed=seed * 3.1)
    return trunk, crown


def pebble_folk(name, body, head, collection, seed, frames, height=0.3):
    """An egg of a figure in two colours. It already leans and bobs, so it can be scattered."""
    around, rings = 14, 10
    verts, faces = [], []
    for n in range(rings + 1):
        a = math.pi * n / rings
        r = max(0.0005, 0.36 * height * math.sin(a) ** 0.9 * (1.1 - 0.28 * n / rings))
        verts += [(r * math.cos(math.tau * k / around), r * math.sin(math.tau * k / around), height * (1 - math.cos(a)) / 2) for k in range(around)]
        if n:
            faces += [((n - 1) * around + k, (n - 1) * around + (k + 1) % around, n * around + (k + 1) % around, n * around + k) for k in range(around)]
    obj = shape(name, verts, faces, body, collection)
    obj.data.materials.append(head)
    slant = 0.25 * math.sin(seed * 2.3)
    for p in obj.data.polygons:
        p.material_index = p.center.z + slant * p.center.x > height * (0.48 + 0.12 * math.sin(seed))
    obj.shape_key_add(name="Basis", from_mix=False)
    for n, (label, move) in enumerate([("Lean", lambda co: Vector((0.5 * co.z, 0, 0))), ("Hop", lambda co: Vector((0, 0, 0.22 * co.z)))]):
        key = obj.shape_key_add(name=label, from_mix=False)
        key.slider_min, key.slider_max, key.value = -1, 1, 0
        for v, target in zip(obj.data.vertices, key.data):
            target.co = v.co + move(v.co)
        organic.noisy(key, "value", 8 + 2 * n, 1.8, seed * 9.1 + 31 * n, frames=frames)
    return obj


def washed_sky(glows, lime="c9de70", pale="e2eea2", light="f9dfe4"):
    """The paper backdrop: a lime wash with soft discs of light, broken by the same brushwork."""
    g = Graph("Paper sky")
    place = g.op("NewGeometry", output="Position")
    marks = use(g, voronoi_group(), {"Vector": place, "Scale": 0.55, "Smear": 0.6, "Warp": 0.4, "Warp Scale": 0.7})
    bent = g.op("VectorMath", {0: place, 1: g.op("VectorMath", {0: marks.outputs["Color"], 1: (0.5, 0.5, 0.5)}, operation="SUBTRACT")}, operation="ADD")
    color = g.mix(rgba(lime), rgba(pale), g.op("RGBToBW", {0: marks.outputs["Color"]}))
    for x, z, radius in glows:
        parts = g.op("SeparateXYZ", {0: bent})
        flat = g.op("CombineXYZ", {0: parts, 1: parts.node.outputs[2]})
        away = g.op("VectorMath", {0: flat, 1: (x, z, 0)}, "Value", operation="DISTANCE")
        color = g.mix(color, rgba(light), g.op("MapRange", {"Value": away, "From Min": radius * 1.12, "From Max": radius * 0.66}))
    return g.output(g.emit(color, 0.98))


def build(variant="paint"):
    """The palm grove built in lassyla's tutorial, remade here from scratch as a study of that shader."""
    if variant not in ("paint", "plain"):
        raise ValueError("Expected paint or plain")
    scene = scene_setup("c4d96f")
    scene.render.resolution_x, scene.render.resolution_y, scene.frame_end = 640, 640, 48
    scene.eevee.taa_render_samples = 32
    frames = scene.frame_end
    cam = camera((-0.6, -8.6, 4.0), (0.08, 0.35, 1.0), None)
    cam.data.lens = 48
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    scene.collection.objects.link(sun)
    # From behind and above: the top fronds glow and their shadows fall towards the camera
    sun.data.energy, sun.data.angle, sun.rotation_euler = 3.1, 0.03, (-0.62, 0.3, 0.0)
    for x, y, power in [(-2.6, -2.9, 26), (0.4, -3.0, 16)]:
        lamp = bpy.data.objects.new("Pool of light", bpy.data.lights.new("Pool of light", "POINT"))
        scene.collection.objects.link(lamp)
        lamp.location, lamp.data.energy, lamp.data.shadow_soft_size = (x, y, 0.9), power, 0.4
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.16
    folk = bpy.data.collections.new("Folk")
    scene.collection.children.link(folk)

    def look(name, palette, **options):
        if variant == "plain":
            g = Graph(name)
            return g.output(g.op("BsdfPrincipled", {"Base Color": rgba(palette[len(palette) // 2]), "Roughness": 0.8}))
        return paint(name, palette, **options)

    grass = look("Grass", ["1a5a90", "2a7694", "4a9484", "8fbd58", "c6d850"], scale=0.7, relief=0.35, breakup=0, ground=True, second=0.3, smear=0.4, fade=("X", 5.5, -4.5, 0.4), span=(0.14, 0.84))
    bark = look("Trunk", ["23106b", "4d2484", "8c4a94", "d98a9c"], scale=1.5, relief=0.55, second=0.42, smear=0.2, breakup=0.25, span=(0.08, 0.56))
    leaf = [
        look(f"Frond {n}", c, scale=1.45, relief=0.4, second=0.42, smear=0.22, breakup=0.4, span=(0.08, 0.8))
        for n, c in enumerate([["123a6e", "1c6f7e", "3b7d2c", "8fc02c", "d6f01c"], ["1a4f8a", "2a87a0", "3f9a7c", "8cc27a", "e6d9a4"], ["17456f", "1f6b52", "4d8a24", "a4c832", "e4ef3a"]])
    ]
    # Paper-thin leaves: the ones with the sun behind them get a palette that starts where the others end
    sunlit = [
        look(f"Sunlit frond {n}", c, scale=1.2, relief=0.35, second=0.4, smear=0.24, breakup=0.3, span=(0.05, 0.6))
        for n, c in enumerate([["3f8f2a", "93cc14", "c8f000", "eaff4a"], ["3a9a84", "8fcf8a", "dfe59a", "f6dcb8"], ["4c9a1e", "a6d61a", "dcf52a", "f4ff7a"]])
    ]
    cloths = [
        look(f"Cloth {n}", c, scale=1.3, relief=0.2, second=0.34, smear=0.3, breakup=0, span=(0.04, 0.62))
        for n, c in enumerate([["b04fc4", "ea70c8", "ff9d9a"], ["d9342f", "ff5a3c", "ff8a4a"], ["1ea4cf", "3fcdea", "8eeaf2"], ["d98a1e", "f8b838", "ffe08a"]])
    ]
    skins = [
        look(f"Folk {n}", c, scale=3, relief=0.2, second=0.18, smear=0.08, breakup=0.2, span=(0.04, 0.55))
        for n, c in enumerate([["1630a8", "1f62d8", "3f9af0"], ["0f7fc0", "22b4e6", "7fe4f4"], ["d94a10", "ff7a1e", "ffb070"], ["3ea07a", "7fd69a", "d8f2a8"], ["e0962a", "ffcf66", "fff0c0"], ["4a1f9c", "7a3fd0", "c08af0"]])
    ]

    ground = meadow(grass)
    sky = washed_sky([(-1.5, 3.9, 1.7), (2.3, 3.4, 1.5), (0.6, 1.5, 2.9)])
    wall, faces = [], []
    for i in range(25):
        a = math.radians(205 - 230 * i / 24)
        wall += [(7.4 * math.cos(a), 0.8 + 5.2 * math.sin(a), z) for z in (-2.5, 1.5, 4.5, 8.0)]
        if i:
            faces += [(4 * i - 4 + k, 4 * i + k, 4 * i + 1 + k, 4 * i - 3 + k) for k in range(3)]
    shape("Paper sky", wall, faces, sky)
    trees = [(-0.35, 0.2, 2.25, -0.06, 0, 1.1), (1.2, 1.15, 2.5, 0.05, 2, 1.08), (-1.85, 1.45, 2.1, -0.05, 1, 0.98), (0.1, 2.9, 3.35, 0.1, 2, 1.12), (2.6, 2.3, 2.1, 0.0, 1, 1.0), (3.25, 1.6, 2.2, 0.1, 0, 1.02), (-2.95, 3.0, 2.0, -0.1, 1, 0.9)]
    for n, (x, y, tall, lean, tint, spread) in enumerate(trees):
        palm(x, y, tall, lean, bark, leaf[tint], sunlit[tint], n + 2, frames, spread)
    spots = [(-2.0, -0.75, 1.1, 0.72, 0.0, 0), (0.95, 0.0, 0.72, 0.52, -0.1, 1), (-2.05, -2.6, 1.05, 0.95, -0.35, 2), (1.25, -1.75, 1.0, 0.8, -0.32, 3)]
    for n, (x, y, w, d, turn, c) in enumerate(spots):
        verts, faces = [], []
        for j in range(9):
            for i in range(9):
                u, v = w * (i / 8 - 0.5), d * (j / 8 - 0.5)
                px, py = x + u * math.cos(turn) - v * math.sin(turn), y + u * math.sin(turn) + v * math.cos(turn)
                verts.append((px, py, hill(px, py) + 0.055 + 0.012 * noise.noise((px * 3, py * 3, n))))
                if i < 8 and j < 8:
                    faces.append((j * 9 + i, j * 9 + i + 1, j * 9 + i + 10, j * 9 + i + 9))
        shape(f"Cloth {n}", verts, faces, cloths[c])
    pairs = [(0, 1), (1, 0), (0, 0), (2, 5), (3, 1), (4, 3), (1, 1), (2, 2), (0, 5), (3, 3)]
    people = [pebble_folk(f"Folk {n}", skins[a], skins[b], folk, n, frames, 0.27 + 0.03 * (n % 3)) for n, (a, b) in enumerate(pairs)]
    bpy.context.view_layer.update()
    trunks = [(x, y) for x, y, *_ in trees]
    clear = lambda p: abs(p.x) > 3.7 or not -3.6 < p.y < 2.4 or min(math.hypot(p.x - a, p.y - b) for a, b in trunks) < 0.36  # noqa: E731
    crowd = organic.scatter(ground, people, 92, seed=19, clear=clear, scale=(0.6, 0.95))
    organic.soft_finish(scene, 0.5, 1.0, 0.0)
    noisy = sum(any(m.type == "NOISE" for m in c.modifiers) for k in bpy.data.shape_keys for c in channels(k))
    return {"variant": variant, "palms": len(trees), "folk": len(crowd), "noiseCurves": noisy}
