"""Reference projects contain original editable layers, never a reference passthrough."""
from pathlib import Path

from .media import digest, dump, frames, sheet
from .measure import events


def start_project(media, out):
    if not media['constantFrameRate']:
        raise ValueError('Variable frame rate: normalize a COPY to CFR before frame-based reconstruction; keep original provenance')
    out = Path(out)
    out.mkdir(parents=True, exist_ok=False)
    measurement = events(media)
    boundaries = [0] + [e['frame'] for e in measurement['events'] if e['kind'] == 'cut-candidate'] + [media['frames']]
    shots = [{'id': f'shot-{i + 1:03d}', 'startFrame': a, 'endFrame': b, 'status': 'pending',
              'background': '#000000', 'layers': [], 'notes': 'Inspect native frames; author layers, then mark rebuilt.'}
             for i, (a, b) in enumerate(zip(boundaries, boundaries[1:]))]
    dump(out / 'events.json', measurement)
    dump(out / 'project.json', {'schemaVersion': 1, 'media': media, 'referenceSha256': digest(media['path']),
                               'audio': 'reference' if media['hasAudio'] else 'none', 'shots': shots})
    indexes = sorted(set([s['startFrame'] for s in shots] + [(s['startFrame'] + s['endFrame'] - 1) // 2 for s in shots]))
    tiles = [picture for _, picture in frames(media, side=320, indices=indexes)]
    sheet(out / 'storyboard.png', tiles, [f'f={i}' for i in indexes])
    (out / 'REVERSE.md').write_text('# Reference reconstruction\n\nStatus: measurement only; every shot pending.\n\n'
                                    'Read project.json and inspect storyboard.png and consecutive cut/ROI strips.\n'
                                    'Rebuild graphics as layers. Record reused media, substituted fonts and approximation by shot.\n'
                                    'Do not mark complete until check, render, compare and visual review pass.\n')
