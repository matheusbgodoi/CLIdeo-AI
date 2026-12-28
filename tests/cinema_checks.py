"""Probe saved studies and the helpers behind them in a fresh Blender process."""

import math
from pathlib import Path
import sys
import bpy
import numpy as np

source, scratch = map(Path, sys.argv[-2:])
sys.path.insert(0, str(source))
import brushes
import character_hygiene as hygiene
import character_rig as rigging
import organic
import painterly
from ink import geometry, scene_setup


def load(name):
    bpy.ops.wm.open_mainfile(filepath=str(scratch / name / "scene.blend"), load_ui=False)
    return bpy.context.scene


def refuses(call, *args, **kwargs):
    try:
        call(*args, **kwargs)
    except ValueError:
        return True
    return False


# Brushes: seamless, and a stroke never crosses into another UV island
maps = brushes.tile(256, count=300)
assert all(brushes.seam(m) < 1.1 for m in maps)
assert not brushes.seam(maps[0] * np.linspace(0.2, 1, 256)[None, :, None]) < 1.1
islands = np.full((128, 128), -1)
islands[4:60, 4:124], islands[68:124, 4:124] = 0, 1
flat = np.zeros((128, 128, 3), np.float32)
flat[islands == 0], flat[islands == 1] = (1, 0, 0), (0, 1, 0)
out, _, marks = brushes.paint_over(flat, islands, size=0.2)
assert marks > 20 and np.array_equal(out, flat)

# Painterly groups and the shell
load("painterly")
names = set(bpy.data.node_groups["Painterly_Cycles"].interface.items_tree.keys())
assert {"Facet Scale", "Brush Scale", "Edge Roughness", "Impasto Strength", "Stroke Variation", "Warm Color", "Cool Color"} <= names
assert {"Outline Color", "Outline Breakup"} <= set(bpy.data.node_groups["Painterly_Outline_Cycles"].interface.items_tree.keys())
kinds = {n.type for n in bpy.data.node_groups["Painterly_Outline_Cycles"].nodes}
assert {"LIGHT_PATH", "NEW_GEOMETRY", "BSDF_TRANSPARENT", "BSDF_PRINCIPLED"} <= kinds
body = bpy.data.objects["Body"]
assert [m.type for m in body.modifiers] == ["DISPLACE", "SOLIDIFY"]
hull = body.modifiers["Painted outline"]
assert hull.use_flip_normals and hull.material_offset == 1 and len(body.data.materials) == 2

# Rigged paint: n-gon caps, rest attributes, displacement ahead of the armature
scene_setup()
tube = geometry("cylinder", "Tube", (0, 0, 0), vertices=12)
assert max(len(p.vertices) for p in tube.data.polygons) > 4
bones = bpy.data.objects.new("Rig", bpy.data.armatures.new("Rig"))
bpy.context.scene.collection.objects.link(bones)
tube.modifiers.new("Bones", "ARMATURE").object = bones
painterly.apply(tube)
assert [m.type for m in tube.modifiers] == ["DISPLACE", "ARMATURE", "SOLIDIFY"]
assert tube.add_rest_position_attribute
length = [v.vector.length for v in tube.data.attributes["rest_tangent"].data]
assert len(length) == len(tube.data.loops) and all(abs(x - 1) < 1e-3 for x in length)
bare = geometry("cube", "No UV", (0, 0, 0))
bare.data.uv_layers.remove(bare.data.uv_layers[0])
assert refuses(painterly.apply, bare, rigged=True)

# Object Space on a static prop, Tangent Space for animation
for folder, space in (("metal", "OBJECT"), ("tangent", "TANGENT")):
    load(folder)
    node = next(n for n in bpy.data.objects["Ewer"].data.materials[0].node_tree.nodes if n.type == "NORMAL_MAP")
    image = node.inputs["Color"].links[0].from_node.image
    assert node.space == space and image.colorspace_settings.name == "Non-Color"

# Blurry Voronoi: Manhattan cells, scalar smear, no outline
load("voronoi")
nodes = bpy.data.node_groups["Blurry_Manhattan_Voronoi"].nodes
assert next(n for n in nodes if n.type == "TEX_VORONOI").distance == "MANHATTAN"
assert sum(link.from_node.type == "TEX_NOISE" and link.from_socket.type == "VALUE" for n in nodes for i in n.inputs for link in i.links) == 1
assert "Fresnel_Edge_Breakup" in bpy.data.node_groups
assert not any(o.type == "GREASEPENCIL" for o in bpy.data.objects), "gouache has no ink line"

# Rig-free motion: moves inside the take, rests on both ends, particles sit on the rim
scene = load("organic")
ink = next(o for o in bpy.data.objects if o.type == "GREASEPENCIL")
assert [m.type for m in ink.modifiers] == ["LINEART", "GREASE_PENCIL_NOISE", "GREASE_PENCIL_THICKNESS", "GREASE_PENCIL_TINT"]
assert not any("bubbles" in o.name or o.name.startswith("Fire") for o in bpy.data.collections["Inked"].objects)


def shape(frame):
    scene.frame_set(frame)
    data = bpy.data.objects["Egg smug"].evaluated_get(bpy.context.evaluated_depsgraph_get()).data.shape_keys
    return [k.value for k in data.key_blocks if k.name.startswith("Breathe")]


assert max(map(abs, shape(1))) < 1e-4 and max(map(abs, shape(48))) < 0.05 and max(map(abs, shape(20))) > 0.05
scene_setup()
ground = geometry("plane", "Ground", (0, 0, 0), size=2)
still = geometry("cube", "Blade", (0, 0, 0), size=0.1)
assert refuses(organic.scatter, ground, [still], 3)
organic.breathe(still, 0.02)
assert len(organic.scatter(ground, [still], 5)) == 5
assert refuses(organic.edge_scatter, ground, None, spacin=1)
# A drawn stroke lands on the surface it was aimed at, and a stroke that misses draws nothing
bpy.context.view_layer.update()
drawn = organic.decal(ground, [([(-0.5, 0), (0, 0.1), (0.5, 0)], 0.1, 0.5), ([(5, 5), (6, 6)], 0.1, 0.5)], None)
assert len(drawn.data.vertices) == 6 and all(abs(v.co.z - 0.006) < 1e-5 for v in drawn.data.vertices)

# Character: linked light, shadowless outward cornea, lip mask, live strands
scene = load("character")
rim = bpy.data.objects["Rim"].light_linking.receiver_collection
assert [(o.name, link.light_linking.link_state) for o, link in zip(rim.objects, rim.collection_objects)] == [("Backdrop", "EXCLUDE")]
cornea = bpy.data.objects["GEO_Nilo_Cornea_L"]
middle = sum((v.co for v in cornea.data.vertices), cornea.data.vertices[0].co * 0) / len(cornea.data.vertices)
assert not cornea.visible_shadow and all((f.center - middle).dot(f.normal) > 0 for f in cornea.data.polygons)
mask = [c.color[0] for c in bpy.data.objects["GEO_Nilo_Head"].data.color_attributes["color_variation_mask"].data]
assert min(mask) < 0.01 and sum(m > 0.99 for m in mask) > 0.9 * len(mask)
skin = next(n for n in bpy.data.node_groups["Stylized_Skin_Cycles"].nodes if n.type == "BSDF_PRINCIPLED")
assert skin.subsurface_method == "RANDOM_WALK_SKIN"
strand = bpy.data.materials["Nilo_Hair"].node_tree
assert {n.target for n in strand.nodes if n.type == "OUTPUT_MATERIAL"} == {"CYCLES", "EEVEE"}
control, hair = bpy.data.objects["CTL_Nilo_Hair"], bpy.data.objects["CURV_Nilo_Hair"]


def strands():
    drawn = hair.evaluated_get(bpy.context.evaluated_depsgraph_get()).evaluated_geometry()
    return len(drawn.curves.curves)


full = strands()
control["hair_amount"] = 0.25
control.update_tag()
bpy.context.view_layer.update()
assert 0.15 * full < strands() < 0.35 * full
pivot = bpy.data.objects["Turntable"]
turns = []
for frame in (3, 15, 27):
    scene.frame_set(frame)
    camera = scene.camera.matrix_world.translation
    light = bpy.data.objects["Key"].matrix_world.translation
    turns.append((pivot.matrix_world.to_euler().z, (camera - light).length))
    assert scene.camera.name == "Turntable camera"
assert abs(turns[1][0] - math.pi / 2) < 1e-3 and max(d for _, d in turns) - min(d for _, d in turns) < 1e-4
assert hygiene.audit("Nilo") == []

# Two meshes from one picture: seating one moves it in depth and leaves the picture as it was
import art_camera
import numpy as np

lens = art_camera.ArtCamera((256, 256), 512, 34)
grid = np.stack(np.meshgrid(np.linspace(-1.5, 1.5, 160), np.linspace(-1.5, 1.5, 160)), -1).reshape(-1, 2)
face = np.stack([grid[:, 0], 0.3 * (grid**2).sum(1), grid[:, 1]], 1)
pixels, depth = lens.project(face)
loose = lens.at(pixels, depth - 0.7 - 0.1 * (pixels[:, 0] - 256) / 150)
seated, residual = art_camera.seat(lens, loose, face, 512)
assert residual < 0.02 and np.abs(seated - face).max() < 0.05, (residual, np.abs(seated - face).max())
assert np.abs(lens.project(seated)[0] - lens.project(loose)[0]).max() < 1e-6

# Rig helpers
scene_setup()
lid = geometry("grid", "Lid", (0, 0, 0), x_subdivisions=10, y_subdivisions=4)
lid.shape_key_add(name="Basis")
closed = lid.shape_key_add(name="Close", from_mix=False)
for v in closed.data:
    v.co.z -= 1
left, right = rigging.split_sides(lid, "Close", 0.1)
left.value = right.value = 1
bpy.context.view_layer.update()
shut = lid.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices
assert all(abs(v.co.z + 1) < 1e-5 for v in shut), "both halves together must equal the original key"
right.value = 0
bpy.context.view_layer.update()
shut = lid.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices
assert all(abs(v.co.z + (1 if v.co.x > 0.2 else 0)) < 1e-5 for v in shut if abs(v.co.x) > 0.2)
boot = geometry("uv_sphere", "Boot", (0, 0, 0), radius=0.7)
assert refuses(rigging.cage, boot, geometry("cylinder", "Capped", (0, 0, 0), vertices=16, radius=1.1)) and not boot.modifiers
proxy = geometry("cylinder", "Proxy", (0, 0, 0), vertices=16, radius=1.1, end_fill_type="TRIFAN")
bpy.context.scene.render.use_simplify = True
follow = rigging.cage(boot, proxy)
assert follow.is_bound and bpy.context.scene.render.use_simplify
leg = geometry("uv_sphere", "Leg", (0, 0, 0), radius=0.68, segments=32, ring_count=16)
assert rigging.hide_under(leg, geometry("uv_sphere", "Sock", (0, 0, 0), radius=0.7)) > 100

# Hygiene repairs a messy file and refuses to hide what it cannot fix
scene_setup()
sets = hygiene.collections("Ana")
torso = geometry("cube", "torso", (0, 0, 0.82), size=1)
torso.scale = (0.4, 0.3, 1.66)
torso.vertex_groups.new(name="tmp.001")
torso.vertex_groups.new(name="Group")
torso.modifiers.new("Hide", "MASK").vertex_group = "Group"
hygiene.place(sets["Model"], torso)
assert len(hygiene.audit("Ana")) == 4, hygiene.audit("Ana")
hygiene.fix("Ana")
assert hygiene.audit("Ana") == [] and [g.name for g in torso.vertex_groups] == ["Group"]
assert abs(torso.dimensions.z - 1.66) < 1e-5 and torso.data.name == "GEO_Ana_torso"
torso.data.transform(torso.matrix_world.inverted() * 1)
torso.scale = (3, 3, 3)
hygiene.fix("Ana")
assert any("above the floor" in p for p in hygiene.audit("Ana"))
print("CLIDEO_CHECKS ok")
