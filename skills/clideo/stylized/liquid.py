"""Bake only a synthetic two-jet domain. Run in a new factory-startup process."""

import bpy
import json
from pathlib import Path
import sys
import time

start = time.perf_counter()
out = Path(sys.argv[-1]).resolve()
out.mkdir(parents=True, exist_ok=False)
# Not read_factory_settings: that also deletes the Python packages of the user's installed extensions
bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_end = 12
jets = []
for sign in (-1, 1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.27, location=(sign * 0.78, 0, 0.3))
    jets.append(bpy.context.object)
for jet in jets:
    jet.select_set(True)
bpy.ops.object.quick_liquid()
domain = bpy.context.object
domain.name = "VFX_Liquid_Squirt"
domain.location = (0, 0, 0)
domain.scale = (1.6, 1.6, 1.6)
for jet in jets:
    flow = jet.modifiers[-1].flow_settings
    flow.use_initial_velocity = True
    flow.velocity_coord = (-4 if jet.location.x > 0 else 4, 0, 1)
settings = next(m.domain_settings for m in domain.modifiers if m.type == "FLUID")
settings.resolution_max = 100
settings.particle_radius = 1.0
settings.use_mesh = True
settings.cache_type = "ALL"
settings.cache_directory = str(out / "cache")
settings.cache_frame_start = 1
settings.cache_frame_end = scene.frame_end
bpy.ops.wm.save_as_mainfile(filepath=str(out / "bake.blend"))
if "FINISHED" not in bpy.ops.fluid.bake_all() or not settings.has_cache_baked_mesh:
    raise RuntimeError("Mantaflow failed to bake mesh")
bpy.ops.object.select_all(action="DESELECT")
domain.select_set(True)
scene.frame_set(6)
mesh = domain.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
if len(mesh.vertices) <= 8:
    raise RuntimeError("Liquid domain returned no surface")
count = len(mesh.vertices)
result = bpy.ops.wm.alembic_export(
    filepath=str(out / "liquid.abc"),
    selected=True,
    export_particles=False,
    start=1,
    end=scene.frame_end,
    as_background_job=False,
)
if "FINISHED" not in result:
    raise RuntimeError("Alembic export failed")
report = dict(
    engine="Mantaflow",
    frames=scene.frame_end,
    seconds=time.perf_counter() - start,
    blender=bpy.app.version_string,
    meshVerticesFrame6=count,
    alembic="liquid.abc",
)
(out / "report.json").write_text(json.dumps(report, indent=2))
print("CLIDEO_LIQUID", json.dumps(report))
