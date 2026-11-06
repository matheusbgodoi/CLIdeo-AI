"""Browser-free editable layer renderer; Pillow frames encoded and muxed by FFmpeg."""
import json
import math
import subprocess
import tempfile
from fractions import Fraction
from pathlib import Path

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFont

from .media import digest, frames, image, probe

PROPERTIES = ('x', 'y', 'width', 'height', 'opacity', 'rotation')


def load_project(directory):
    root = Path(directory).resolve(strict=True)
    project = json.loads((root / 'project.json').read_text())
    if project.get('schemaVersion') != 1:
        raise ValueError('Unsupported project schemaVersion')
    media = project['media']
    actual = probe(media['path'])
    if digest(media['path']) != project['referenceSha256']:
        raise ValueError('Reference hash changed; restore the original or start a new project')
    if any(actual[k] != media[k] for k in ('width', 'height', 'fps', 'frames')) or not actual['constantFrameRate']:
        raise ValueError('Project media timing/geometry must match the original CFR reference')
    project['media'] = actual
    media = actual
    if project.get('audio') not in ('reference', 'none'):
        raise ValueError('audio must be reference or none')
    ids, cursor = set(), 0
    for shot in project['shots']:
        if shot['startFrame'] != cursor or not isinstance(shot['endFrame'], int) or shot['endFrame'] <= cursor:
            raise ValueError('Shots must cover consecutive positive native-frame ranges')
        cursor = shot['endFrame']
        if shot['status'] != 'rebuilt':
            raise ValueError(f"Shot {shot['id']} is pending; author and review its layers first")
        ImageColor.getrgb(shot['background'])
        for layer in shot['layers']:
            if not layer.get('id') or layer['id'] in ids:
                raise ValueError('Layer IDs must be nonempty and unique')
            ids.add(layer['id'])
            if layer.get('type') not in ('rect', 'ellipse', 'text', 'image', 'video'):
                raise ValueError(f"Unsupported layer type: {layer.get('type')}")
            duration = shot['endFrame'] - shot['startFrame']
            start, end = layer.get('startFrame', 0), layer.get('endFrame', duration)
            if not isinstance(start, int) or not isinstance(end, int) or not 0 <= start < end <= duration:
                raise ValueError('Layer timing must be a positive range within its shot')
            for key in PROPERTIES:
                if key in layer and (not isinstance(layer[key], (int, float)) or not math.isfinite(layer[key])):
                    raise ValueError(f'Layer {key} must be finite')
            if not 0 <= layer.get('opacity', 1) <= 1:
                raise ValueError('Layer opacity must be between 0 and 1')
            if layer.get('width', 1) <= 0 or layer.get('height', 1) <= 0:
                raise ValueError('Layer width/height must be positive')
            last = -1
            for key in layer.get('keyframes', []):
                if not isinstance(key['frame'], int) or not last < key['frame'] < end - start:
                    raise ValueError('Keyframes must have increasing local frame indexes inside the layer')
                last = key['frame']
                if key.get('ease', 'linear') not in ('linear', 'ease-in', 'ease-out', 'ease-in-out', 'step'):
                    raise ValueError('Unknown keyframe easing')
                for prop in key:
                    if prop not in (*PROPERTIES, 'frame', 'ease'):
                        raise ValueError(f'Unknown animated property: {prop}')
                    if prop in PROPERTIES and (not isinstance(key[prop], (int, float)) or not math.isfinite(key[prop])):
                        raise ValueError('Animated values must be finite')
                    if prop == 'opacity' and not 0 <= key[prop] <= 1:
                        raise ValueError('Animated opacity outside 0..1')
                    if prop in ('width', 'height') and key[prop] <= 0:
                        raise ValueError('Animated dimensions must be positive')
            if layer['type'] == 'text':
                font = (root / layer['font']).resolve(strict=True)
                ImageFont.truetype(str(font), layer.get('fontSize', 48))
            if layer['type'] in ('image', 'video'):
                asset = (root / layer['src']).resolve(strict=True)
                reference_derived = digest(asset) == project['referenceSha256']
                if reference_derived and not layer.get('sourceBox'):
                    raise ValueError('Full-frame reference passthrough is not a reconstruction; rebuild layers or crop a sub-asset')
                provenance = Path(str(asset) + '.source.json')
                if provenance.exists():
                    origin = json.loads(provenance.read_text())
                    original_box = [0, 0, media['width'], media['height']]
                    reference_derived = reference_derived or (origin.get('sourceSha256') == project['referenceSha256'] and origin.get('roi') == original_box)
                    if reference_derived and not layer.get('sourceBox'):
                        raise ValueError('Full-frame reference-derived extraction is passthrough; rebuild layers or use a genuine sub-asset')
                if layer['type'] == 'video':
                    asset_info = probe(asset)
                    if not asset_info['constantFrameRate']:
                        raise ValueError('Variable frame rate video layer: normalize a copy to CFR before reconstruction')
                    source_start = layer.get('sourceStartFrame', 0)
                    rate = layer.get('playbackRate', 1)
                    if not isinstance(source_start, int) or source_start < 0 or not isinstance(rate, (int, float)) or not math.isfinite(rate) or rate <= 0:
                        raise ValueError('Video sourceStartFrame/playbackRate must be nonnegative frame / positive rate')
                    last_frame = source_start + math.floor((end - start - 1) * rate * float(Fraction(asset_info['fps']) / Fraction(media['fps'])))
                    if last_frame >= asset_info['frames']:
                        raise ValueError('Video asset ends before its layer; trim the layer or explicitly retime it')
                else:
                    with Image.open(asset) as picture:
                        asset_info = {'width': picture.width, 'height': picture.height}
                if 'sourceBox' in layer:
                    x, y, w, h = layer['sourceBox']
                    if any(not isinstance(v, int) for v in (x, y, w, h)) or x < 0 or y < 0 or w <= 0 or h <= 0 or x+w > asset_info['width'] or y+h > asset_info['height']:
                        raise ValueError('sourceBox must be an in-bounds pixel region')
                    if reference_derived and w == asset_info['width'] and h == asset_info['height']:
                        raise ValueError('Full-frame reference sourceBox is still passthrough')
    if cursor != media['frames']:
        raise ValueError('Shots must cover the complete reference picture')
    return root, project


def state(layer, frame):
    current = {key: layer.get(key, 1 if key == 'opacity' else 0) for key in PROPERTIES}
    for prop in PROPERTIES:
        points = [{'frame': 0, prop: current[prop]}]
        points += [key for key in layer.get('keyframes', []) if prop in key]
        for a, b in zip(points, points[1:]):
            if frame >= b['frame']:
                current[prop] = b[prop]
                continue
            if frame < a['frame']:
                break
            progress = (frame - a['frame']) / max(1, b['frame'] - a['frame'])
            ease = b.get('ease', 'linear')
            if ease == 'step':
                progress = 0
            elif ease == 'ease-in':
                progress **= 3
            elif ease == 'ease-out':
                progress = 1 - (1 - progress) ** 3
            elif ease == 'ease-in-out':
                progress = progress * progress * (3 - 2 * progress)
            current[prop] = a[prop] + (b[prop] - a[prop]) * progress
            break
    return current


def layer_image(layer, values, root, video_frame=None):
    kind = layer['type']
    if kind == 'text':
        font = ImageFont.truetype(str(root / layer['font']), layer.get('fontSize', 48))
        box = font.getbbox(layer['text'], stroke_width=layer.get('strokeWidth', 0))
        tile = Image.new('RGBA', (max(1, box[2]-box[0]), max(1, box[3]-box[1])))
        ImageDraw.Draw(tile).text((-box[0], -box[1]), layer['text'], font=font, fill=layer.get('color', '#ffffff'),
                                 stroke_width=layer.get('strokeWidth', 0), stroke_fill=layer.get('strokeColor', '#000000'))
    elif kind in ('image', 'video'):
        tile = Image.fromarray(video_frame).convert('RGBA') if kind == 'video' else Image.open(root / layer['src']).convert('RGBA')
        if kind == 'image' and layer.get('sourceBox'):
            x, y, w, h = layer['sourceBox']
            tile = tile.crop((x, y, x+w, y+h))
    else:
        tile = Image.new('RGBA', (max(1, round(values['width'])), max(1, round(values['height']))))
        draw = ImageDraw.Draw(tile)
        box = (0, 0, tile.width-1, tile.height-1)
        if kind == 'rect':
            draw.rounded_rectangle(box, radius=layer.get('radius', 0), fill=layer.get('color', '#ffffff'))
        else:
            draw.ellipse(box, fill=layer.get('color', '#ffffff'))
    if layer.get('width') and layer.get('height') and kind in ('text', 'image', 'video'):
        tile = tile.resize((max(1, round(values['width'])), max(1, round(values['height']))), Image.Resampling.LANCZOS)
    if values['rotation']:
        tile = tile.rotate(-values['rotation'], resample=Image.Resampling.BICUBIC, expand=True)
    if values['opacity'] != 1:
        tile.putalpha(tile.getchannel('A').point(lambda a: round(a * values['opacity'])))
    return tile


def render_project(directory, destination):
    root, project = load_project(directory)
    media = project['media']
    destination = Path(destination).resolve()
    if destination.exists():
        raise ValueError('Render destination already exists; choose a new version')
    if media['width'] % 2 or media['height'] % 2:
        raise ValueError('H.264 yuv420p delivery requires even dimensions; keep an odd-size source as a documented separate conversion')
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='clideo-reverse-render-') as cache:
        cache = Path(cache)
        videos = {}
        for shot in project['shots']:
            for layer in shot['layers']:
                if layer['type'] != 'video':
                    continue
                source = probe(root / layer['src'])
                count = layer.get('endFrame', shot['endFrame'] - shot['startFrame']) - layer.get('startFrame', 0)
                indexes = [layer.get('sourceStartFrame', 0) + math.floor(i * layer.get('playbackRate', 1) * float(Fraction(source['fps']) / Fraction(media['fps']))) for i in range(count)]
                folder = cache / str(len(videos))
                folder.mkdir()
                for index, picture in frames(source, layer.get('sourceBox'), indices=indexes):
                    image(folder / f'{index}.png', picture)
                videos[layer['id']] = (folder, indexes)
        silent = cache / 'picture.mp4'
        args = ['ffmpeg', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f"{media['width']}x{media['height']}",
                '-r', media['fps'], '-i', '-', '-an', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', str(silent)]
        with tempfile.TemporaryFile() as errors:
            proc = subprocess.Popen(args, stdin=subprocess.PIPE, stderr=errors)
            try:
                for shot in project['shots']:
                    duration = shot['endFrame'] - shot['startFrame']
                    for frame in range(duration):
                        canvas = Image.new('RGBA', (media['width'], media['height']), shot['background'])
                        for layer in shot['layers']:
                            start = layer.get('startFrame', 0)
                            if not start <= frame < layer.get('endFrame', duration):
                                continue
                            values = state(layer, frame-start)
                            video_frame = None
                            if layer['type'] == 'video':
                                folder, indexes = videos[layer['id']]
                                video_frame = np.array(Image.open(folder / f'{indexes[frame-start]}.png').convert('RGB'))
                            tile = layer_image(layer, values, root, video_frame)
                            canvas.alpha_composite(tile, (round(values['x']), round(values['y'])))
                        proc.stdin.write(np.asarray(canvas.convert('RGB')).tobytes())
                proc.stdin.close()
                if proc.wait() != 0:
                    errors.seek(0)
                    raise ValueError(errors.read().decode())
            finally:
                if proc.poll() is None:
                    proc.kill()
                proc.wait()
        args = ['ffmpeg', '-v', 'error', '-n', '-i', str(silent)]
        if project['audio'] == 'reference' and media['hasAudio']:
            args += ['-i', media['path'], '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k', '-af', 'apad']
        args += ['-c:v', 'copy', '-t', str(media['duration']), '-movflags', '+faststart', str(destination)]
        subprocess.run(args, check=True)
