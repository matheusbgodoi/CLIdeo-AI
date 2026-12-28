"""The camera of an approved picture, and how to seat separate meshes under it without changing what it shows.

Units: 100 picture pixels are one unit at the subject. X right, Y away from the lens, Z up. The lens looks along +Y.
"""

import numpy as np


class ArtCamera:
    def __init__(self, center, side, fov):
        """center and side: the square crop, in pixels, that the mesh was generated from. fov: degrees across that side."""
        self.center, self.tan = np.array(center, float), np.tan(np.radians(fov / 2))
        self.focal = side * 0.5 / self.tan
        self.distance = side / 100 * 0.5 / self.tan
        self.eye = np.array([0, -self.distance, 0])

    def project(self, points):
        """Pixels and depth of world points."""
        depth = points[:, 1] + self.distance
        x = self.center[0] + points[:, 0] / depth * self.focal
        return np.stack([x, self.center[1] - points[:, 2] / depth * self.focal], 1), depth

    def at(self, pixels, depth):
        """World points at a depth behind pixels. Sliding a point along its depth never moves it in the picture."""
        pixels, depth = np.asarray(pixels, float), np.asarray(depth, float)
        ray = np.stack([(pixels[:, 0] - self.center[0]) / self.focal, np.ones(len(pixels)), (self.center[1] - pixels[:, 1]) / self.focal], 1)
        return self.eye + ray * depth[:, None]

    def nearest(self, points, size, grow=2):
        """Depth picture of the front surface, inf where nothing was hit."""
        pixels, depth = self.project(points)
        i = np.rint(pixels).astype(int)
        inside = ((i >= 0) & (i < size)).all(1) & (depth > 0)
        out = np.full((size, size), np.inf)
        np.minimum.at(out, (i[inside, 1], i[inside, 0]), depth[inside])
        for _ in range(grow):  # close the holes between vertices
            p = np.pad(out, 1, constant_values=np.inf)
            out = np.minimum.reduce([p[1:-1, 1:-1], p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]])
        return out


def seat(camera, loose, fixed, size, where=None, rounds=10):
    """Slide `loose` along the lens rays until its bare skin meets `fixed`. Returns the moved points and the residual.

    Two meshes generated from one picture agree in the picture and still stand at different depths: hair then floats in
    front of the forehead and only a side view shows it. `where` marks pixels both meshes show, such as cheeks and nose.
    """
    a, b = camera.nearest(loose, size), camera.nearest(fixed, size)
    use = np.isfinite(a) & np.isfinite(b)
    if where is not None:
        use &= where
    if use.sum() < 50:
        raise ValueError("Too few pixels show both meshes")
    y, x = np.nonzero(use)
    middle, reach = np.array([x.mean(), y.mean()]), max(np.ptp(x), np.ptp(y), 1) / 2
    gap = (b - a)[use]

    def terms(pixels):
        u, v = np.clip((pixels - middle) / reach, -1.4, 1.4).T
        return np.stack([np.ones(len(u)), u, v, u * u, u * v, v * v], 1)

    m, w = terms(np.stack([x, y], 1).astype(float)), np.ones(len(gap))
    spread = max(np.median(np.abs(gap - np.median(gap))), 1e-6)
    for _ in range(rounds):
        k = np.linalg.solve(m.T @ (m * w[:, None]) + np.eye(6) * 1e-5 * len(gap), m.T @ (w * gap))
        w = 1 / (1 + ((gap - m @ k) / spread) ** 2)
    pixels, depth = camera.project(loose)
    return camera.at(pixels, depth + terms(pixels) @ k), float(np.median(np.abs(gap - m @ k)))
