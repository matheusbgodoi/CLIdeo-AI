"""Seamless paint: brush strokes stamped on a torus with NumPy (bundled with Blender). Original, seeded."""

import numpy as np


def stroke(rng, length, width, angle):
    """Coverage and bristle height of one dry brush mark, in a patch around its centre."""
    half = int(np.ceil(np.hypot(length, width) / 2)) + 2
    y, x = np.mgrid[-half : half + 1, -half : half + 1].astype(np.float32)
    u = (x * np.cos(angle) + y * np.sin(angle)) / (length / 2)
    v = (-x * np.sin(angle) + y * np.cos(angle)) / (width / 2)
    v += rng.uniform(-0.18, 0.18) * u * u  # a slight wrist arc
    lanes = 24
    bristle = np.convolve(rng.random(lanes + 4), [0.25, 0.5, 0.25], "same").astype(np.float32)
    lane = np.clip((v + 1) / 2 * (lanes - 1), 0, lanes - 1)
    low = lane.astype(int)
    hair = bristle[low] * (1 - lane + low) + bristle[np.minimum(low + 1, lanes)] * (lane - low)
    reach = 1 - 0.36 * hair  # each hair lifts off at its own point
    ends = np.clip((reach - np.abs(u)) * length / 7, 0, 1)
    sides = np.clip((0.96 - np.abs(v)) * width / 5, 0, 1)
    ridge = np.exp(-((np.abs(v) - 0.84) ** 2) / 0.012) * 0.3  # paint pushed to the edges
    return ends * sides, hair * 0.7 + ridge, half


def _wrapped(cx, cy, half, size):
    r = np.arange(-half, half + 1)
    return np.ix_((cy + r) % size, (cx + r) % size)


def tile(size=1024, seed=7, count=2600, scale=1.0):
    """Return (diffuse, normal) float images in 0..1, row 0 at the bottom, both tileable."""
    rng = np.random.default_rng(seed)
    height = np.full((size, size), 0.5, np.float32)
    tone = np.full((size, size), 0.5, np.float32)
    for _ in range(count):
        length = rng.uniform(0.12, 0.24) * size * scale
        width = length * rng.uniform(0.16, 0.3)
        cover, relief, half = stroke(rng, length, width, rng.normal(0.5, 0.55))
        at = _wrapped(rng.integers(size), rng.integers(size), half, size)
        height[at] += cover * (relief + rng.uniform(0, 0.25) - height[at])
        tone[at] += cover * (rng.uniform(0.22, 0.95) * (0.82 + 0.18 * relief) - tone[at])
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * size / 480
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * size / 480
    normal = np.dstack([-dx, -dy, np.ones_like(dx)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    return np.repeat(tone[..., None], 3, 2), normal * 0.5 + 0.5


def seam(image):
    """Largest step across the wrap, relative to the 99.9th percentile step inside. About 1 or less is seamless."""
    inside = np.percentile(np.abs(np.diff(image, axis=0)), 99.9)
    edge = max(np.percentile(np.abs(image[0] - image[-1]), 99.9), np.percentile(np.abs(image[:, 0] - image[:, -1]), 99.9))
    return float(edge / max(inside, 1e-6))


def paint_over(normal, islands, color=None, seed=11, density=1.0, size=0.055, jitter=0.05, layers=3):
    """Restate a baked map as overlapping strokes.

    Each mark takes the map's value under its centre, so a curve becomes flat brushed planes. The same marks go over
    the base colour. `islands` holds a UV island number per pixel, -1 outside: a stroke never crosses into a neighbour.
    """
    rng = np.random.default_rng(seed)
    h, w = normal.shape[:2]
    inside = np.argwhere(islands >= 0)
    if not len(inside):
        raise ValueError("The object has no UV area to paint")
    out = normal.copy()
    paint = None if color is None else color.copy()
    base = max(6.0, size * min(h, w))
    marks = 0
    for layer in range(layers):
        length = base * (1.7 - 0.5 * layer)  # large block-in first, small accents last
        count = int(density * len(inside) / (length * length * 0.13) * (1.0 if layer < 2 else 0.45))
        for cy, cx in inside[rng.integers(len(inside), size=count)]:
            # follow the form: across the direction in which the normal turns
            y0, y1, x0, x1 = max(cy - 3, 0), min(cy + 3, h - 1), max(cx - 3, 0), min(cx + 3, w - 1)
            gx, gy = normal[cy, x1] - normal[cy, x0], normal[y1, cx] - normal[y0, cx]
            axis = np.argmax(np.abs(gx) + np.abs(gy))
            angle = np.arctan2(gy[axis], gx[axis]) + np.pi / 2 + rng.normal(0, 0.45)
            cover, relief, half = stroke(rng, length * rng.uniform(0.75, 1.3), length * rng.uniform(0.24, 0.42), angle)
            ys, xs = slice(max(cy - half, 0), min(cy + half + 1, h)), slice(max(cx - half, 0), min(cx + half + 1, w))
            patch = cover[ys.start - cy + half : ys.stop - cy + half, xs.start - cx + half : xs.stop - cx + half, None]
            patch = patch * (islands[ys, xs] == islands[cy, cx])[..., None]
            out[ys, xs] += patch * (normal[cy, cx] - out[ys, xs])
            if paint is not None:
                shade = 1 + rng.normal(0, jitter) + 0.1 * (relief[ys.start - cy + half : ys.stop - cy + half, xs.start - cx + half : xs.stop - cx + half, None] - 0.4)
                tint = np.clip(color[cy, cx] * (1 + rng.normal(0, jitter * 0.6, 3)), 0, 1)
                paint[ys, xs] += patch * (np.clip(tint * shade, 0, 1) - paint[ys, xs])
            marks += 1
    return out, paint, marks


def to_image(bpy, name, pixels, path=None, data=False):
    """Numpy RGB (row 0 at the bottom) to a Blender image, saved as PNG when a path is given."""
    h, w = pixels.shape[:2]
    image = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    image.colorspace_settings.name = "Non-Color" if data else "sRGB"
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = np.clip(pixels, 0, 1)
    image.pixels.foreach_set(rgba.ravel())
    image.update()
    if path:
        image.filepath_raw, image.file_format = str(path), "PNG"
        image.save()
    else:
        image.pack()
    return image


if __name__ == "__main__":
    import sys
    from pathlib import Path
    from PIL import Image

    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=False)
    for name, pixels in zip(("brush_diffuse", "brush_normal"), tile(int(sys.argv[2]) if len(sys.argv) > 2 else 1024)):
        Image.fromarray((np.clip(pixels[::-1], 0, 1) * 255 + 0.5).astype("uint8")).save(folder / f"{name}.png", optimize=True)
        print(folder / f"{name}.png", "seam", round(seam(pixels), 3))
