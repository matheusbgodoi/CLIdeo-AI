"""Small node and geometry builders for the isolated Blender 5.2 studies."""

import bpy
from mathutils import Vector


def rgba(hex_color):
    def linear(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return tuple(linear(int(hex_color[i : i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)


def scene_setup(sky="141633", transparent=False):
    # Not read_factory_settings: that also deletes the Python packages of the user's installed extensions
    bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 8
    scene.render.resolution_x, scene.render.resolution_y = 640, 360
    scene.render.resolution_percentage = 100
    scene.render.fps = 24
    scene.frame_end = 24
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("Paper")
    if not scene.world.node_tree:
        scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = rgba(sky)
    bg.inputs[1].default_value = 1
    return scene


def camera(point, target=(0, 0, 0), width=5):
    bpy.ops.object.camera_add(location=point)
    cam = bpy.context.scene.camera = bpy.context.object
    cam.rotation_euler = (Vector(target) - Vector(point)).to_track_quat("-Z", "Y").to_euler()
    if width:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = width
    return cam


def area(point, power=500):
    bpy.ops.object.light_add(type="AREA", location=point)
    obj = bpy.context.object
    obj.rotation_euler = (-Vector(point)).to_track_quat("-Z", "Y").to_euler()
    obj.data.energy, obj.data.shape, obj.data.size = power, "DISK", 4
    return obj


def drive(owner, prop, expression, index=-1):
    owner.driver_add(prop, index).driver.expression = expression


def keys(owner, prop, values):
    for frame, value in values:
        setattr(owner, prop, value)
        owner.keyframe_insert(data_path=prop, frame=frame)


class Graph:
    def __init__(self, name, tree=None):
        if tree is None:
            self.mat = bpy.data.materials.new(name)
            if not self.mat.node_tree:
                self.mat.use_nodes = True
            tree = self.mat.node_tree
            tree.nodes.clear()
        self.tree = tree

    def node(self, name, **options):
        node = self.tree.nodes.new(name)
        for key, value in options.items():
            setattr(node, key, value)
        return node

    def put(self, node, key, value):
        socket = node.inputs[key]
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = value

    def op(self, kind, args=None, output=0, **options):
        n = self.node("ShaderNode" + kind, **options)
        for key, value in (args or {}).items():
            self.put(n, key, value)
        return n.outputs[output]

    def math(self, op, a, b=0):
        return self.op("Math", {0: a, 1: b}, operation=op)

    def mix(self, a, b, fac, blend="MIX"):
        return self.op("Mix", {0: fac, 6: a, 7: b}, 2, data_type="RGBA", blend_type=blend)

    def ramp(self, value, stops, mode="LINEAR"):
        n = self.node("ShaderNodeValToRGB")
        self.put(n, 0, value)
        ramp = n.color_ramp
        ramp.interpolation = mode
        ramp.elements.remove(ramp.elements[1])
        for i, (pos, color) in enumerate(stops):
            e = ramp.elements.new(pos) if i else ramp.elements[0]
            e.position = pos
            e.color = rgba(color) if isinstance(color, str) else color
        return n.outputs[0]

    def emit(self, color, power=1):
        return self.op("Emission", {0: rgba(color) if isinstance(color, str) else color, 1: power})

    def mask(self, shader, alpha):
        return self.op("MixShader", {0: alpha, 1: self.op("BsdfTransparent"), 2: shader})

    def output(self, shader, blend=False):
        self.mat.surface_render_method = "BLENDED" if blend else "DITHERED"
        if blend:
            self.mat.use_transparency_overlap = False
        self.put(self.node("ShaderNodeOutputMaterial"), "Surface", shader)
        return self.mat


def flat(name, color):
    g = Graph(name)
    return g.output(g.emit(color))


def geometry(primitive, name, at, material=None, **kwargs):
    getattr(bpy.ops.mesh, "primitive_" + primitive + "_add")(location=at, **kwargs)
    o = bpy.context.object
    o.name = name
    if material:
        o.data.materials.append(material)
    return o


def outline(o, material, width=0.026):
    material.use_backface_culling = True
    o.data.materials.append(material)
    m = o.modifiers.new("Inverted hull", "SOLIDIFY")
    m.thickness, m.offset, m.use_flip_normals, m.material_offset = width, 1, True, 1
    return m


def layout(tree):
    """Arrange reachable nodes by graph depth, keeping a node group editable."""
    depth = {}

    def visit(node, level):
        if depth.get(node, -1) >= level:
            return
        depth[node] = level
        for socket in node.inputs:
            for link in socket.links:
                visit(link.from_node, level + 1)

    for node in tree.nodes:
        if not node.outputs:
            visit(node, 0)
    heights = {}
    for node, level in depth.items():
        node.location = (-310 * level, heights.get(level, 0))
        heights[level] = node.location.y - (720 if node.type == "BSDF_PRINCIPLED" else 380)


def cinema(width=640, height=640, samples=32, frames=48, look="AgX - Medium High Contrast"):
    """A clean Cycles + AgX scene on the best local device. Returns (scene, device)."""
    scene = scene_setup("0b0c12")
    scene.render.engine = "CYCLES"
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.frame_end = frames
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = look
    cycles = scene.cycles
    cycles.samples, cycles.use_adaptive_sampling, cycles.adaptive_threshold = samples, True, 0.03
    cycles.use_denoising = True
    cycles.transparent_max_bounces = 16
    cycles.use_animated_seed = True
    device = "CPU"
    preferences = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "METAL", "CUDA", "HIP", "ONEAPI"):
        try:
            preferences.compute_device_type = kind
        except TypeError:
            continue
        preferences.get_devices()
        gpus = [d for d in preferences.devices if d.type == kind]
        if gpus:
            for d in preferences.devices:
                d.use = d.type == kind
            cycles.device, device = "GPU", kind
            break
    return scene, device


def softbox(name, point, target, size, power, color="ffffff", spread=1.2):
    """An area light with a gridded spread, aimed at a point."""
    data = bpy.data.lights.new(name, "AREA")
    data.shape, data.size, data.energy, data.spread = "DISK", size, power, spread
    data.color = rgba(color)[:3]
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = point
    obj.rotation_euler = (Vector(target) - Vector(point)).to_track_quat("-Z", "Y").to_euler()
    return obj


def cyclorama(color, radius=8, floor=-1.0, height=7):
    """A round floor that curves into a wall. Keep the camera and the lights inside `radius`."""
    import math

    profile = [(0, 0), (radius * 0.72, 0)]
    for i in range(1, 9):
        a = i / 8 * math.pi / 2
        profile.append((radius * (0.72 + 0.28 * math.sin(a)), radius * 0.28 * (1 - math.cos(a))))
    profile.append((radius, height))
    around = 96
    points = [
        (r * math.cos(2 * math.pi * j / around), r * math.sin(2 * math.pi * j / around), floor + z)
        for r, z in profile[1:]
        for j in range(around)
    ]
    points.append((0, 0, floor))
    faces = [((j + 1) % around, j, len(points) - 1) for j in range(around)]
    for i in range(len(profile) - 2):
        for j in range(around):
            k = (j + 1) % around
            faces.append((i * around + j, i * around + k, (i + 1) * around + k, (i + 1) * around + j))
    mesh = bpy.data.meshes.new("Backdrop")
    mesh.from_pydata(points, [], faces)
    mesh.shade_smooth()
    obj = bpy.data.objects.new("Backdrop", mesh)
    bpy.context.scene.collection.objects.link(obj)
    g = Graph("Backdrop paper")
    mesh.materials.append(g.output(g.op("BsdfPrincipled", {"Base Color": rgba(color), "Roughness": 0.9})))
    return obj


def group(name, sockets, outputs=("Shader",)):
    """A shader node group. Hex strings are colours, tuples vectors, numbers floats, None a shader input.

    An output is Shader, Color, Value or a vector name. Write "Name:Shader" to label one of several shaders.
    """
    tree = bpy.data.node_groups.new(name, "ShaderNodeTree")
    for label, default in sockets:
        kind = {str: "Color", tuple: "Vector", type(None): "Shader"}.get(type(default), "Float")
        socket = tree.interface.new_socket(name=label, in_out="INPUT", socket_type="NodeSocket" + kind)
        if default is not None:
            socket.default_value = rgba(default) if kind == "Color" else default
    for label in outputs:
        label, _, kind = label.partition(":")
        kind = kind or (label if label in ("Shader", "Color") else "Float" if label == "Value" else "Vector")
        tree.interface.new_socket(name=label, in_out="OUTPUT", socket_type="NodeSocket" + kind)
    g = Graph("", tree)
    return g, g.node("NodeGroupInput").outputs


def close(g, *values):
    end = g.node("NodeGroupOutput")
    for index, value in enumerate(values):
        g.put(end, index, value)
    return g.tree


def use(g, tree, args=None):
    """Place a node group and set or link its inputs by name."""
    n = g.node("ShaderNodeGroup", node_tree=tree)
    for key, value in (args or {}).items():
        g.put(n, key, value)
    return n
