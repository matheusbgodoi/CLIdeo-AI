"""Texture-free brushwork for EEVEE: a Manhattan Voronoi whose edges smear along one diagonal."""

import math
import bpy
import organic
from mathutils import Vector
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


def chamfer(obj, width=0.05, segments=3):
    """A light bevel: flat faces give Fresnel nothing to turn on."""
    obj.data.shade_smooth()
    m = obj.modifiers.new("Painted chamfer", "BEVEL")
    m.width, m.segments, m.limit_method, m.harden_normals = width, segments, "ANGLE", True


def cove(material, wide=9.0, front=-5.0, back=3.2, bend=2.4, tall=6.0):
    """Floor and backdrop in one sheet with a rounded corner, so the wash runs on without a horizon line."""
    side = [(front + (back - front) * n / 14, 0.0) for n in range(15)]
    side += [(back + bend * math.sin(a), bend * (1 - math.cos(a))) for a in (math.pi / 2 * n / 12 for n in range(1, 13))]
    side += [(back + bend, bend + tall * n / 6) for n in range(1, 7)]
    across = 24
    verts = [(wide * (2 * i / across - 1), y, z) for y, z in side for i in range(across + 1)]
    faces = [(r + i, r + i + 1, r + i + across + 2, r + i + across + 1) for r in range(0, (len(side) - 1) * (across + 1), across + 1) for i in range(across)]
    mesh = bpy.data.meshes.new("Cove")
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    mesh.materials.append(material)
    obj = bpy.data.objects.new("Cove", mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build(variant="paint"):
    """A cube and a ball under one circling light: the plainest scene that shows what the shader does."""
    if variant not in ("paint", "plain"):
        raise ValueError("Expected paint or plain")
    scene = scene_setup("8fa0c0")
    scene.render.resolution_x, scene.render.resolution_y, scene.frame_end = 640, 640, 72
    scene.eevee.taa_render_samples = 32
    cam = camera((0.0, -8.4, 3.1), (0.0, 0.0, 0.92), None)
    cam.data.lens = 58
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.22

    def look(name, palette, **options):
        if variant == "plain":
            g = Graph(name)
            return g.output(g.op("BsdfPrincipled", {"Base Color": rgba(palette[len(palette) // 2]), "Roughness": 0.8}))
        return paint(name, palette, **options)

    # The cube leans on world height as well as light: flat faces would otherwise be one flat tone
    cube_paint = look("Cube", ["1b0f52", "1d2489", "2a62c8", "4a9fd8", "8cc6dc", "ecdfae", "f7ecc8"], scale=2.1, relief=0.3, second=0.16, smear=0.26, breakup=0.7, fade=("Z", -0.1, 1.75, 0.6), span=(0.1, 0.84))
    ball_paint = look("Ball", ["6d49ae", "7a78d2", "8aaee6", "b4d0ee", "efe6d6", "f8f1e2"], scale=1.7, relief=0.4, second=0.18, smear=0.24, breakup=0.7, span=(0.05, 0.8))
    wash = look("Wash", ["39406f", "46628c", "55828f", "6c9f8d", "8dba8c", "b4cf97"], scale=0.42, relief=0.14, second=0.13, smear=0.7, breakup=0, fade=("Y", 6.0, -3.5, 0.45), span=(0.06, 0.98))

    cove(wash)
    bpy.ops.mesh.primitive_cube_add(size=1.7, location=(-1.12, 0.25, 0.85), rotation=(0, 0, 0.5))
    cube = bpy.context.object
    cube.name = "Cube"
    chamfer(cube, 0.13, 5)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.92, location=(1.1, -0.25, 0.92))
    ball = bpy.context.object
    ball.name = "Ball"
    ball.data.shade_smooth()
    cube.data.materials.append(cube_paint)
    ball.data.materials.append(ball_paint)

    # One lap of the lamp is one loop. The paint stays put and the tones travel across it
    sun = bpy.data.objects.new("Lamp", bpy.data.lights.new("Lamp", "SUN"))
    scene.collection.objects.link(sun)
    sun.data.energy, sun.data.angle = 2.9, 0.16
    sun.rotation_mode = "XYZ"
    for frame in range(1, scene.frame_end + 2):
        turn = math.tau * (frame - 1) / scene.frame_end
        aim = Vector((2.6 * math.cos(turn + 2.2), -2.2 + 1.5 * math.sin(turn + 2.2), 3.4))
        sun.rotation_euler = aim.to_track_quat("Z", "Y").to_euler("XYZ", sun.rotation_euler)
        sun.keyframe_insert("rotation_euler", frame=frame)
    for curve in channels(sun):
        for key in curve.keyframe_points:
            key.interpolation = "LINEAR"
    organic.soft_finish(scene, 0.25, 0.8, 0.0)
    return {"variant": variant, "shapes": 2, "lapFrames": scene.frame_end}
