"""Fetch the pinned CC0 orchestral recordings needed by the offline renderer."""

import argparse
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import subprocess
from urllib.parse import quote


def local_file(cache, path):
    return cache / (hashlib.sha256(path.encode()).hexdigest()[:12] + '.wav')


def fetch(cache, manifest):
    cache.mkdir(parents=True, exist_ok=True)
    base = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/' + manifest['revision'] + '/'
    paths = sorted({entry['path'] for group in manifest['instruments'].values() for entry in group})

    def download(path):
        destination = local_file(cache, path)
        if destination.exists() and destination.stat().st_size > 1000:
            return
        temp = destination.with_suffix('.part')
        subprocess.run(['curl.exe' if os.name == 'nt' else 'curl', '-fsSL',
                        '--retry', '3', '--connect-timeout', '20',
                        '-o', str(temp), base + quote(path)], check=True)
        if temp.read_bytes()[:4] != b'RIFF':
            raise ValueError('Invalid WAV: ' + path)
        temp.replace(destination)

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for index, _ in enumerate(pool.map(download, paths), 1):
            if index % 20 == 0 or index == len(paths):
                print(f'{index}/{len(paths)} recordings cached', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    args = parser.parse_args()
    fetch(args.cache, json.loads(Path(__file__).with_name('samples.json').read_text()))
