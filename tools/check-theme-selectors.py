#!/usr/bin/env python3
"""Fail loudly when theme-solar.css targets a class or id that upstream no longer defines or creates.
Run after merging upstream:  python tools/check-theme-selectors.py
A selector that no longer matches does not break anything, the widget just falls back to the stock look; this finds those."""
import re, sys
from pathlib import Path

www = Path(__file__).resolve().parent.parent / 'android/app/src/main/assets/www'
css = re.sub(r'/\*.*?\*/', '', (www / 'theme-solar.css').read_text(), flags=re.S)
css = re.sub(r'"[^"]*"|\([^)]*\)', '', css)  # strings, url(), blur(), clamp()...
names = set(re.findall(r'(?<![\w-])\.([A-Za-z_][\w-]*)', css)) | set('#' + n for n in re.findall(r'#([A-Za-z_][\w-]*)', css) if not re.fullmatch(r'[0-9a-fA-F]{3,8}', n))
sources = [p for p in list(www.glob('*.css')) + list(www.glob('*.js')) + list(www.glob('*.html')) + list(www.glob('widgets/*.js'))
           if p.name != 'theme-solar.css' and not p.name.startswith('locale-') and p.name != 'i18n.js']
blob = '\n'.join(p.read_text(errors='replace') for p in sources)
missing = sorted(n for n in names if not re.search(r'(?<![\w-])' + re.escape(n.lstrip('#')) + r'(?![\w-])', blob))
print(f'{len(names)} selectors checked, {len(missing)} missing')
for n in missing: print('  missing:', n)
sys.exit(1 if missing else 0)
