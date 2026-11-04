#!/usr/bin/env python3
"""Compare source-audio identity with an existing SFX catalog without modifying either."""
import argparse
import hashlib
import json
from pathlib import Path


def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('inventory', type=Path)
    parser.add_argument('library', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    inventory = json.loads(args.inventory.read_text())
    library = json.loads(args.library.read_text())
    indexed = {}
    errors = []
    for item in library['items']:
        try:
            key = sha256(Path(item['path']))
            indexed.setdefault(key, []).append({'id': item['id'], 'path': item['path'], 'name': item['name']})
        except OSError as error:
            errors.append({'path': item['path'], 'error': str(error)})
    rows = []
    for item in inventory['files']:
        if item['category'] != 'audio':
            continue
        rows.append({'path': item['path'], 'sha256': item.get('sha256'), 'active_matches': indexed.get(item.get('sha256'), [])})
    seen = {r['sha256'] for r in rows if r['active_matches']}
    new = {r['sha256'] for r in rows if not r['active_matches']}
    result = {'method': 'Exact source-file SHA-256 identity only. Transcoded duplicates with different containers or sample formats are not detected. No source or active-library changes.', 'active_items': len(library['items']), 'active_unique_hashes': len(indexed), 'active_read_errors': errors, 'source_audio_files': len(rows), 'source_audio_unique_hashes': len(seen | new), 'source_files_already_active': sum(bool(r['active_matches']) for r in rows), 'source_unique_audio_already_active': len(seen), 'source_unique_audio_not_exactly_active': len(new), 'matches': rows}
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2))
    print(json.dumps({k:v for k,v in result.items() if k != 'matches'}, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()
