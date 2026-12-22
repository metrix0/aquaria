"""Fetch the exact CC0 orchestral recordings needed by render.py into a local cache."""
from pathlib import Path
import concurrent.futures
import json
import subprocess
import sys
from urllib.parse import quote

SOURCE = Path(__file__).resolve().parent
CACHE = Path(sys.argv[1]).resolve()
CACHE.mkdir(parents=True, exist_ok=True)
manifest = json.loads((SOURCE/'sample-manifest.json').read_text())
winds = json.loads((SOURCE/'wind-manifest.json').read_text())
for name in ('sample-manifest.json', 'wind-manifest.json'):
    (CACHE/name).write_bytes((SOURCE/name).read_bytes())
paths = [path for group in (*manifest['instruments'].values(), *winds.values()) for path in group]

def fetch(path):
    destination = CACHE/'vsco-samples'/path
    if destination.exists() and destination.stat().st_size > 500:
        return
    destination.parent.mkdir(parents=True, exist_ok=True)
    url = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/' + manifest['revision'] + '/' + quote(path)
    data = subprocess.check_output(['curl', '-fsSL', '--retry', '3', url], timeout=120)
    if data[:4] != b'RIFF':
        raise ValueError(f'Invalid recorded WAV: {path}')
    destination.write_bytes(data)

with concurrent.futures.ThreadPoolExecutor(max_workers=8) as workers:
    list(workers.map(fetch, paths))
print(f'Ready: {len(paths)} selected recordings in {CACHE}')
