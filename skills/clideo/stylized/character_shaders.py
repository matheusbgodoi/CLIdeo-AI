"""Character looks for Cycles + AgX: skin, a four-part eye, dual-engine hair and a normal-map combiner.

Each function returns a reusable node group. `skin`, `eye` and `hair` wrap them in materials.
"""

import bpy
from ink import Graph, close, group, rgba, use


def _named(name, make):
    return bpy.data.node_groups.get(name) or make(name)


def skin_group():
    """Base colour x cavity, a soft-light edge glow, two breakups outside the lips, skin random walk."""

    def make(name):
        g, i = group(
            name,
            [
                ("Base Color", "d99a78"), ("Cavity", 1.0), ("Variation Mask", 1.0), ("Vector", (0.0, 0.0, 0.0)),
                ("Cavity Strength", 0.3), ("Edge Glow", 0.45), ("Variation", 0.5), ("Detail Scale", 260.0),
                ("Roughness", 0.46), ("Lip Roughness", 0.24), ("Micro Bump", 0.12),
                ("Subsurface Weight", 0.5), ("Subsurface Scale", 0.01), ("Normal", (0.0, 0.0, 0.0)),
            ],
        )
        cavity = g.op("CombineColor", {0: i["Cavity"], 1: i["Cavity"], 2: i["Cavity"]})
        color = g.mix(i["Base Color"], cavity, i["Cavity Strength"], "MULTIPLY")
        noise = g.op("TexNoise", {"Vector": i["Vector"], "Scale": i["Detail Scale"], "Detail": 2})
        cells = g.op("TexVoronoi", {"Vector": i["Vector"], "Scale": g.math("MULTIPLY", i["Detail Scale"], 0.45)}, "Color")
        speck = g.op("RGBToBW", {0: cells})
        weight = g.math("MULTIPLY", i["Variation"], i["Variation Mask"])

        def swing(value, amount, middle):
            shift = g.math("MULTIPLY", g.math("SUBTRACT", value, 0.5), amount)
            return g.math("ADD", g.math("MULTIPLY", shift, weight), middle)

        color = g.op(
            "HueSaturation",
            {"Hue": swing(noise, 0.05, 0.5), "Saturation": swing(speck, 0.35, 1.0), "Value": swing(noise, 0.3, 1.0), "Color": color},
        )
        # Facing is 0 toward the lens and 1 at the rim: grey 0.5 is neutral in Soft Light, so only the rim lifts
        facing = g.op("LayerWeight", {"Blend": 0.42}, "Facing")
        glow = g.ramp(facing, [(0.0, (0.46,) * 3 + (1,)), (0.5, (0.55,) * 3 + (1,)), (1.0, (1.0, 0.86, 0.76, 1))], "B_SPLINE")
        color = g.mix(color, glow, i["Edge Glow"], "SOFT_LIGHT")
        rough = g.op("MapRange", {"Value": i["Variation Mask"], "To Min": i["Lip Roughness"], "To Max": i["Roughness"]})
        bump = g.op(
            "Bump",
            {"Strength": g.math("MULTIPLY", i["Micro Bump"], i["Variation Mask"]), "Distance": 0.0006, "Height": noise, "Normal": i["Normal"]},
        )
        shader = g.op(
            "BsdfPrincipled",
            {
                "Base Color": color, "Roughness": rough, "Normal": bump, "Subsurface Weight": i["Subsurface Weight"],
                "Subsurface Scale": i["Subsurface Scale"], "Subsurface Radius": (1.0, 0.24, 0.12),
            },
            subsurface_method="RANDOM_WALK_SKIN",
        )
        return close(g, shader)

    return _named("Stylized_Skin_Cycles", make)


def eye_group():
    """Four shaders for four meshes. The iris reads a centred 0..1 UV map."""

    def make(name):
        g, i = group(
            name,
            [
                ("Iris Color", "4f8f7a"), ("Inner Color", "d9b45e"), ("Limbal Color", "14242b"), ("Sclera Color", "f1e9e2"),
                ("Fibres", 0.75), ("Lid Shadow", 0.7), ("Emission", 0.0),
            ],
            ("Sclera:Shader", "Iris:Shader", "Pupil:Shader", "Cornea:Shader"),
        )
        centred = g.op("Mapping", {"Vector": g.op("TexCoord", output="UV"), "Location": (-1, -1, 0), "Scale": (2, 2, 1)})
        round_ = g.op("TexGradient", {0: centred}, gradient_type="SPHERICAL")
        color = g.ramp(round_, [(0.0, "000000"), (0.1, "303030"), (0.3, "ffffff")], "EASE")
        color = g.mix(i["Limbal Color"], i["Iris Color"], color)
        color = g.mix(color, i["Inner Color"], g.ramp(round_, [(0.42, "000000"), (0.68, "ffffff")], "EASE"))
        # A radial gradient drives the fibres. Its direction vector replaces the raw angle: same rays, no seam at 180 degrees
        ray = g.op("VectorMath", {0: centred}, operation="NORMALIZE")
        fibre = g.op("TexNoise", {"Vector": g.op("VectorMath", {0: ray, 1: (11, 11, 1)}, operation="MULTIPLY"), "Scale": 1.6, "Detail": 3})
        color = g.mix(color, g.ramp(fibre, [(0.35, "101010"), (0.65, "ffffff")]), i["Fibres"], "SOFT_LIGHT")
        # The lid shades the upper half
        shade = g.op("TexGradient", {0: g.op("Mapping", {"Vector": centred, "Rotation": (0, 0, -1.5707963)})}, gradient_type="LINEAR")
        color = g.mix(color, g.ramp(shade, [(0.05, "ffffff"), (0.75, "1c1c28")], "EASE"), i["Lid Shadow"], "MULTIPLY")
        iris = g.op(
            "BsdfPrincipled",
            {"Base Color": color, "Roughness": 1.0, "Specular IOR Level": 0.0, "Emission Color": color, "Emission Strength": i["Emission"]},
        )
        sclera = g.op("BsdfPrincipled", {"Base Color": i["Sclera Color"], "Roughness": 0.1, "Subsurface Weight": 0.15, "Subsurface Scale": 0.003})
        pupil = g.op("Emission", {0: (0, 0, 0, 1), 1: 1})
        cornea = g.op("BsdfPrincipled", {"Base Color": (1, 1, 1, 1), "Roughness": 0.0, "Transmission Weight": 1.0, "IOR": 1.376})
        return close(g, sclera, iris, pupil, cornea)

    return _named("Stylized_Eye_4Part_Cycles", make)


def hair_group():
    """Darker roots for both engines: Principled Hair for Cycles, Principled for EEVEE."""

    def make(name):
        g, i = group(name, [("Color", "6b3f2a"), ("Root Darkness", 0.65), ("Roughness", 0.32), ("Random", 0.25)], ("Cycles:Shader", "EEVEE:Shader"))
        along = g.op("HairInfo", output="Intercept")
        root = g.ramp(along, [(0.0, "3a3a3a"), (0.55, "ffffff")], "EASE")
        color = g.mix(i["Color"], root, i["Root Darkness"], "MULTIPLY")
        # Direct colouring has no per-strand random of its own
        spread = g.math("MULTIPLY", g.math("SUBTRACT", g.op("HairInfo", output="Random"), 0.5), i["Random"])
        color = g.op("HueSaturation", {"Hue": 0.5, "Saturation": 1.0, "Value": g.math("ADD", 1.0, spread), "Color": color})
        strand = g.op(
            "BsdfHairPrincipled",
            {"Color": color, "Roughness": i["Roughness"], "Radial Roughness": 0.4, "Random Roughness": 0.2},
            parametrization="COLOR",
        )
        plain = g.op("BsdfPrincipled", {"Base Color": color, "Roughness": 0.45, "Anisotropic": 0.6})
        return close(g, strand, plain)

    return _named("Stylized_Hair_Dual_Shader", make)


def combine_normals_group():
    """Sculpted plus fabric normals: add, then normalise. Feed it two Normal Map outputs, not raw colours."""

    def make(name):
        g, i = group(name, [("Sculpt Normal", (0.0, 0.0, 1.0)), ("Detail Normal", (0.0, 0.0, 1.0))], ("Normal",))
        total = g.op("VectorMath", {0: i["Sculpt Normal"], 1: i["Detail Normal"]}, operation="ADD")
        return close(g, g.op("VectorMath", {0: total}, operation="NORMALIZE"))

    return _named("Combine_Normals_Normalized", make)


def attribute(g, name, output="Fac"):
    return g.op("Attribute", output=output, attribute_name=name)


def skin(name, base="skin_tone", mask="color_variation_mask", cavity="cavity", **settings):
    """Skin that reads painted attributes: base colour, lip mask (black on the lips) and baked cavity."""
    g = Graph(name)
    args = {"Base Color": attribute(g, base, "Color"), "Variation Mask": attribute(g, mask), "Vector": g.op("TexCoord", output="Object")}
    if cavity:
        args["Cavity"] = attribute(g, cavity)
    args.update({k.replace("_", " ").title(): v for k, v in settings.items()})
    return g.output(use(g, skin_group(), args).outputs[0])


def eye(prefix, **colors):
    """The four materials, in Sclera, Iris, Pupil, Cornea order."""
    made = {}
    for part in ("Sclera", "Iris", "Pupil", "Cornea"):
        g = Graph(f"{prefix}_{part}")
        node = use(g, eye_group(), {k.replace("_", " ").title(): rgba(v) for k, v in colors.items()})
        made[part] = g.output(node.outputs[part])
    made["Cornea"].use_raytrace_refraction = True  # EEVEE; keep Thickness at 0
    return made


def hair(name, color="6b3f2a", **settings):
    g = Graph(name)
    args = {"Color": rgba(color), **{k.replace("_", " ").title(): v for k, v in settings.items()}}
    node = use(g, hair_group(), args)
    for index, target in enumerate(("CYCLES", "EEVEE")):
        g.put(g.node("ShaderNodeOutputMaterial", target=target), "Surface", node.outputs[index])
    return g.mat


def bake_cavity(obj, name="cavity", low=0.45, high=0.55):
    """Bake Pointiness through a 0.45 to 0.55 ramp into a colour attribute, as emission."""
    mesh, scene = obj.data, bpy.context.scene
    layer = mesh.color_attributes.get(name) or mesh.color_attributes.new(name, "FLOAT_COLOR", "POINT")
    mesh.color_attributes.active_color = layer
    g = Graph("Cavity bake")
    own, slots = list(mesh.materials), [p.material_index for p in mesh.polygons]
    before = scene.render.engine, scene.cycles.samples
    mesh.materials.clear()
    mesh.materials.append(g.output(g.emit(g.ramp(g.op("NewGeometry", output="Pointiness"), [(low, "000000"), (high, "ffffff")]))))
    try:
        scene.render.engine, scene.cycles.samples = "CYCLES", 1
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.bake(type="EMIT", target="VERTEX_COLORS")
    finally:
        scene.render.engine, scene.cycles.samples = before
        mesh.materials.clear()
        for material in own:
            mesh.materials.append(material)
        mesh.polygons.foreach_set("material_index", slots)
        bpy.data.materials.remove(g.mat)
    return layer
