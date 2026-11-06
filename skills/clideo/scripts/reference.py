#!/usr/bin/env python3
"""CLIdeo native reference workflow. See references/reverse.md."""
import argparse
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from reference.media import dump, probe, roi_value
from reference.measure import events, frame_strip, ink


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    for name in ('events', 'ink', 'frames', 'start', 'extract'):
        p = sub.add_parser(name)
        p.add_argument('video')
        if name in ('frames', 'start', 'extract'):
            p.add_argument('out')
        else:
            p.add_argument('--out', required=True)
        if name != 'start':
            p.add_argument('--roi')
        if name in ('frames', 'extract'):
            p.add_argument('--range', required=True, help='native start,end frame indexes; end exclusive')
        if name == 'ink':
            p.add_argument('--frame', type=int, default=0)
    p = sub.add_parser('check')
    p.add_argument('project')
    p = sub.add_parser('render')
    p.add_argument('project')
    p.add_argument('out')
    p = sub.add_parser('compare')
    p.add_argument('video')
    p.add_argument('candidate')
    p.add_argument('out')
    p.add_argument('--roi')
    p.add_argument('--side', type=int, default=320)
    args = parser.parse_args()
    if args.command == 'check':
        from reference.render import load_project
        load_project(args.project)
        print('CLIdeo reverse check: OK')
        return
    if args.command == 'render':
        from reference.render import render_project
        render_project(args.project, args.out)
        print(f'CLIdeo reverse render: {args.out}')
        return
    if args.command == 'compare':
        from reference.compare import compare
        compare(args.video, args.candidate, args.out, args.roi, args.side)
        print(f'CLIdeo reverse compare: {args.out}')
        return
    media = probe(args.video)
    roi = roi_value(getattr(args, 'roi', None), media)
    if args.command == 'events':
        dump(args.out, events(media, roi))
    elif args.command == 'frames':
        start, end = (int(x) for x in args.range.split(','))
        frame_strip(media, args.out, start, end, roi)
    elif args.command == 'extract':
        from reference.measure import extract
        start, end = (int(x) for x in args.range.split(','))
        extract(media, args.out, start, end, roi)
    elif args.command == 'ink':
        dump(args.out, ink(media, args.frame, roi))
    else:
        from reference.project import start_project
        start_project(media, args.out)
    print(f'CLIdeo reverse {args.command}: {args.out}')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        print(f'clideo reverse: {error}', file=sys.stderr)
        sys.exit(1)
