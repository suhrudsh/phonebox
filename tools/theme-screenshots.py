#!/usr/bin/env python3
"""
Screenshots of every panel page (780 x 360, like the phone) from a running demo server, for eyeballing the theme after
an upstream merge. Used by .github/workflows/upstream-sync.yml, but works anywhere:

    python3 tools/demo-server.py 8790 &
    python3 tools/theme-screenshots.py out/            # needs: pip install playwright && playwright install chromium
    python3 tools/theme-screenshots.py out/ --chrome /usr/bin/google-chrome
"""
import argparse, pathlib
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument('out')
ap.add_argument('--url', default='http://127.0.0.1:8790/panel/')
ap.add_argument('--scale', type=int, default=1, help='device pixel ratio (2 = phone-sharp, bigger files)')
ap.add_argument('--chrome', help='path of an installed Chrome, instead of the one Playwright downloads')
a = ap.parse_args()
out = pathlib.Path(a.out)
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=a.chrome, args=['--no-sandbox']) if a.chrome else p.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 780, 'height': 360}, device_scale_factor=a.scale)
    pg.goto(a.url)
    pg.wait_for_timeout(2500)
    n = pg.evaluate("document.querySelectorAll('#pager > .page').length")
    for i in range(n):
        pg.evaluate("i=>{const p=document.getElementById('pager'); p.style.scrollSnapType='none'; p.scrollLeft=i*window.innerWidth}", i)
        pg.wait_for_timeout(900)
        pg.screenshot(path=str(out / f'page-{i + 1:02d}.png'))
    b.close()
print(f'{n} pages -> {out}')
