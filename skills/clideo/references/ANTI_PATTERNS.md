# Anti-patterns · found in tests, cheap to avoid

| Do not | Because | Do |
|---|---|---|
| Scatter grass, then animate it | Every copy becomes its own problem | Animate 3 or 4 blades, then scatter linked copies |
| Give blades their own green | The field reads as 3D clutter | Reuse the ground's painted material in world coordinates |
| Plug a Voronoi Position straight into Normal on a moving object | It is object space: the light turns with the prop | Vector Transform, Normal, Object to World |
| Use Object coordinates or Object Space normals on a deforming mesh | Paint swims, light stays behind | Rest attributes and UVs, or `--for-animation` |
| Leave the outline shell visible to shadow rays in Cycles | The hull shadows the model black | Light Path Is Shadow Ray → Transparent |
| Render Shader to RGB looks in Cycles or through AgX | The node is EEVEE only and AgX shifts the palette | EEVEE + Standard, then composite with alpha |
| Let the cornea cast shadows, or model it inside out | Dark iris, black wedges | `visible_shadow = False`, faces outward |
| Key new shape keys without looking at their value | 5.2 creates them at 1 | Set 0, then key |
| Call `read_factory_settings` in a script | 5.2 turns extensions off and deletes their Python packages from the user's profile | `read_homefile(use_empty=True, use_factory_startup=True)` and a separate `BLENDER_USER_RESOURCES` |
| Unlink an object from all of its collections | Light Linking receivers are collections too | Unlink only from collections in the scene |
| Bind Surface Deform to a proxy with n-gon caps | The bind fails with only a log warning | Triangles and quads, then check `is_bound` |
| Redraw boil or noise on every frame | Flicker | Hold 2 or 3 frames |
| Cut a character's hair out of a generated mesh | Strands start in the air, the scalp shows through, sheets end in straight cuts | Grow it from the scalp in one flow, then run `clideo style hair-check` |
| Simulate with a gravity guessed by eye | Hair and earrings float | Work out how many scene units make a metre and pass `--metre` |
