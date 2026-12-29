# Blender 3D b-roll examples

How to make one: [`references/blender-broll.md`](../../references/blender-broll.md).

| File | What |
|---|---|
| `starter.py` | Minimal scene following the contract: a block enters with ease and whizz, holds and turns; the approved lights and render settings. Copy it to start a new scene. |
| `clash.py` | Which parts pass through each other, on any frames of a scene (BVH triangle overlap). Exit code 1 on an undeclared overlap. |
| `finish.py` | Lens glow for a transparent render: the halo of an LED reaches the alpha too, so it lies over the footage. |
| `flicker.py` | One-frame render faults in a finished film (a part or a texture that failed to load). Exit code 1 when a frame is suspect. |
| `servidor-ia-local/pcbuild.py` | **"Meu servidor de IA local"**, second edition (2026-12-28): a real gaming PC, part by part. |
| `servidor-ia-local/trinity_pcb.json` | The graphics card's circuit board as measurements (hundredths of a millimetre): 1,146 chip parts, 987 pads, 271 copper dots, the printed outlines, 240 track pieces and 14 PCIe pairs. The scene reads it from its own folder. |
| `servidor-ia-local/sfx-cues.json`, `mix_sfx.py` | Its sound: the 15 ElevenLabs prompts, and the script that places them on the picture and mixes them. |

## "Meu servidor de IA local" (22 s, 660 frames at 30 fps)

| Frames | Beat |
|---|---|
| 1–42 | A ZOTAC RTX 3090 Trinity flies in below the speaker's chin |
| 60–110 | Exploded view, one layer after the other: fans, shroud, heatsink with six heat pipes, circuit board, backplate |
| 120–210 | Close-up of the GA102 die and its GDDR6X, a strip light slides over them and current runs through the copper: the "24 GB de VRAM" label sits here in the reel |
| 214–236 | It closes again |
| 238–308 | The studio dims and the card lights as the real one does: the side bar and the backplate emblem sweep yellow, then run an RGB wave; its fans spin up and draw air; the card leaves |
| 276–356 | TUF Gaming A620M-Plus board; Ryzen 7 7800X3D into the socket, the steel frame swings down and the lever locks it; the NVMe drive goes in at an angle and is pressed flat, then its screw; two sticks of FURY Beast RGB |
| 364–410 | Thermal paste on the processor, pressed flat by the pump |
| 308–372 | An EVGA SuperNOVA 1000 G6 shows its label and goes to its place behind the tray |
| 368–416 | The cables, each to its own header: 24-pin, 8-pin CPU, two ARGB, USB 3, USB-C, front audio, case fans, front USB, front panel |
| 379–447 | Two PCYES Sangue Frio 120 mm ARGB fans on the side mounts of the tray, DeepCool LE360 with its tubes, the card into the PCIe slot and its two 8-pin plugs, then four more fans: three on the floor, one at the back |
| 426–474 | The dual-chamber aquarium case closes: back, floor, top, door, front column, two smoked glass walls |
| 480–522 | The power button is pressed; a surge runs along the cables and the tracks of the board, sparks jump, the LEDs fill from the first to the last, the fans start |
| 530–632 | A 360° turn, with the back panel, the supply's grille and its copper coil |

The board of the graphics card is measured on a straight-on teardown photo of the same card (TechPowerUp's review): parts
down to the smallest resistor, print and visible tracks. Its hidden side and inner layers are not. The small parts of the motherboard are
placed freely, and the case is an original design in the style of an aquarium case, not a product.

Every part is modelled in the script, measured on photos and manuals: no downloaded model, and no photo is used as a
texture. The circuit boards, solder mask, silkscreen, copper tracks and labels are drawn by the script. The brand marks are vector contours,
there only to identify the parts; they are trademarks of their owners, who did not take part in this. The HDRI is
Poly Haven's `studio_small_09` (CC0), downloaded by `clideo blender render`.

```bash
clideo blender render pcbuild.py prev/ --preview --frames 45,108,178,340,396,500,540   # stills to check
blender -b prev/.job/pcbuild-preview.blend --python ../clash.py -- 300-478:4           # nothing passes through anything
clideo blender render pcbuild.py frames/                                               # the full render
~/.cache/clideo/venv/bin/python ../finish.py frames/ glow/                             # the CLIdeo venv has NumPy and OpenCV
clideo sfx gen --cues sfx-cues.json --out-dir sfx/ --dry-run                            # then without --dry-run: paid, ElevenLabs credits
uv run --with numpy --with scipy --with soundfile --with pyloudnorm python mix_sfx.py sfx/ sfx.wav
clideo blender encode glow/ overlay.mov --audio sfx.wav                         # transparent master (add --premultiplied for a Mac editor)
clideo blender comp take.mp4 overlay.mov comp.mov --at 3 --audio sfx.wav        # over the take
clideo finalize comp.mov final.mp4
```

The generated sounds are not in the repository: a new generation differs from the one in the film, so listen and set the
levels again. `../flicker.py overlay.mov` checks the finished master.
