"""Encode a finished sRGB picture as S-Log3 / S-Gamut3.Cine with Sony's published formula: slog3.py IN.png OUT.png (16 bit)"""
import sys

import cv2
import numpy as np

a = cv2.imread(sys.argv[1], cv2.IMREAD_COLOR)[..., ::-1] / 255
linear = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
to_xyz = np.array([[.4123908, .3575843, .1804808], [.2126390, .7151687, .0721923], [.0193308, .1191948, .9505322]])
primaries, white = np.array([[.766, .275], [.225, .800], [.089, -.087]]), np.array([.3127, .3290])
gamut = np.stack([primaries[:, 0] / primaries[:, 1], np.ones(3), (1 - primaries.sum(1)) / primaries[:, 1]])
gamut = gamut * np.linalg.solve(gamut, [white[0] / white[1], 1, (1 - white.sum()) / white[1]])
light = np.clip(linear @ (np.linalg.inv(gamut) @ to_xyz).T, 0, None)
log = np.where(light >= .01125, (420 + np.log10((light + .01) / .19) * 261.5) / 1023, (light * (171.2102946929 - 95) / .01125 + 95) / 1023)
cv2.imwrite(sys.argv[2], (np.clip(log, 0, 1) * 65535).astype("uint16")[..., ::-1])
