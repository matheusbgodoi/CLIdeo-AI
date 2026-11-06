"""Whole-video comparison on the reference clock, with spatial and audio evidence."""
import json
from fractions import Fraction
from pathlib import Path

import cv2
import numpy as np

from .media import command, dump, frames, probe, roi_value, sheet
from .measure import events


def ssim(a, b):
    a, b = a.astype(np.float32), b.astype(np.float32)
    ma, mb = cv2.GaussianBlur(a, (7, 7), 1.5), cv2.GaussianBlur(b, (7, 7), 1.5)
    va = cv2.GaussianBlur(a*a, (7, 7), 1.5) - ma*ma
    vb = cv2.GaussianBlur(b*b, (7, 7), 1.5) - mb*mb
    cov = cv2.GaussianBlur(a*b, (7, 7), 1.5) - ma*mb
    result = ((2*ma*mb + 6.5025) * (2*cov + 58.5225)) / ((ma*ma + mb*mb + 6.5025) * (va+vb+58.5225))
    return float(np.clip(result.mean(), -1, 1))


def envelope(media):
    raw = command(['ffmpeg', '-v', 'error', '-i', media['path'], '-vn', '-af', 'aresample=async=1:first_pts=0',
                   '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], binary=True)
    samples = np.frombuffer(raw, '<f4')
    usable = len(samples) // 80 * 80
    if not usable:
        return np.array([])
    return np.sqrt(np.mean(samples[:usable].reshape(-1, 80)**2, axis=1))


def audio_comparison(reference, candidate):
    if not reference['hasAudio'] and not candidate['hasAudio']:
        return {'status': 'both-silent', 'offsetSeconds': None}
    if reference['hasAudio'] != candidate['hasAudio']:
        return {'status': 'missing-candidate-audio' if reference['hasAudio'] else 'extra-candidate-audio', 'offsetSeconds': None}
    a, b = envelope(reference), envelope(candidate)
    curve = []
    for lag in range(-200, 201):
        x, y = (a[max(0, -lag):], b[max(0, lag):])
        size = min(len(x), len(y))
        if size < 30 or np.std(x[:size]) < 0.0001 or np.std(y[:size]) < 0.0001:
            continue
        curve.append((lag, float(np.corrcoef(x[:size], y[:size])[0, 1])))
    if not curve:
        return {'status': 'ambiguous', 'offsetSeconds': None, 'note': 'No sufficiently varying overlapping audio envelope'}
    lag, peak = max(curve, key=lambda item: item[1])
    alternatives = [value for shift, value in curve if abs(shift-lag) >= 10]
    margin = peak - max(alternatives, default=peak)
    reliable = peak > 0.7 and margin > 0.05 and abs(lag) < 200
    return {'status': 'measured' if reliable else 'ambiguous', 'offsetSeconds': lag / 100 if reliable else None,
            'bestCandidateOffsetSeconds': lag / 100, 'correlation': peak, 'margin': margin,
            'note': 'Positive means candidate audio is late. RMS-envelope proxy at 10 ms; not proof of phoneme or waveform identity.'}


def compare(reference_path, candidate_path, directory, region=None, side=320):
    reference, candidate = probe(reference_path), probe(candidate_path)
    if side < 32 or side > 4096:
        raise ValueError('Comparison side must be within 32..4096')
    roi = roi_value(region, reference) if region else None
    if region:
        roi_value(region, candidate)
    if not reference['constantFrameRate'] or not candidate['constantFrameRate']:
        raise ValueError('Compare requires CFR copies; do not silently infer a frame clock for VFR')
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=False)
    scores, worst, missing = [], [], []
    origin_x, origin_y, region_w, region_h = roi or [0, 0, reference['width'], reference['height']]
    candidate_frames = iter(frames(candidate, roi, side=side))
    current = next(candidate_frames, None)
    future = next(candidate_frames, None)
    reference_frames = iter(frames(reference, roi, side=side))
    try:
        for index, picture in reference_frames:
            t = reference['timestamps'][index]
            if t >= candidate['duration'] - 0.00001 or current is None:
                missing.append(index)
                continue
            while future is not None and abs(candidate['timestamps'][future[0]]-t) < abs(candidate['timestamps'][current[0]]-t):
                current, future = future, next(candidate_frames, None)
            other = cv2.resize(current[1], (picture.shape[1], picture.shape[0]), interpolation=cv2.INTER_AREA)
            score = ssim(picture, other)
            scores.append({'frame': index, 'candidateFrame': current[0], 'time': t, 'ssim': score,
                           'meanAbsoluteError': float(np.abs(picture.astype(float)-other).mean()/255)})
            h, w = picture.shape[:2]
            cells = []
            columns, rows = min(4, w), min(4, h)
            for row in range(rows):
                for col in range(columns):
                    x0, x1 = col*w//columns, (col+1)*w//columns
                    y0, y1 = row*h//rows, (row+1)*h//rows
                    cells.append({'row': row, 'column': col,
                                  'bounds': [origin_x + round(x0*region_w/w), origin_y + round(y0*region_h/h),
                                             round((x1-x0)*region_w/w), round((y1-y0)*region_h/h)],
                                  'ssim': ssim(picture[y0:y1, x0:x1], other[y0:y1, x0:x1])})
            record = {**scores[-1], 'worstCell': min(cells, key=lambda c: c['ssim'])}
            # Keep bounded visual evidence; per-frame numeric values remain in the JSON.
            worst.append((record, np.concatenate([picture, other, cv2.absdiff(picture, other)], axis=1)))
            worst.sort(key=lambda pair: pair[0]['ssim'])
            del worst[12:]
    finally:
        reference_frames.close()
        candidate_frames.close()
    ref_cuts = [e for e in events(reference)['events'] if e['kind']=='cut-candidate']
    can_cuts = [e for e in events(candidate)['events'] if e['kind']=='cut-candidate']
    tolerance = float(1/Fraction(reference['fps'])) + 0.00001
    unmatched = list(can_cuts)
    matches = []
    for cut in ref_cuts:
        near = min(unmatched, key=lambda c: abs(c['time']-cut['time']), default=None)
        if near is not None and abs(near['time']-cut['time']) <= tolerance:
            matches.append({'referenceFrame': cut['frame'], 'candidateFrame': near['frame']})
            unmatched.remove(near)
        else:
            missing_cut = {**cut}
            matches.append({'missing': missing_cut})
    data = {'reference': reference, 'candidate': candidate, 'roi': roi, 'side': side, 'comparedFrames': len(scores),
            'durationDeltaFrames': round((candidate['duration']-reference['duration'])*float(Fraction(reference['fps']))),
            'geometryMatches': (reference['width'],reference['height']) == (candidate['width'],candidate['height']),
            'fpsMatches': reference['fps']==candidate['fps'], 'missingReferenceFrames': missing,
            'visual': {'meanSsim': float(np.mean([r['ssim'] for r in scores])) if scores else None,
                       'worst': [r for r, _ in worst], 'perFrame': scores,
                       'method': f'RGB local SSIM, 7px Gaussian window, longest side <={side}; 4x4 spatial cells. Similarity is evidence, not semantic equivalence.'},
            'cuts': {'missing': [x['missing'] for x in matches if 'missing' in x], 'extra': unmatched,
                     'matched': [x for x in matches if 'missing' not in x], 'toleranceSeconds': tolerance},
            'audio': audio_comparison(reference, candidate)}
    dump(directory / 'comparison.json', data)
    sheet(directory / 'worst.png', [pic for _, pic in worst], [f"f={r['frame']} SSIM={r['ssim']:.4f}" for r, _ in worst], columns=2)
    (directory / 'report.md').write_text('# Reference comparison\n\n'
        f"Compared frames: {len(scores)}. Picture duration delta: {data['durationDeltaFrames']} reference frames.\n\n"
        f"Geometry matches: {data['geometryMatches']}; rate matches: {data['fpsMatches']}.\n\n"
        f"Mean RGB SSIM: {data['visual']['meanSsim']}. Missing picture frames: {len(missing)}.\n\n"
        f"Missing cut candidates: {[x['frame'] for x in data['cuts']['missing']]}; extra: {[x['frame'] for x in unmatched]}.\n\n"
        f"Audio: {json.dumps(data['audio'])}\n\n"
        'Open worst.png: reference | candidate | absolute difference. Every aligned frame is measured, not only samples.\n'
        'Cut candidates need visual confirmation. Fine text, grain and generated footage require full-resolution ROI review.\n'
        'This report does not certify editable layers, identity, lip sync or subjective quality. Audio was measured, not heard.\n')
    return data
