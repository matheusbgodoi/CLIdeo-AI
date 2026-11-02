"""frames.py URL OUTDIR --w 1080 --h 1920 --dur 34 [--fps 240] [--scale 1] [--workers 3] [--fn seek] [--step 1]
Renders a deterministic page (window.ready === true, then `await <fn>(t)` is a pure function of t) to JPEG frames
OUTDIR/NNNNN.jpg. Resumable: existing frames are skipped and a killed browser just resumes — loop it until it prints
'complete' (some macOS setups kill headless Chromium after ~30 s). --step N renders every Nth frame (quick previews)."""
import argparse, asyncio, os, sys
from playwright.async_api import async_playwright
ap = argparse.ArgumentParser(); ap.add_argument('url'); ap.add_argument('out')
ap.add_argument('--w', type=int, default=1080); ap.add_argument('--h', type=int, default=1920); ap.add_argument('--dur', type=float, required=True)
ap.add_argument('--fps', type=int, default=240); ap.add_argument('--scale', type=float, default=1); ap.add_argument('--workers', type=int, default=3)
ap.add_argument('--fn', default='seek'); ap.add_argument('--step', type=int, default=1); ap.add_argument('--quality', type=int, default=94)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
N = int(round(a.dur * a.fps)); todo = [i for i in range(0, N, a.step) if not os.path.exists(f'{a.out}/{i:05d}.jpg')]
if not todo: print('complete'); sys.exit(0)
async def worker(b, idx):
    pg = await b.new_page(viewport={'width': a.w, 'height': a.h}, device_scale_factor=a.scale)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(a.url); await pg.wait_for_function('window.ready===true', timeout=120000)
    for i in idx:
        await pg.evaluate(f'(async()=>{{await window.{a.fn}({i / a.fps});}})()'); tmp = f'{a.out}/{i:05d}.part.jpg'
        await pg.screenshot(path=tmp, type='jpeg', quality=a.quality); os.replace(tmp, f'{a.out}/{i:05d}.jpg')
    if errs: print('PAGE ERRORS', errs[:3])
async def main():
    async with async_playwright() as p:
        args = ['--force-color-profile=srgb', '--font-render-hinting=none', '--allow-file-access-from-files', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
        b = None
        for ch in (None, 'chromium', 'chrome'):   # headless shell → full Chromium → the installed Google Chrome
            try: b = await p.chromium.launch(args=args, **({'channel': ch} if ch else {})); break
            except Exception as e: last = e
        if b is None: raise last
        k = max(1, a.workers); await asyncio.gather(*[worker(b, todo[j::k]) for j in range(k)]); await b.close()
try: asyncio.run(main())
except Exception as e: print('interrupted:', str(e)[:120])
left = sum(1 for i in range(0, N, a.step) if not os.path.exists(f'{a.out}/{i:05d}.jpg'))
print('complete' if left == 0 else f'{left} left')
