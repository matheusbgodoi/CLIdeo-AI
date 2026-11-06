"""Native-frame media access; no browser, resampling or source writes."""
import hashlib
import json
import subprocess
import tempfile
from fractions import Fraction
from pathlib import Path

import cv2
import numpy as np


def command(args, binary=False):
    result = subprocess.run(args, capture_output=True, check=True)
    return result.stdout if binary else result.stdout.decode()


def dump(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(data, indent=2, allow_nan=False) + '\n'
    with path.open('x') as output:
        output.write(content)


def digest(path):
    with open(path, 'rb') as source:
        result = hashlib.sha256()
        for block in iter(lambda: source.read(1024 * 1024), b''):
            result.update(block)
        return result.hexdigest()


def probe(path):
    path = str(Path(path).resolve(strict=True))
    info = json.loads(command(['ffprobe', '-v', 'error', '-show_streams', '-of', 'json', path]))
    video = next((s for s in info['streams'] if s['codec_type'] == 'video'), None)
    if not video:
        raise ValueError('Input has no video stream')
    rate = Fraction(video.get('avg_frame_rate', '0/1'))
    if rate <= 0:
        rate = Fraction(video['r_frame_rate'])
    if rate <= 0:
        raise ValueError('Input has no valid frame rate')
    timing = json.loads(command(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_frames',
                                 '-show_entries', 'frame=best_effort_timestamp_time', '-of', 'json', path]))
    pts = [float(f['best_effort_timestamp_time']) for f in timing['frames']]
    if not pts:
        raise ValueError('Input has no decoded video frames')
    relative = [t - pts[0] for t in pts]
    interval = float(1 / rate)
    constant = all(abs(t - i * interval) < max(0.0001, interval * 0.02) for i, t in enumerate(relative))
    width, height = video['width'], video['height']
    rotation = next((int(x['rotation']) for x in video.get('side_data_list', []) if 'rotation' in x), 0)
    if abs(rotation) % 180 == 90:
        width, height = height, width
    return {'path': path, 'width': width, 'height': height, 'fps': f'{rate.numerator}/{rate.denominator}',
            'frames': len(pts), 'duration': float(Fraction(len(pts), 1) / rate),
            'timestamps': relative, 'startTime': pts[0], 'constantFrameRate': constant,
            'hasAudio': any(s['codec_type'] == 'audio' for s in info['streams'])}


def roi_value(text, media):
    values = [0, 0, media['width'], media['height']] if text is None else [int(x) for x in text.split(',')]
    if len(values) != 4:
        raise ValueError('ROI must be x,y,width,height')
    x, y, w, h = values
    if x < 0 or y < 0 or w <= 0 or h <= 0 or x + w > media['width'] or y + h > media['height']:
        raise ValueError('ROI is outside the displayed video bounds')
    return values


def frames(media, roi=None, side=None, indices=None):
    """Decode in presentation order; optional selection uses native indexes (end exclusive)."""
    width, height = media['width'], media['height']
    filters = []
    if indices is not None:
        indices = sorted(set(indices))
        if not indices:
            return
        if indices[0] < 0 or indices[-1] >= media['frames']:
            raise ValueError('Frame range outside video')
        filters.append("select='" + '+'.join(f'eq(n,{i})' for i in indices) + "'")
    if roi:
        x, y, width, height = roi
        filters.append(f'crop={width}:{height}:{x}:{y}:exact=1')
    if side:
        scale = min(1, side / max(width, height))
        width, height = max(1, round(width * scale)), max(1, round(height * scale))
        filters.append(f'scale={width}:{height}:flags=area')
    args = ['ffmpeg', '-v', 'error', '-i', media['path'], '-map', '0:v:0', '-an', '-sn']
    if filters:
        args += ['-vf', ','.join(filters)]
    args += ['-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']
    with tempfile.TemporaryFile() as errors:
        proc = subprocess.Popen(args, stdout=subprocess.PIPE, stderr=errors)
        count = 0
        try:
            while True:
                raw = proc.stdout.read(width * height * 3)
                if not raw:
                    break
                if len(raw) != width * height * 3:
                    raise ValueError('Truncated decoded frame')
                index = indices[count] if indices is not None else count
                yield index, np.frombuffer(raw, np.uint8).reshape(height, width, 3)
                count += 1
            if proc.wait() != 0:
                errors.seek(0)
                raise ValueError(errors.read().decode())
            expected = len(indices) if indices is not None else media['frames']
            if count != expected:
                raise ValueError(f'Decoder returned {count} frames; expected {expected}')
        finally:
            proc.stdout.close()
            if proc.poll() is None:
                proc.kill()
            proc.wait()


def image(path, rgb):
    if not cv2.imwrite(str(path), cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)):
        raise ValueError(f'Cannot write image: {path}')


def sheet(path, tiles, labels, columns=4):
    if not tiles:
        return
    width = 320
    height = max(1, round(tiles[0].shape[0] * width / tiles[0].shape[1]))
    canvas = np.full((((len(tiles) + columns - 1) // columns) * (height + 28), columns * width, 3), 245, np.uint8)
    for i, (tile, label) in enumerate(zip(tiles, labels)):
        x, y = (i % columns) * width, (i // columns) * (height + 28)
        canvas[y:y + height, x:x + width] = cv2.resize(tile, (width, height), interpolation=cv2.INTER_AREA)
        cv2.putText(canvas, label, (x + 5, y + height + 19), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (10, 10, 10), 1)
    image(path, canvas)
