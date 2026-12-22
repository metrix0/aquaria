"""Offline Aquaria item sound design. Python 3 + numpy/scipy + FFmpeg; no runtime dependency.

Run from repo root: python assets/audio/items/render_items.py PATH_TO_UNPACKED_TINYSIZED
The source takes are CC0 field/foley recordings; the authored composites are committed.
"""
import concurrent.futures
import functools
import hashlib
import json
import pathlib
import subprocess
import sys

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
ROOT = pathlib.Path.cwd()
SOURCE = pathlib.Path(sys.argv[1])
TAKES = {p.stem: p for p in SOURCE.rglob('*.wav')}


def band(x, lo=75, hi=14000):
    return signal.sosfilt(signal.butter(2, [lo, hi], 'bandpass', fs=SR, output='sos'), x)


def peak(x):
    return max(float(np.max(np.abs(x))), 1e-8)


def fade(x, attack=.003, release=.035):
    x = x.copy()
    a, b = min(len(x) // 2, int(SR * attack)), min(len(x) // 2, int(SR * release))
    if a:
        x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if b:
        x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


@functools.lru_cache(maxsize=None)
def recorded(name):
    rate, raw = wavfile.read(TAKES[name])
    x = raw.astype(np.float64)
    if x.ndim == 2:
        x = x.mean(axis=1)
    x = x / peak(x)
    if rate != SR:
        from math import gcd
        d = gcd(rate, SR)
        x = signal.resample_poly(x, SR // d, rate // d)
    x = band(x, 65, 16500)
    # Trim recording silence up to the first real transient; preserve a short approach.
    mask = np.flatnonzero(np.abs(x) > .027 * peak(x))
    if len(mask):
        x = x[max(0, mask[0] - 300): min(len(x), mask[-1] + 1800)]
    return x / peak(x)


class Mix:
    def __init__(self, rng, duration):
        self.rng = rng
        self.y = np.zeros(int(SR * duration), dtype=np.float64)

    def add(self, x, at, level):
        start = int(max(at, 0) * SR)
        n = min(len(x), len(self.y) - start)
        if n > 0:
            self.y[start:start + n] += x[:n] * level

    def foley(self, prefix, at=0, level=.7, speed=1, length=.3, lo=100, hi=11000, offset=0):
        matches = sorted(k for k in TAKES if k.startswith(prefix))
        if not matches:
            raise ValueError('Missing recorded source: ' + prefix)
        take = recorded(self.rng.choice(matches))
        ratio = speed * self.rng.uniform(.94, 1.06)
        i = int(offset * SR)
        if len(take) > SR * (offset + length * ratio + .4) and offset == 0:
            i = int(self.rng.uniform(0, min(.25, (len(take) / SR - length * ratio))) * SR)
        t = i + np.arange(int(length * SR)) * ratio
        x = np.interp(t, np.arange(len(take)), take, right=0)
        x = band(x, lo, hi)
        # Footfalls and taps keep their natural dynamics; the recording's DC and room tail
        # are removed. Small offsets keep composite attacks from becoming phase-locked.
        self.add(fade(x, .0015, min(.05, length * .27)) / peak(x), at, level)

    def fragments(self, at, duration, level, density, lo, hi, decay=.05):
        # Asymmetric, independently filtered grit impulses / splinters. This is a quiet
        # physical debris layer under the real transient, not a white noise hit.
        for _ in range(density):
            when = at + duration * self.rng.beta(1.1, 2.7)
            length = self.rng.uniform(.006, decay)
            t = np.arange(int(SR * length)) / SR
            x = band(self.rng.normal(size=len(t)), lo * self.rng.uniform(.8, 1.2), hi)
            x *= np.exp(-t / (length * .22))
            self.add(fade(x / peak(x), .0008, .004), when, level * self.rng.uniform(.25, 1))

    def resonance(self, at, base, level, duration, ratios=(1, 1.49, 2.23, 3.17), stretch=1):
        # Inharmonic, decaying partials model struck ceramic/wood/metal bodies.
        # A slowly changing pitch at the first few milliseconds gives each strike weight.
        t = np.arange(int(SR * duration)) / SR
        x = np.zeros_like(t)
        for i, ratio in enumerate(ratios):
            hz = base * ratio * self.rng.uniform(.988, 1.012)
            decay = duration * stretch / (3.8 + i * 1.7)
            phase = 2 * np.pi * hz * (t + .002 * (1 - np.exp(-t / .012)))
            x += np.sin(phase) * np.exp(-t / decay) / (i + 1) ** 1.12
        self.add(fade(x / peak(x), .003, .03), at, level)

    def shimmer(self, at, notes, level, duration=.45):
        # Bell-like tuned resonances, with independently timed attacks on struck glass.
        for offset, note in notes:
            f = 440 * 2 ** ((note - 69) / 12)
            self.resonance(at + offset, f, level * self.rng.uniform(.8, 1.1), duration,
                           (1, 2.01, 2.78, 4.08, 5.43), 1.35)

    def room(self, wet=.08):
        # Small, diffuse early reflections with a darker progressively spaced tail.
        dry = self.y.copy()
        for delay, amplitude in [(0.012, .29), (.023, .24), (.041, .19), (.067, .13), (.103, .08)]:
            n = int(SR * (delay + self.rng.uniform(-.002, .002)))
            self.y[n:] += band(dry[:-n], 170, 5500) * wet * amplitude

    def finish(self, target_db):
        self.room(.18)
        y = fade(band(self.y, 65, 15000), .0015, .04)
        # Soft saturation around the highest isolated transient, followed by a safe peak.
        y = np.tanh(y / peak(y) * 1.05)
        return (y / peak(y) * 10 ** (target_db / 20)).astype('<f4')


# The base profile is (first real source, secondary recorded source, resonant frequency,
# high cutoff, grit density). Different metal alloys change both the actual take and mode.
MATERIALS = {
    'sand': ('soil-steps', 'cloth-pouch-shake', 150, 6600, 14),
    'soil': ('mud-steps', 'soil-steps', 120, 4900, 9),
    'stone': ('wood-bowl-spoon', 'metal-hammer-hit', 350, 8800, 14),
    'reef': ('wood-twigs-break', 'metal-knife-scrape', 490, 6800, 21),
    'deepstone': ('metal-hammer-hit', 'wood-bowl-spoon', 105, 5500, 18),
    'wood': ('wood-bowl-spoon', 'wood-twigs-break', 235, 6600, 6),
    'door': ('drawer-close', 'floor-creak', 151, 7000, 4),
    'workbench': ('wood-bowl-spoon', 'drawer-close', 180, 6300, 5),
    'fireplace': ('metal-hammer-hit', 'wood-twigs-break', 204, 6800, 12),
    'cauldron': ('metal-hammer-hit', 'metal-fork-scrape', 320, 7700, 5),
    'copper': ('metal-hammer-hit', 'coins-shake', 428, 10300, 7),
    'iron': ('metal-hammer-hit', 'metal-knife-scrape', 282, 8700, 7),
    'cobalt': ('sword-clash', 'metal-fork-scrape', 510, 9500, 7),
    'metal': ('handcuffs-metal-lock', 'metal-knife-scrape', 370, 10000, 4),
    'tool': ('metal-hammer-hit', 'wood-bowl-spoon', 330, 8200, 6),
    'scrap': ('metal-knife-scrape', 'handcuffs-metal-open', 335, 7100, 10),
    'chain': ('handcuffs-metal-lock', 'handcuffs-metal-open', 365, 9000, 7),
    'gears': ('handcuffs-metal-open', 'keyhole-lockbox-turn', 470, 9300, 9),
    'coin': ('coins-shake', 'coin-spin-fall', 610, 12000, 2),
    'glass': ('vial-glass-close', 'bottle-glass-cork', 700, 11400, 2),
    'gem': ('vial-glass-close', 'coinflip', 860, 12000, 4),
    'yellow-gem': ('vial-glass-close', 'coinflip', 985, 12000, 6),
    'orange-gem': ('bottle-glass-cork', 'vial-glass-close', 650, 9400, 6),
    'cloth': ('cloth-pouch-shake', 'quiver-leather-squeeze', 150, 6400, 3),
    'tent': ('cover-paper-tear', 'quiver-leather-squeeze', 145, 5700, 5),
    'thread': ('arrow-feathers', 'cloth-pouch-shake', 200, 8400, 2),
    'rope': ('quiver-leather-squeeze', 'cloth-pouch-shake', 180, 5000, 5),
    'paper': ('book-page', 'cover-paper-tear', 140, 9500, 2),
    'book': ('book-page', 'drawer-close', 180, 6700, 3),
    'leather': ('quiver-leather-squeeze', 'sheath-squeeze', 170, 6200, 3),
    'feather': ('arrow-feathers', 'tin-whistle-whoosh', 380, 9300, 2),
    'bone': ('wood-twigs-break', 'wood-bowl-spoon', 540, 9800, 6),
    'arrow': ('arrow-grab-from-quiver', 'arrow-feathers', 250, 8900, 4),
    'seed': ('coinflip', 'soil-steps', 300, 6700, 5),
    'kelp': ('mud-steps', 'water-drop', 130, 5300, 5),
    'fish': ('mud-steps', 'plastic-bag-pickup', 140, 5000, 4),
    'crab': ('apple-cut', 'wood-twigs-break', 520, 8500, 6),
    'food': ('wood-bowl-spoon', 'water-vial-fill', 190, 5800, 3),
    'trap': ('wood-twigs-break', 'handcuffs-metal-lock', 345, 7600, 8),
    'monolith': ('metal-hammer-hit', 'wood-bowl-spoon', 175, 5200, 15),
    'rope-bundle': ('quiver-leather-squeeze', 'cloth-pouch-shake', 160, 5500, 3),
    'misc': ('cloth-pouch-shake', 'wood-bowl-spoon', 280, 7500, 4),
}

# Named supernatural or unusual items have distinct pitch colors and gestures. These are
# embedded in their recorded object-handling sounds, including scroll vs. bound book.
SIGNATURES = {
    'yellow-gem': ([79, 86], .16), 'orange-gem': ([72, 76, 81], .14),
    'heart-gemstone': ([60, 67, 72, 76], .23), 'lesser-soul': ([64, 69, 76], .24),
    'greater-soul': ([52, 59, 64, 71], .29), 'root-ring': ([50, 57, 62], .17),
    'kraken-heart': ([40, 47, 51], .24), 'glowshroom-torch': ([76, 81, 83], .12),
    'prospectors-brooch': ([77, 84], .15), 'explorers-anklet': ([74, 79], .10),
    'leviathan-fossil': ([45, 57], .14), 'breath-flask': ([72, 79], .13),
    'firebolt': ([67, 70, 74], .13), 'frost-lance': ([78, 85, 90], .16),
    'mend': ([65, 69, 72], .17), 'storm-arc': ([61, 66, 73], .17), 'tidal-pulse': ([57, 64, 69], .16),
    'raft-log-recipe': ([62, 67, 74], .12), 'raft-helm-recipe': ([65, 72, 77], .12),
    'raft-sail-recipe': ([69, 76, 81], .12),
}


def signature(mix, name, at, intensity=1, descending=False):
    key = next((k for k in SIGNATURES if name == k or name in (k + '-tome', k + '-scroll')), None)
    if key is None:
        return
    notes, volume = SIGNATURES[key]
    if descending:
        notes = list(reversed(notes))
    spacing = .047 if name.endswith('-scroll') else .072
    mix.shimmer(at, [(i * spacing, n) for i, n in enumerate(notes)], volume * intensity, .34 if descending else .6)


def handling(mix, action, family, name):
    a, b, freq, hi, grit = MATERIALS[family]
    soft = family in {'cloth', 'thread', 'rope', 'paper', 'book', 'leather', 'feather', 'kelp', 'fish', 'food', 'sand', 'soil', 'tent'}
    weight = .58 if soft else .72
    if action == 'pickup':
        mix.foley(a, .008, weight, 1.12, .27, 110, hi)
        mix.foley(b, .083, .28, 1.2, .22, 180, hi)
        if not soft:
            mix.resonance(.023, freq, .13, .22)
        mix.foley('cloth-pouch-shake', .105, .19, 1.22, .20, 240, 6500)
    elif action == 'drop':
        mix.foley(b, .002, .27, 1.1, .13, 130, hi)
        mix.foley(a, .075, weight, .87, .27, 90, hi)
        mix.fragments(.092, .1, .045, grit, 900, 6700)
        if not soft:
            mix.resonance(.078, freq * .79, .18, .23)
    else:  # Equip / remove wearable
        mix.foley(b, .005, .40, 1.04, .24, 125, hi)
        mix.foley('quiver-leather-squeeze', .065, .28, 1.1, .25, 145, 6500)
        mix.foley(a, .19, .66, 1.1, .25, 105, hi)
        if not soft:
            mix.foley('handcuffs-metal-lock', .24, .20, 1.2, .14, 180, 9000)
            mix.resonance(.19, freq, .12, .21)
    signature(mix, name, .085, .65 if action == 'drop' else 1, action == 'drop')


def terrain(mix, action, name):
    a, b, freq, hi, grit = MATERIALS[name]
    if action == 'mine':
        mix.foley(a, .014, .8, 1.03, .19, 85, hi)
        mix.foley(b, .029, .35, 1.18, .16, 175, hi)
        mix.fragments(.035, .16, .065, grit, 1100, min(9500, hi))
        mix.resonance(.017, freq, .21, .20)
    elif action == 'break':
        mix.foley(a, .005, .83, .82, .32, 75, hi)
        mix.foley(b, .064, .49, .97, .31, 95, hi)
        mix.foley('wood-twigs-break', .035, .38, .91, .19, 170, hi)
        mix.resonance(.014, freq * .64, .29, .42)
        mix.fragments(.07, .38, .11, grit * 2, 800, min(9500, hi), .056)
        signature(mix, name, .13, .9)
    else:
        mix.foley(b, .002, .30, 1.10, .16, 100, hi)
        mix.foley(a, .103, .85, .82, .29, 75, hi)
        mix.resonance(.10, freq * .77, .27, .29)
        mix.fragments(.12, .20, .075, grit, 850, min(9500, hi))
        if name == 'tent':
            mix.foley('wood-twigs-break', .25, .37, 1.2, .19, 190, 7500)
        if name == 'rope-bundle':
            mix.foley('quiver-leather-squeeze', .25, .49, .85, .26, 120, 6500)


CRAFT = {
    'forge': [('metal-hammer-hit', .01, .65, .91), ('metal-hammer-hit', .23, .90, 1.15), ('metal-knife-scrape', .39, .36, .91), ('vial-glass-close', .54, .34, 1.05)],
    'salvage': [('metal-knife-scrape', .01, .5, .78), ('handcuffs-metal-open', .17, .65, 1.1), ('metal-hammer-hit', .38, .8, .82), ('coins-shake', .49, .35, .8)],
    'joinery': [('handsaw-sawing-wood', .0, .53, 1.3), ('wood-bowl-spoon', .22, .65, .9), ('drawer-close', .47, .8, 1.1)],
    'fletch': [('wood-twigs-break', .02, .45, 1.1), ('arrow-feathers', .17, .43, .9), ('arrow-grab-from-quiver', .37, .7, 1.05)],
    'weave': [('cloth-pouch-shake', .0, .55, .85), ('quiver-leather-squeeze', .16, .6, 1.07), ('cloth-pouch-shake', .42, .62, 1.32)],
    'masonry': [('metal-hammer-hit', .02, .6, .71), ('soil-steps', .18, .4, .92), ('wood-bowl-spoon', .37, .8, .71)],
    'cook': [('apple-cut', .0, .5, 1.1), ('compressed-air-spray', .11, .4, .83), ('wood-bowl-spoon', .48, .7, 1.0)],
    'stew': [('water-pour', .01, .5, .85), ('wood-bowl-spoon', .16, .6, 1.04), ('wood-bowl-spoon', .46, .7, .88)],
    'venom': [('arrow-feathers', .0, .47, 1.04), ('water-vial-fill', .16, .54, 1.05), ('vial-glass-close', .49, .66, 1.0)],
    'refill': [('bottle-glass-uncork', .0, .65, 1.18), ('water-vial-fill', .20, .67, 1.06), ('vial-glass-close', .53, .71, 1.1)],
    'assembly': [('handcuffs-metal-open', .0, .5, 1.25), ('keyhole-lockbox-turn', .21, .66, 1.0), ('drawer-close', .50, .8, .91)],
    'perfect': [('metal-hammer-hit', .01, .65, .9), ('metal-hammer-hit', .23, .87, 1.13), ('vial-glass-close', .48, .48, .98)],
    'misc': [('cloth-pouch-shake', .01, .5, 1.1), ('wood-bowl-spoon', .23, .7, .94), ('drawer-close', .45, .55, 1.1)],
}


def craft(mix, name):
    for take, at, volume, speed in CRAFT[name]:
        mix.foley(take, at + mix.rng.uniform(0, .025), volume, speed, .34, 90, 9600)
    if name in ('forge', 'salvage', 'perfect'):
        mix.resonance(.25, 405, .25, .35)
    if name == 'perfect':
        mix.shimmer(.48, [(0, 65), (.07, 72), (.16, 77), (.23, 81)], .19, .6)
    elif name == 'refill':
        mix.resonance(.56, 729, .13, .25)


def consume(mix, name):
    if name in ('raw-fish', 'cooked-fish', 'raw-crab', 'cooked-crab', 'stew'):
        cooked = name.startswith('cooked')
        if name == 'stew':
            mix.foley('wood-bowl-spoon', .005, .55, .96, .17, 120, 7000)
            mix.foley('water-vial-fill', .12, .65, .78, .53, 90, 5100)
            mix.foley('water-drop', .48, .36, .86, .20, 95, 4700)
        else:
            mix.foley('apple-cut', .01, .60, .92 if cooked else .72, .21, 105, 7600 if cooked else 4900)
            if 'crab' in name:
                mix.foley('wood-twigs-break', .05, .55, 1.23, .21, 180, 9000)
            mix.foley('mud-steps', .21, .49, 1.32, .19, 95, 4200)
            mix.foley('apple-cut', .39, .32, 1.02, .18, 110, 4500)
        mix.foley('water-drop', .60, .29, .78, .17, 100, 3400)
    elif name == 'breath-flask':
        mix.foley('bottle-glass-uncork', .01, .7, 1.00, .26, 115, 11500)
        mix.foley('compressed-air-spray', .14, .61, .72, .59, 210, 7100)
        mix.foley('water-vial-fill', .21, .37, 1.09, .50, 120, 5600)
        mix.foley('vial-glass-close', .73, .47, .89, .20, 95, 9000)
        signature(mix, name, .3)
    elif name == 'kelp-dressing':
        mix.foley('mud-steps', .02, .62, .96, .23, 110, 4700)
        mix.foley('cloth-pouch-shake', .14, .57, .9, .38, 150, 6900)
        mix.foley('quiver-leather-squeeze', .36, .57, 1.04, .25, 120, 6400)
        mix.foley('water-drop', .56, .25, 1.03, .19, 110, 5200)
    elif name == 'glowshroom-torch':
        mix.foley('match-light', .015, .64, .94, .36, 180, 9100)
        mix.foley('wood-twigs-break', .14, .36, 1.19, .26, 220, 8500)
        mix.fragments(.23, .53, .072, 25, 3800, 11000, .030)
        signature(mix, name, .23, 1.25)
    else:
        mix.foley('vial-glass-open', .0, .45, .9, .28, 160, 11000)
        mix.foley('tin-whistle-whoosh', .12, .24, .64, .42, 160, 5600)
        if name == 'heart-gemstone':
            mix.resonance(.14, 78, .36, .35)
            mix.resonance(.30, 89, .4, .35)
        elif name == 'greater-soul':
            mix.foley('compressed-air-spray', .08, .27, .55, .68, 130, 4400)
            mix.resonance(.19, 85, .32, .76)
        else:
            mix.foley('water-vial-fill', .17, .3, 1.2, .46, 110, 6400)
        signature(mix, name, .21, 1.9)


def learn(mix, name):
    mix.foley('book-page', .0, .67, .93, .43, 135, 10700)
    mix.foley('cover-paper-tear', .23, .39, 1.16, .29, 220, 9200)
    mix.foley('vial-glass-close', .49, .36, 1.03, .24, 240, 10000)
    signature(mix, name, .34, 1.8)


def loot(mix, rarity):
    mix.foley('cloth-pouch-shake', .01, .58, .95, .24, 130, 8500)
    mix.foley('coins-shake', .10, .65, 1.04, .27, 180, 10600)
    notes = {'common': [69], 'uncommon': [67, 74], 'rare': [64, 71, 76], 'epic': [57, 64, 69, 76, 81]}[rarity]
    mix.shimmer(.13, [(i * .074, n) for i, n in enumerate(notes)], .12 + .025 * len(notes), .5)


def render(task):
    file, family_map = task
    path = ROOT / 'assets/audio' / file
    action = path.parent.name
    name, variant = path.stem.rsplit('-', 1)
    seed = int.from_bytes(hashlib.sha256(file.encode()).digest()[:8], 'little')
    rng = np.random.default_rng(seed)
    family = name if name in MATERIALS else family_map.get(name, 'misc')
    duration = {'pickup': .42, 'drop': .49, 'equip': .58, 'mine': .32, 'break': .64,
                'place': .62, 'craft': .92, 'use': 1.10, 'learn': 1.08, 'loot': .93}[action]
    if name in SIGNATURES or any(name.startswith(k + '-') for k in SIGNATURES):
        if action in ('pickup', 'drop', 'equip'):
            duration += .27
    mix = Mix(rng, duration * rng.uniform(.96, 1.05))
    if action in ('pickup', 'drop', 'equip'):
        handling(mix, action, family, name)
    elif action in ('mine', 'break', 'place'):
        terrain(mix, action, name)
    elif action == 'craft':
        craft(mix, name)
    elif action == 'use':
        consume(mix, name)
    elif action == 'learn':
        learn(mix, name)
    else:
        loot(mix, name)
    # Lower levels for handling and mining so their repeated attacks sit under the score.
    target = {'pickup': -6, 'drop': -6, 'equip': -5.5, 'mine': -6.5, 'break': -3.8, 'place': -4.6,
              'craft': -4.2, 'use': -4.5, 'learn': -4.5, 'loot': -5.0}[action]
    output = mix.finish(target)
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR),
                    '-ac', '1', '-i', 'pipe:0', '-c:a', 'libvorbis', '-q:a', '5', str(path)],
                   input=output.tobytes(), check=True)
    return file


def main():
    query = "import pack,{itemFamilies} from './src/audio/packs/items.js'; console.log(JSON.stringify({pack,itemFamilies}));"
    info = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', query], text=True))
    files = sorted({file for cue in info['pack'].values() for file in cue['files']})
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as workers:
        for i, _ in enumerate(workers.map(render, [(file, info['itemFamilies']) for file in files]), 1):
            if i % 50 == 0 or i == len(files):
                print(f'Rendered {i}/{len(files)}', flush=True)


if __name__ == '__main__':
    main()
