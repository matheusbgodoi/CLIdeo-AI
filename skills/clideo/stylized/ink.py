"""Small node and geometry builders for the isolated Blender 5.2 studies."""

import bpy
from mathutils import Vector


def rgba(hex_color):
    def linear(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return tuple(linear(int(hex_color[i : i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)


def scene_setup(sky="141633", transparent=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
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
