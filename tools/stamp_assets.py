#!/usr/bin/env python3
"""Refresh the ?v= stamps that the pages use to load assets/ and data/ files.

Run it after editing anything in assets/ so visitors' browsers fetch the new
file instead of a cached copy:  python3 tools/stamp_assets.py
"""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REF = re.compile(r'((?:assets|data)/[\w./-]+)\?v=[0-9a-f]+')


def stamp(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()[:10]


for page in sorted(ROOT.glob('*.html')):
    html = page.read_text(encoding='utf-8')

    def sub(m):
        f = ROOT / m.group(1)
        return f'{m.group(1)}?v={stamp(f)}' if f.is_file() else m.group(0)

    new = REF.sub(sub, html)
    if new != html:
        page.write_text(new, encoding='utf-8')
        print('updated', page.name)
