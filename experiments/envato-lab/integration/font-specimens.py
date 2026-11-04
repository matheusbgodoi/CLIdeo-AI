"""Private font audit: render TTF/OTF bytes without installing or copying fonts.

Scans loose fonts and ZIP/MOGRT members (nested archives to depth 3). Source font
bytes are only held in memory. Output contains specimens, names, hashes and paths.
Requires the already available Pillow and fontTools packages.
"""
import argparse
from collections import Counter
import hashlib
import html
from io import BytesIO
import json
from pathlib import Path
import zipfile

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

FONT_EXTENSIONS = {'.ttf', '.otf'}
ARCHIVE_EXTENSIONS = {'.zip', '.mogrt'}
SAMPLE = 'Uma ideia muda tudo. Aa 0123456789'
ACCENTS = 'ação · você · útil · não · amanhã · frequência'
REFERENCE_FONT = '/System/Library/Fonts/Supplemental/Arial.ttf'
MAX_MEMBER = 128 * 1024 * 1024


def inspect_sources(root):
    fonts, errors, counters = {}, [], Counter()

    def remember(data, source):
        counters['fontOccurrences'] += 1
        digest = hashlib.sha256(data).hexdigest()
        if digest in fonts:
            fonts[digest]['sources'].append(source)
        else:
            fonts[digest] = {'bytes': data, 'sources': [source]}

    def archive(data_or_path, identity, depth=0):
        try:
            with zipfile.ZipFile(data_or_path) as package:
                counters['archivesRead'] += 1
                for member in package.infolist():
                    name = member.filename
                    if member.is_dir() or any(p.startswith('._') or p == '__MACOSX' for p in Path(name).parts):
                        continue
                    ext = Path(name).suffix.lower()
                    if ext not in FONT_EXTENSIONS | ARCHIVE_EXTENSIONS:
                        continue
                    source = f'{identity}!{name}'
                    if member.file_size > MAX_MEMBER:
                        errors.append({'source': source, 'error': 'member exceeds 128 MiB read limit'})
                        continue
                    try:
                        content = package.read(member)
                        if ext in FONT_EXTENSIONS:
                            remember(content, source)
                        elif depth < 3:
                            archive(BytesIO(content), source, depth + 1)
                        else:
                            errors.append({'source': source, 'error': 'nested archive depth exceeds 3'})
                    except (OSError, RuntimeError, zipfile.BadZipFile) as error:
                        errors.append({'source': source, 'error': str(error)})
        except (OSError, zipfile.BadZipFile) as error:
            errors.append({'source': identity, 'error': str(error)})

    for path in sorted(root.rglob('*')):
        if not path.is_file() or path.is_symlink() or any(p.startswith('._') or p == '__MACOSX' for p in path.relative_to(root).parts):
            continue
        ext = path.suffix.lower()
        if ext not in FONT_EXTENSIONS | ARCHIVE_EXTENSIONS:
            continue
        source = path.relative_to(root).as_posix()
        counters['filesConsidered'] += 1
        try:
            if ext in FONT_EXTENSIONS:
                remember(path.read_bytes(), source)
            else:
                archive(path, source)
        except OSError as error:
            errors.append({'source': source, 'error': str(error)})
    return fonts, errors, counters


def fit_font(data, text, size, width):
    font = ImageFont.truetype(BytesIO(data), size)
    while font.getlength(text) > width and size > 18:
        size -= 1
        font = ImageFont.truetype(BytesIO(data), size)
    return font


def build(root, output):
    output.mkdir(parents=True, exist_ok=True)
    originals, errors, counters = inspect_sources(root)
    labels = ImageFont.truetype(REFERENCE_FONT, 25)
    small = ImageFont.truetype(REFERENCE_FONT, 19)
    rows = []
    for digest, item in sorted(originals.items()):
        data = item['bytes']
        row = {'id': digest[:16], 'sha256': digest, 'bytes': len(data), 'sources': item['sources']}
        try:
            face = ImageFont.truetype(BytesIO(data), 60)
            family, style = face.getname()
            with TTFont(BytesIO(data), lazy=True) as font:
                cmap = font.getBestCmap() or {}
                missing = sorted({letter for letter in SAMPLE + ACCENTS if not letter.isspace() and ord(letter) not in cmap})
                letter_coverage = sum(ord(letter) in cmap for letter in 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz')
            symbol = letter_coverage < 40
            row.update(name=family, style=style, missingGlyphs=missing, latinLetters=letter_coverage,
                       needsInspection=symbol or bool(missing), flag='symbol-or-non-latin' if symbol else 'missing-glyphs' if missing else 'readable-latin-cmap')
            specimen = Image.new('RGB', (1440, 450), '#f5f2e9')
            draw = ImageDraw.Draw(specimen)
            draw.text((48, 28), f'{family} · {style}', font=labels, fill='#15191c')
            draw.text((48, 78), digest[:16] + ' · ' + row['flag'], font=small, fill='#626766')
            draw.line((48, 124, 1392, 124), fill='#bec3bc', width=2)
            draw.text((48, 164), SAMPLE, font=fit_font(data, SAMPLE, 78, 1330), fill='#15191c')
            draw.text((48, 290), ACCENTS, font=fit_font(data, ACCENTS, 58, 1330), fill='#36453b')
            if missing:
                draw.text((48, 405), 'Glifos ausentes: ' + ' '.join(missing), font=small, fill='#8e3434')
            filename = f'{digest[:16]}.jpg'
            specimen.save(output / filename, quality=91)
            row['specimen'] = filename
        except Exception as error:
            row.update(name=Path(item['sources'][0]).name, error=str(error), flag='load-failed', needsInspection=True)
        rows.append(row)

    rows.sort(key=lambda row: (row['name'].lower(), row.get('style', ''), row['sha256']))
    page_files = []
    for offset in range(0, len(rows), 8):
        page = Image.new('RGB', (1440, min(8, len(rows) - offset) * 450), '#f5f2e9')
        for index, row in enumerate(rows[offset:offset + 8]):
            if row.get('specimen'):
                with Image.open(output / row['specimen']) as picture:
                    page.paste(picture, (0, index * 450))
        filename = f'folha-{offset // 8 + 1:02d}.jpg'
        page.save(output / filename, quality=87)
        page_files.append(filename)

    report = {'sourceRoot': str(root), 'sample': SAMPLE, 'accentSample': ACCENTS,
              'scope': 'All loose TTF/OTF and ZIP/MOGRT members encountered; nested archives depth <=3. Cmap coverage is not visual readability proof.',
              'counts': {**counters, 'uniqueFonts': len(rows), 'loadedFonts': sum('specimen' in r for r in rows), 'flaggedFonts': sum(r['needsInspection'] for r in rows)},
              'errors': errors, 'fonts': rows, 'pages': page_files}
    (output / 'catalogo-fontes.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
    cards = []
    for row in rows:
        sources = '<br>'.join(html.escape(source) for source in row['sources'])
        image = f'<a href="{row["specimen"]}"><img loading="lazy" src="{row["specimen"]}" alt="Amostra de {html.escape(row["name"], quote=True)}"></a>' if row.get('specimen') else '<p>Falha ao carregar: ' + html.escape(row['error']) + '</p>'
        cards.append(f'<article><h2>{html.escape(row["name"])} <small>{html.escape(row.get("style", ""))}</small></h2><p>{html.escape(row["flag"])} · {len(row["sources"])} ocorrência(s)</p>{image}<details><summary>Origem e SHA-256</summary>{sources}<p>{row["sha256"]}</p></details></article>')
    page = '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Clideo · Fontes do acervo</title><style>body{font:16px -apple-system,sans-serif;background:#121719;color:#f5f2e9;max-width:1400px;margin:40px auto;padding:0 22px;line-height:1.5}h1{font-size:45px}article{border:1px solid #455053;padding:24px;margin:25px 0}img{width:100%;display:block}a{color:#d4ff4f}small,p{color:#bac3c6}details{overflow-wrap:anywhere}input{padding:14px;width:95%;font:inherit;background:#222c30;color:white;border:1px solid #455053;position:sticky;top:8px}</style>'
    page += f'<a href="../../ABRA AQUI.html">← Laboratório</a><h1>{len(rows)} fontes únicas.</h1><p>Deduplicação pelo conteúdo completo. Nenhuma fonte instalada ou copiada. As imagens mostram a fonte carregada diretamente dos bytes locais. O sinalizador de glifos exige revisão visual; não é aprovação de legibilidade nem licença de redistribuição.</p><p>{len(errors)} ocorrência(s) não lidas; detalhes no <a href="catalogo-fontes.json">catálogo técnico</a>.</p><input aria-label="Buscar fonte" placeholder="Buscar família ou estilo" oninput="document.querySelectorAll(\'article\').forEach(a=>a.hidden=!a.innerText.toLowerCase().includes(this.value.toLowerCase()))">'
    page += ''.join(cards) + '</html>'
    (output / 'index.html').write_text(page)
    print(json.dumps(report['counts'], ensure_ascii=False))
    print(f'{len(errors)} archive/read errors; {len(page_files)} specimen sheets; {output}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    build(args.source, args.output)
