# Blender and companion tools · choose by failure

This matrix reflects production observations on Blender 5.2.2, including purchased Superhive tools. Names and versions describe one workstation setup. They are **optional**, separately licensed and absent from the package. Preserve an approved rig or cache. Prefer an available, proven tool for its specialty. Use the fallback when unavailable or inappropriate.

## Prove the path on this host

Use `clideo blender probe` for the engine. Check extension preferences in the approved authoring environment. A factory-startup render or audit deliberately does not inherit the artist's add-ons. In Blender's Python context inspect the installed build before automating.

```py
import bpy
print(bpy.app.version_string)
print(sorted(bpy.context.preferences.addons.keys()))
# For a verified operator from the installed add-on's manual or Info log
def inspect_operator(group, name):
    op = getattr(getattr(bpy.ops, group), name)
    return op.poll(), list(op.get_rna_type().properties.keys())
```

Work on a disposable copy with the required active object, mode, selection, scene and view layer. Check poll, operator result, changed data and a saved/reopened evaluation. Record version, inputs, active context, settings, bake range, generated names and rollback path. If a UI-only action remains, identify the precise step. Never invent an MCP endpoint or operator. Bake portable geometry and curves for render machines.

## Body and face

| Tool | Use and procedure | Inspect or switch |
|---|---|---|
| Quad Remesher | Repair poor source topology before UVs, skin or shape keys. Preserve original, set density around bends and hard edges, compare normals and silhouettes | Reproject and inspect deformation loops. Prefer manual topology on a speaking face. Retopology late invalidates vertex-index data |
| Auto-Rig Pro + Quick Rig / Remap | Align reference bones in rest pose, give knees and elbows a bend direction, bind and inspect weight gradients. Map root, scale and limbs, retarget a test stride, bake with root motion | Check wrists, twist, heel and exporter round-trip. Keep an established deform rig if already correct |
| Blaze AutoPose | Balance a key pose. Pin supports, pull hips or one hand, solve, measure held feet again. Feed the whole pose into motion | More than two pulled targets overconstrained a local test. Reduce the working set on failure. Author fingers separately |
| Blaze Puppeteer | Generate body transitions or gait between explicit story poses. Define travel, facing, pinned intervals and a reproducible candidate ID. Rank candidates by foot plant, arc, balance and silhouette | Re-pin prop hands after solving. Discard a fluent take that moves the decision. Key intimate acting directly |
| Animation Layers | Keep base, correction, contact, breath and follow-through editable. Sample evaluated weights and transforms before merging | Compare the baked action with the evaluated layered one frame by frame. A merge changed an arc in production. Restore from the unmerged file |
| Cascadeur + CEB | For weight transfer, jumps, falls and quadrupeds. See studio-acting.md for the round trip | A calm glance rarely needs a body solve |
| Faceit + optional NVIDIA Audio2Face-3D | Fit landmarks, bind an expression set, map neutral and extremes, solve a dry take, retarget only useful channels. Finish visible closures by hand per studio-voice.md | Watch teeth, tongue, cheek and lid intersections. Avoid rebuilding a working face or driving the same jaw twice |

## Cloth, materials and lens

| Tool | Use and procedure | Inspect or switch |
|---|---|---|
| Simply Cloth Studio | Fit garment in rest pose, assign pins and fabric, set closed proxy colliders, simulate from preroll, bake after body lock | Compare hem and sleeve length to rest. Refit thickness or remove a redundant layer before raising substeps |
| Goo Physics | Add inertia to ears, tails, cords or free accessories. Mark roots, specify collisions, tune damping with a release test, bake after body motion | Exclude hard grips and planted limbs. Check lag at sudden stops and during retimes |
| Fluent Materializer | Build material families at real scale. Separate base colour, roughness, relief and edge masks. Inspect raking light and hero framing | Pack textures with usage rights. Keep reusable unassigned materials alive before cleanup. A cloth label needs an intentional UV layout |
| Light Wrangler | Shape an existing motivated source with a scrim. Isolate it, make the lamp active, match exposure and inspect highlights | Check if a replacement lamp lost keys or copied shared actions. Give independent animation its own action. Compare against the set light alone |
| Lens Sim | Calibrate the base lens and focus first. Test distortion, bokeh and corner throughput on a grid, highlight and focus rack on the intended backend | A Blender 5 camera-action incompatibility flattened aperture animation in one workaround. Preserve camera data, test animated stops, fall back to native when unsupported |
| Camera Shakify | Add a restrained operator layer to a motivated handheld plate after framing. Match amplitude to lens and crop | Remove for locked reactions, small text or when camera tracking already supplies motion. Check overscan and edges |

A farm does not need authoring add-ons for fully baked, self-contained shots. Reopen on a clean worker and compare the hardest frame before trusting that assumption.
