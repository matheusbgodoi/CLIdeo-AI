"""One-frame render faults, sudden arrivals and empty frames: python flicker.py VIDEO [--top 20]. Exit code 1 when a
frame is suspect.

A frame whose parts or textures failed to load is unlike both neighbours while the neighbours are alike. Motion moves
pixels but hardly changes how many there are of each tone, so position is ignored: histograms of tone, edges and colour.
Run it on the transparent master: over a backdrop it misses small faults and may name a fast wipe. Look at every suspect.
Needs ffmpeg, NumPy and OpenCV. Render a suspect frame again in its own process with persistent data off."""
import argparse, subprocess, sys
import cv2, numpy as np
p = argparse.ArgumentParser(); p.add_argument('video'); p.add_argument('--top', type=int, default=20); p.add_argument('--threshold', type=float, default=0.38); o = p.parse_args(); W, H = 540, 960
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', o.video, '-vf', f'scale={W}:{H}:flags=area,format=rgba', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, check=True).stdout
V = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 4); n = len(V)
def stats(m):
    a = m[..., 3] > 128; g = cv2.cvtColor(m[..., :3], cv2.COLOR_RGB2GRAY); e = np.log1p(np.abs(cv2.Laplacian(g.astype(np.float32), cv2.CV_32F))); k = max(a.sum(), 2000)
    return np.concatenate([np.cumsum(np.histogram(v[a], 32, r)[0] / k) for v, r in ((g, (0, 256)), (e, (0, 6)), (m[..., 0].astype(int) - m[..., 2], (-128, 128)))])
S = np.array([stats(m) for m in V]); d = lambda a, b: np.abs(S[a] - S[b]).sum(); step = np.array([0] + [d(i, i - 1) for i in range(1, n)]); R = []
for i in range(1, n - 1): R.append(((min(step[i], step[i + 1]) - .8 * d(i - 1, i + 1)) / (np.median(step[max(1, i - 6):i + 7]) + .05), i + 1))
R.sort(reverse=True); bad = sorted(i for s, i in R if s > o.threshold); print(f'{n} frames; highest:', ' '.join(f'{i}:{s:.2f}' for s, i in R[:o.top])); 
X = V[:, ::4, ::4].astype(np.float32) / 255; full = X[..., 3].min() > .99; A = X[..., 3]; P = X[..., :3] * A[..., None]
move = np.array([0] + [np.abs(P[i] - P[i - 1]).mean() + np.abs(A[i] - A[i - 1]).mean() for i in range(1, n)]); near = np.array([np.median(move[max(0, i - 4):i + 5]) for i in range(n)])
print('ARRIVALS (each must be a cut or a part flying in):', [i + 1 for i in range(1, n) if move[i] > 2.2 * near[i] + .003] or 'none')
gone = [] if full else [i for i in range(n) if A[i].max() < .02]; seen = [i for i in range(n) if i not in set(gone)]
print('EMPTY between beats:', [i + 1 for i in gone if seen and seen[0] < i < seen[-1]] or 'none')
print('SUSPECT', bad if bad else 'none'); sys.exit(1 if bad else 0)
