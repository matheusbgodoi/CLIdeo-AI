"""Measurements retain candidates and uncertainty, not semantic scene claims."""
from pathlib import Path

import cv2
import numpy as np

from .media import dump, frames, image, sheet


def events(media, roi=None, threshold=0.06):
    pictures, changes, previous = [], [], None
    for _, picture in frames(media, roi, 160):
        changes.append(float(cv2.absdiff(picture, previous).mean()) / 255 if previous is not None else 0.0)
        pictures.append(cv2.resize(picture, (48, 48), interpolation=cv2.INTER_AREA))
        previous = picture
    candidates = []
    for i in range(1, len(changes)):
        around = changes[max(1, i - 8):i - 1] + changes[i + 2:i + 9]
        floor = max(0.003, float(np.median(around)) if around else 0)
        if changes[i] >= threshold and changes[i] >= 4 * floor:
            candidates.append(i)
    found, consumed = [], set()
    for i in candidates:
        if i in consumed:
            continue
        returned = next((j for j in candidates if i < j <= i + 2 and
                         float(cv2.absdiff(pictures[j], pictures[i - 1]).mean()) / 255 < threshold / 3), None)
        if returned is not None:
            consumed.add(returned)
        found.append({'frame': i, 'time': media['timestamps'][i], 'kind': 'flash' if returned else 'cut-candidate',
                      'endFrame': returned or i + 1, 'change': changes[i]})
    return {'media': media, 'roi': roi, 'events': found, 'changes': changes,
            'method': {'side': 160, 'threshold': threshold, 'localRatio': 4,
                       'limits': 'Pixel-change candidates; motion, lighting and captions can resemble edits. Inspect strips.'}}


def frame_strip(media, out, start, end, roi=None):
    if start < 0 or end <= start or end > media['frames']:
        raise ValueError('Frame range must be within video, end exclusive')
    if end - start > 240:
        raise ValueError('Inspect at most 240 consecutive frames per strip; split the window')
    out = Path(out)
    out.mkdir(parents=True, exist_ok=False)
    tiles, records = [], []
    for i, pic in frames(media, roi, indices=range(start, end)):
        file = f'frame-{i:08d}.png'
        image(out / file, pic)
        ratio = min(1, 320 / max(pic.shape[:2]))
        size = (max(1, round(pic.shape[1] * ratio)), max(1, round(pic.shape[0] * ratio)))
        tiles.append(cv2.resize(pic, size))
        records.append({'frame': i, 'time': media['timestamps'][i], 'file': file})
    sheet(out / 'sheet.png', tiles, [f"f={r['frame']} t={r['time']:.6f}" for r in records])
    dump(out / 'frames.json', {'media': media, 'roi': roi, 'frames': records})


def ink(media, index, roi):
    if index < 0 or index >= media['frames']:
        raise ValueError('Frame outside video')
    picture = next(frames(media, roi, indices=[index]))[1].astype(np.float32)
    border = np.concatenate([picture[0], picture[-1], picture[:, 0], picture[:, -1]])
    background = np.median(border, axis=0)
    mask = np.max(np.abs(picture - background), axis=2) > 32
    ys, xs = np.where(mask)
    if not len(xs):
        return {'bounds': None, 'share': 0, 'lines': [], 'frame': index, 'roi': roi}
    x, y, _, _ = roi
    rows = np.where(mask.any(axis=1))[0]
    groups = np.split(rows, np.where(np.diff(rows) > 1)[0] + 1)
    return {'frame': index, 'roi': roi,
            'bounds': [int(xs.min()) + x, int(ys.min()) + y, int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)],
            'share': float(mask.mean()),
            'lines': [{'y': int(g[0]) + y, 'height': int(g[-1] - g[0] + 1)} for g in groups],
            'background': [int(v) for v in background],
            'method': 'Foreground differs >32/255 from median border; valid for flat contrasting backgrounds, not semantic OCR.'}


def extract(media, destination, start, end, roi):
    """Freeze a replaceable sub-asset from native frame boundaries, muted."""
    import subprocess
    from .media import digest
    if start < 0 or end <= start or end > media['frames']:
        raise ValueError('Frame range outside source')
    if not media['constantFrameRate']:
        raise ValueError('Variable frame rate: normalize a copy first')
    destination = Path(destination).resolve()
    if destination.exists() or Path(str(destination) + '.source.json').exists():
        raise ValueError('Extract destination or provenance sidecar already exists')
    x, y, w, h = roi
    if w % 2 or h % 2:
        raise ValueError('Video crop dimensions must be even for yuv420p')
    destination.parent.mkdir(parents=True, exist_ok=True)
    filters = f'trim=start_frame={start}:end_frame={end},setpts=PTS-STARTPTS,crop={w}:{h}:{x}:{y}:exact=1'
    subprocess.run(['ffmpeg', '-v', 'error', '-n', '-i', media['path'], '-vf', filters, '-an',
                    '-r', media['fps'], '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', str(destination)], check=True)
    dump(str(destination) + '.source.json', {'source': media['path'], 'sourceSha256': digest(media['path']),
         'startFrame': start, 'endFrame': end, 'roi': roi, 'editable': 'replaceable-media', 'muted': True})
