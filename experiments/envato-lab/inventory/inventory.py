#!/usr/bin/env python3
"""Read-only asset inventory; no source or archive members are executed or extracted."""
import argparse
import collections
import concurrent.futures
import datetime
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import subprocess
import zipfile

MEDIA = {'.mp4', '.mov', '.m4v', '.avi', '.webm', '.wav', '.mp3', '.aif', '.aiff', '.flac'}


def meaningful(name):
    parts = PurePosixPath(name).parts
    return not any(p == '__MACOSX' or p.startswith('._') or p == '.DS_Store' for p in parts)


def digest(path):
    result = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(4 * 1024 * 1024), b''):
            result.update(block)
    return result.hexdigest()


def label(value):
    if isinstance(value, dict):
        return next((r.get('str', '') for r in value.get('strDB', [])), '')
    return value


def definition(archive):
    names = archive.namelist()
    name = next((n for n in names if n.endswith('definition.json')), None)
    if not name:
        return None
    info = archive.getinfo(name)
    if info.file_size > 10 * 1024 * 1024:
        return {'error': 'definition exceeds 10 MiB limit'}
    raw = json.loads(archive.read(name))
    controls = []
    for c in raw.get('clientControls', []):
        entry = {'name': label(c.get('uiName')), 'type': c.get('type'), 'can_animate': c.get('canAnimate')}
        for key in ('min', 'max', 'width', 'height'):
            if key in c:
                entry[key] = c[key]
        if c.get('menucontent'):
            entry['choices'] = [label(v) for v in c['menucontent']]
        controls.append(entry)
    return {'title': raw.get('capsuleName'), 'author_app': raw.get('authorApp'), 'api_version': raw.get('apiVersion'), 'controls': controls, 'thumbnail': next((n for n in names if n.endswith('thumb.png')), None)}


def archive_details(path):
    result = {'members': []}
    try:
        with zipfile.ZipFile(path) as archive:
            result['mogrt'] = definition(archive)
            for item in archive.infolist():
                if item.is_dir() or not meaningful(item.filename):
                    continue
                member = {'path': item.filename, 'bytes': item.file_size, 'compressed_bytes': item.compress_size, 'crc32': f'{item.CRC:08x}', 'extension': PurePosixPath(item.filename).suffix.lower()}
                if member['extension'] == '.mogrt' and item.file_size < 128 * 1024 * 1024:
                    try:
                        with zipfile.ZipFile(io.BytesIO(archive.read(item))) as nested:
                            member['mogrt'] = definition(nested)
                    except (OSError, zipfile.BadZipFile, ValueError) as error:
                        member['error'] = str(error)
                result['members'].append(member)
    except (OSError, zipfile.BadZipFile, ValueError) as error:
        result['error'] = str(error)
    return result


def probe(path):
    command = ['ffprobe', '-v', 'error', '-show_entries', 'format=duration,format_name:stream=index,codec_type,codec_name,width,height,pix_fmt,r_frame_rate,duration,sample_rate,channels', '-of', 'json', str(path)]
    try:
        process = subprocess.run(command, capture_output=True, text=True, timeout=30)
        if process.returncode:
            return {'error': process.stderr.strip(), 'returncode': process.returncode}
        return json.loads(process.stdout)
    except (OSError, subprocess.TimeoutExpired, ValueError) as error:
        return {'error': str(error)}


def classify(path):
    ext = path.suffix.lower()
    text = str(path).lower()
    if ext in MEDIA:
        if ext in {'.wav', '.mp3', '.aif', '.aiff', '.flac'}:
            return 'audio'
        if any(x in text for x in ('tutorial', '/help', 'how to')):
            return 'tutorial-video'
        return 'video-asset'
    if ext in {'.aep', '.mogrt', '.prproj', '.mbr', '.fxm'}:
        return 'template-project'
    if ext in {'.ttf', '.otf', '.woff', '.woff2'}:
        return 'font'
    if ext in {'.cube', '.3dl', '.look', '.lut'}:
        return 'lut'
    if ext in {'.png', '.jpg', '.jpeg', '.tif', '.psd', '.gif'}:
        return 'image'
    if ext == '.zip':
        return 'archive'
    return 'documentation-other'


def inspect_file(path, root):
    stat = path.stat()
    relative = path.relative_to(root)
    record = {'path': relative.as_posix(), 'bytes': stat.st_size, 'mtime_ns': stat.st_mtime_ns, 'extension': path.suffix.lower(), 'category': classify(relative), 'group': relative.parts[0] if len(relative.parts) > 1 else 'root'}
    try:
        record['sha256'] = digest(path)
    except OSError as error:
        record['hash_error'] = str(error)
    if path.suffix.lower() in {'.zip', '.mogrt', '.mbr'}:
        record['archive'] = archive_details(path)
    if path.suffix.lower() in MEDIA:
        record['probe'] = probe(path)
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--workers', type=int, default=4)
    args = parser.parse_args()
    source, output = args.source.resolve(), args.output.resolve()
    if output == source or source in output.parents:
        parser.error('output must be outside source')
    output.mkdir(parents=True, exist_ok=True)
    paths = sorted(p for p in source.rglob('*') if p.is_file() and meaningful(p.relative_to(source).as_posix()))
    records = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        for n, record in enumerate(pool.map(lambda p: inspect_file(p, source), paths), 1):
            records.append(record)
            if n % 100 == 0:
                print(f'{n}/{len(paths)} files inspected', flush=True)
    by_hash = collections.defaultdict(list)
    for r in records:
        if 'sha256' in r:
            by_hash[r['sha256']].append(r)
    duplicates = [{'sha256': h, 'bytes_each': rs[0]['bytes'], 'paths': [r['path'] for r in rs]} for h, rs in by_hash.items() if len(rs) > 1]
    summary = {'files': len(records), 'bytes': sum(r['bytes'] for r in records), 'extensions': dict(collections.Counter(r['extension'] for r in records)), 'categories': dict(collections.Counter(r['category'] for r in records)), 'unique_sha256': len(by_hash), 'duplicate_groups': len(duplicates), 'duplicate_extra_copies': sum(len(d['paths'])-1 for d in duplicates), 'duplicate_extra_bytes': sum((len(d['paths'])-1)*d['bytes_each'] for d in duplicates), 'zip_members': sum(len(r.get('archive', {}).get('members', [])) for r in records if r['extension'] == '.zip'), 'media_probed': sum('probe' in r for r in records), 'probe_errors': sum('error' in r.get('probe', {}) for r in records), 'archive_errors': sum('error' in r.get('archive', {}) for r in records)}
    report = {'generated_at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'source': str(source), 'method': 'All regular files hashed SHA-256; all audio/video ffprobed; ZIP/MOGRT directories read; bounded MOGRT definitions parsed, including nested MOGRT below 128 MiB. No source execution or extraction.', 'limits': 'No visual motion equivalence inferred from metadata. ZIP member CRC is an archive identifier, not cryptographic deduplication. Source hashes identify all bytes; media probe reads container metadata, not every decoded frame.', 'summary': summary, 'duplicates': duplicates, 'files': records}
    (output / 'catalog.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
    lines = ['# Envato source inventory', '', report['method'], '', '## Totals', '', f"- {summary['files']:,} files; {summary['bytes'] / 1e9:.2f} GB ({summary['bytes'] / 2**30:.2f} GiB).", f"- {summary['unique_sha256']:,} unique SHA-256 identities; {summary['duplicate_groups']} duplicate groups / {summary['duplicate_extra_copies']} extra copies / {summary['duplicate_extra_bytes'] / 1e9:.2f} GB.", f"- {summary['media_probed']} audio/video files probed; {summary['probe_errors']} probe errors. {summary['zip_members']} ZIP member records; {summary['archive_errors']} archive errors.", '- Apple metadata files excluded. Nothing removed from the source.', '', '## Formats', '', '| Extension | Files |', '|---|---:|']
    lines += [f'| {ext or "(none)"} | {count} |' for ext, count in sorted(summary['extensions'].items(), key=lambda x: -x[1])]
    lines += ['', '## Families', '', '| Directory | Files | GiB | Main formats |', '|---|---:|---:|---|']
    groups = collections.defaultdict(list)
    for record in records:
        groups[record['group']].append(record)
    for group, rs in sorted(groups.items()):
        formats = ', '.join(f'{e} × {n}' for e, n in collections.Counter(r['extension'] for r in rs).most_common(5))
        lines.append(f"| {group} | {len(rs)} | {sum(r['bytes'] for r in rs)/2**30:.3f} | {formats} |")
    lines += ['', '## Evidence limits', '', report['limits'], '', 'Machine-readable details and exact relative source paths: `catalog.json`.']
    (output / 'inventory.md').write_text('\n'.join(lines) + '\n')
    print(json.dumps(summary, indent=2))

if __name__ == '__main__':
    main()
