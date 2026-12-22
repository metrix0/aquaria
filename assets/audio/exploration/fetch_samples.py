"""Download the exact CC0 recording subset used by render.py."""
import concurrent.futures
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

REVISION = '440300901dfe9275fd84e0b7763af1f8443ae62e'
RULES = {
    'harp': ('Strings/Harp/', r'_(?:mf|f)\.wav$'),
    'glock': ('Percussion/Glock/', r'\.wav$'),
    'marimba': ('Percussion/Marimba/', r'\.wav$'),
    'flute': ('Woodwinds/Flute/expvib/', r'_v1_1\.wav$'),
    'clarinet': ('Woodwinds/Clarinet/susLong/', r'_v[12]_rr1_sum\.wav$'),
    'cello': ('Strings/Cello Section/susvib/', r'_v1_1\.wav$'),
    'viola': ('Strings/Viola Section/susvib/', r'_v1_1\.wav$'),
    'violin': ('Strings/Violin Section/susVib/', r'_v1\.wav$'),
    'bass': ('Strings/Solo Contrabass/Pizz/', r'_v1_rr[12]\.wav$'),
    'horn': ('Brass/F Horn/sus/', r'_v1_1\.wav$'),
    'drum': ('VSCO 1 Percussion/drums/other/ethnic/congo/', r'_mp_[12]\.wav$'),
    'shaker': ("VSCO 1 Percussion/varWood/Camo's Shaker/", r'shake[1-6]\.wav$'),
    'wood': ('VSCO 1 Percussion/varWood/log_drum/', r'_mp_[12]\.wav$'),
    'bells': ('Miscellania Raw/Misc 2/NepaleseBells/', r'fx[123]_short_r0[12]_main\.wav$'),
}
def request(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Aquaria-exploration-score'}), timeout=45)
def fetch_one(item):
    instrument, path, dest = item
    output = dest / instrument / Path(path).name
    if output.exists():
        return
    output.parent.mkdir(parents=True, exist_ok=True)
    url = f'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/{REVISION}/' + urllib.parse.quote(path)
    for i in range(4):
        try:
            with request(url) as response:
                data = response.read()
            if data[:4] != b'RIFF':
                raise ValueError(f'Not a WAVE file: {path}')
            output.write_bytes(data)
            return
        except Exception:
            if i == 3:
                raise
            time.sleep(1 + i * 2)
def main():
    dest = Path(sys.argv[1])
    if len(sys.argv) > 2:
        tree = json.loads(Path(sys.argv[2]).read_text(encoding='utf-8-sig'))
    else:
        with request(f'https://api.github.com/repos/sgossner/VSCO-2-CE/git/trees/{REVISION}?recursive=1') as response:
            tree = json.load(response)
    jobs = []
    for instrument, (prefix, regex) in RULES.items():
        jobs += [(instrument, item['path'], dest) for item in tree['tree']
                 if item['type'] == 'blob' and item['path'].startswith(prefix)
                 and re.search(regex, item['path'], re.I)]
    print(f'Downloading {len(jobs)} source recordings', flush=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        for i, _ in enumerate(pool.map(fetch_one, jobs), 1):
            if i % 20 == 0:
                print(f'{i}/{len(jobs)}', flush=True)
    print('Source recordings ready', flush=True)
if __name__ == '__main__':
    main()
