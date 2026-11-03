# Blender 3D b-roll examples

How to make one: [`references/blender-broll.md`](../../references/blender-broll.md).

| File | What |
|---|---|
| `starter.py` | Minimal scene following the contract: a block enters with ease and whizz, holds and turns; the approved lights and render settings. Copy it to start a new scene. |
| `servidor-ia-local/pcbuild.py` | **"Meu servidor de IA local"** — the approved example (2026-11-03). |
| `servidor-ia-local/audio-plan.json` | Its sound: SFX from the user's library on the picture events (`clideo mix`). |

## "Meu servidor de IA local" (18 s, 540 frames at 30 fps)

| Frames | Beat |
|---|---|
| 1–40 | An RTX 3090 (three-fan, 318×120×58 mm) flies in below the speaker's chin |
| 62–100 | Exploded view: backplate, PCB, heatsink with copper heatpipes, shroud, fans |
| 120–205 | The heatsink, shroud and fans leave the frame; the camera closes on the GA102 die and its 12 GDDR6X chips (f/2.8), a light sweeps across them — the "24 GB de VRAM" label sits here in the reel |
| 200–228 | It closes again |
| 260–305 | Fans spin up, the light bar comes on; the card leaves |
| 300–420 | The build assembles, each part on its beat: mATX motherboard, CPU into the socket, two DDR5 sticks, a 360 mm AIO (pump and radiator with three ARGB fans), the PSU, the 3090 into the PCIe slot, four case fans, the aquarium case around it |
| 425 | Power on: ARGB fans and LED strip |
| 440–510 | A 360° turn |

All parts are procedural (no brand marks), at their real dimensions; the HDRI is Poly Haven's `studio_small_09` (CC0), downloaded by `clideo blender render`.

```bash
clideo blender render pcbuild.py prev/ --preview --frames 20,60,175,275,380,440,530   # stills to check
clideo blender render pcbuild.py frames/                                              # 35 min on an RTX 3090
clideo blender encode frames/ overlay.mov --audio sfx.wav                             # transparent master
clideo blender comp take.mp4 overlay.mov comp.mov --at 3 --audio sfx.wav             # over the take
clideo finalize comp.mov final.mp4
```

`sfx.wav` comes from `clideo mix audio-plan.json sfx.wav` (the plan's `sfx` ids are entries of the user's own catalogue, sfx.md).
