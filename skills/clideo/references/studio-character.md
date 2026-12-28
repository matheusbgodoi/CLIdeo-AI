# Stylized character · looks, hair, clothes, helpers and turntable (Cycles + AgX)

Run `clideo style character bust 1,2,15` for an original bust (`clay` for the sculpt alone). Import single modules from `stylized/`. Rigging and acting live in studio-plugins.md and studio-acting.md. When an approved picture has to become the character, read studio-character-from-art.md first. `clideo style angles` renders every side on one sheet, `clideo style hair-motion` moves a finished groom.

## Order before lookdev · `character_hygiene.py`

`clideo style hygiene hero.blend Ana` lists problems. Add `clean.blend` to fix a copy.

- Collections `CH_<Name>_Model` (`_Clothes`, `_Hair_Scalp`), `CH_<Name>_Rig` (`_Rig_Helpers`) and `Render` (`Lights`, `Backdrop`). Meshes `GEO_<Name>_*`, hair `CURV_<Name>_*`, data named like its object.
- Real height (1.6 to 1.7 m by default) with rotation and scale applied: subsurface, hair radius and cloth all read metres. Temporary vertex groups go, unless something uses them. A parented, animated, shared or rigged mesh keeps its transform and is reported.
- Loops around eyes, nose, mouth, nasolabial fold, face outline, ears, shoulders, elbows, knees, wrists and hips. Model the eye socket and mouth bag.
- UVs: Minimum Stretch, then Average Island Scale, more room for face and ears. Compress the eyelid UVs, so the texture is right when the eye **closes**.

## Looks · `character_shaders.py`

| Group | What matters |
|---|---|
| `Stylized_Skin_Cycles` | Base × baked cavity (Pointiness ramp 0.45 to 0.55, Multiply 0.3). Layer Weight Facing through a B-Spline ramp in Soft Light lights the rim of the face. Noise and Voronoi vary hue, saturation and value. `color_variation_mask` is black on the lips: smooth, glossier, no micro bump. Random Walk (Skin), weight 0.5, **scale 0.01** (larger looks like chalk) |
| `Stylized_Eye_4Part_Cycles` | Sclera roughness 0.1. Pupil black Emission. Iris procedural on a centred UV, roughness 1, specular 0, darker upper half. Cornea is a **separate outer mesh**, transmission 1, roughness 0, `visible_shadow = False`. In EEVEE turn on raytraced transmission with thickness 0 |
| `Stylized_Hair_Dual_Shader` | Darker roots from Curves Info Intercept. Principled Hair goes to the Cycles output, Principled to the EEVEE output |
| `Combine_Normals_Normalized` | Sculpt + fabric: Add, then Normalize. Feed it Normal Map or Bump outputs |

`bake_cavity(obj)` bakes to a colour attribute. When baking normals, switch Mirror off in render and keep Clear Image on. **Cornea faces must point outward.** Reversed, they paint a black wedge beside the iris. Teeth: coat 1 and light subsurface. Gums and tongue: Voronoi plus noise for bump, roughness and colour.

## Hair · `groom.py`

A separate scalp mesh, hidden in render, with its own UVs. Split its edges (V) where hair must part, for Part by Mesh Islands. `grow()` builds the stack from Blender's own assets: guides → **Interpolate** → **Clump** → delete most strands, **Create Guide Index Map**, **Clump** again → separate 10 to 25 percent, **Noise** and **Trim** them, join. `hair_amount` on one control Empty drives the Viewport Amount of every groom. If you write that driver yourself, call `update_tag()` on the control after adding the property.

## Clothes and lids · `character_rig.py`

- Start the garment from a copy of the body topology. `hide_under(body, garment)` masks covered skin and leaves a ring at each opening. Exclude the Solidify shell and rim groups from Shrinkwrap, then delete inner faces nobody sees.
- Multi-part boots, skirts and chains follow a simple rigged proxy: `cage(garment, helper)` binds Surface Deform with Simplify off. The proxy needs triangles and quads. An n-gon cap refuses to bind.
- Eyelid correctives: `split_sides(obj, "Blink")` makes .L and .R through `left_side` and `right_side`, 0.5 on the centre line, and `drive_from_bone` ties each one linearly to the bone's local Y.

## Presentation · `turntable.py`

`studio(center, size)` parents cameras, lights and backdrop to one Empty and turns that, so the light holds on every angle. Light Linking removes the backdrop from the rim light. Markers bind frame 1 to the close-up, 2 to the wide and 3 onward to the 360. Pose first: line of action, contrapposto, asymmetry. Check the silhouette at 0, 45, 90 and 180 degrees, then the eyes in the close-up.
