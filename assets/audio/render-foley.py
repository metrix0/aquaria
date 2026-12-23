"""Offline Foley session for Aquaria. See README.md for input recordings and render order."""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
import argparse
import hashlib
import json
import subprocess

import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parent
SR = 48000


def seconds(length):
    return np.arange(round(length * SR)) / SR


def unit(x):
    return x / max(1e-8, np.max(np.abs(x)))


def band(x, lo, hi):
    sos = signal.butter(2, [lo, hi], fs=SR, btype='bandpass', output='sos')
    return signal.sosfilt(sos, x)


@lru_cache(None)
def source(name):
    if '/' in name:
        path = ROOT / name
    else:
        path = next(SAMPLES.glob(name + '.*'))
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-ar', str(SR),
                                   '-ac', '1', '-f', 'f32le', '-'])
    x = unit(np.frombuffer(raw, dtype='<f4').astype(float))
    return x[max(0, np.flatnonzero(abs(x) > .025)[0] - 160):]


# Recorded materials from world-ui/sources.csv and the local movement and combat packs.
BANK = {
    'rock': ['sfx100v2_stones_0' + i for i in '123'],
    'crack': ['wood_cracking_0' + i for i in '123'],
    'snap': ['wood_breaking_01', 'wood_breaking_02'],
    'block': ['wood_hammer_01', 'wood_hammer_02', 'wood_slam_01'],
    'metal': ['metal_hit_03', 'metal_hit_02', 'metal-clang'],
    'links': ['keys_01', 'keys_02', 'keys_03'],
    'cloth': ['cloth1', 'cloth2', 'cloth3', 'cloth4'],
    'splash': ['splash_01', 'splash_06', 'splash_12'],
    'fin': [f'movement/swim-surface-0{i}.ogg' for i in '1234'],
    'wet': [f'movement/swim-stroke-0{i}.ogg' for i in '1234'],
    'surf': [f'movement/water-exit-0{i}.ogg' for i in '1234'],
    'rope': [f'movement/climb-rope-0{i}.ogg' for i in '1234'],
    'heel': [f'movement/footstep-stone-0{i}.ogg' for i in '1234'],
    'deck': [f'movement/footstep-wood-0{i}.ogg' for i in '1234'],
    'heavy': [f'movement/land-heavy-0{i}.ogg' for i in '1234'],
    'swing': [f'combat/melee-fist-swing-{i}.ogg' for i in '123'],
    'bow': [f'combat/bow-release-{i}.ogg' for i in '1234'],
    'chain': [f'combat/melee-morningstar-windup-{i}.ogg' for i in '123'],
    'blade': [f'combat/melee-iron-sword-swing-{i}.ogg' for i in '1234'],
    'grit': ['creatures/source/stone.ogg'],
    'frog': ['creatures/source/frog.ogg'],
    'wing': ['creatures/source/bat.wav'],
    'whale': ['creatures/source/whale.ogg'],
}


class Take:
    def __init__(self, file, index, duration):
        self.rng = np.random.default_rng(int.from_bytes(hashlib.sha256(file.encode()).digest()[:8], 'little'))
        self.index = index
        self.x = np.zeros(round(duration * SR))
        self.duration = duration

    def layer(self, x, at, gain):
        start = round(at * SR)
        n = min(len(x), len(self.x) - start)
        if n < 2:
            return
        y = unit(x[:n]) * gain
        fade = min(n // 3, 900)
        y[:min(75, fade)] *= np.linspace(0, 1, min(75, fade))
        y[-fade:] *= np.linspace(1, 0, fade)
        self.x[start:start+n] += y

    def play(self, name, at, gain, rate=1, hi=6400, length=.55, reverse=False, lo=66):
        choices = BANK.get(name, [name])
        x = source(choices[self.index % len(choices)])
        speed = rate * self.rng.uniform(.935, 1.065)
        n = int(SR * length * speed)
        # Sample different passages of long ambiences, keep attacks of short takes.
        start = 0
        if name in ('grit', 'frog', 'wing', 'whale') and len(x) > n:
            starts = self.rng.integers(0, len(x)-n, 5)
            start = max(starts, key=lambda i: np.max(np.abs(x[i:i+n])))
        x = x[start:start+n]
        if reverse:
            x = x[::-1]
        y = np.interp(np.arange(0, len(x), speed), np.arange(len(x)), x)
        self.layer(band(y, lo, hi), at, gain)

    def rush(self, at, length, gain, lo, hi, crest=.22):
        t = seconds(length) / length
        env = np.interp(t, [0, crest, 1], [0, 1, 0]) ** 1.7
        noise = band(self.rng.normal(size=len(t)), lo, hi)
        self.layer(noise * env, at, gain)

    def strike(self, at, gain, hz, decay=.05):
        # Short, irregular modes underneath recorded contacts. No pitch glides.
        t = seconds(decay * 5)
        x = np.zeros_like(t)
        for i, ratio in enumerate([1, 1.48, 2.31, 3.82, 6.14]):
            f = hz * ratio * self.rng.uniform(.96, 1.04)
            x += np.sin(2*np.pi*f*t) * np.exp(-t * (1+i*.27) / decay) / (1+i*.55)
        self.layer(x, at, gain)

    def chime(self, at, gain, hz, decay=.24):
        t = seconds(4 * decay)
        partials = [(1, 1), (2.003, .35), (2.72, .12), (4.15, .06)]
        x = sum(a * np.sin(2*np.pi*hz*r*t) * np.exp(-t*np.sqrt(r)/decay) for r, a in partials)
        self.layer(x * np.minimum(1, t/.013), at, gain)

    def finish(self, target, room=.09):
        dry = self.x.copy()
        for delay, weight in [(.027, 1), (.058, .64), (.113, .4), (.183, .21)]:
            n = int(delay * SR)
            self.x[n:] += dry[:-n] * room * weight
        x = band(self.x, 48, 11400)
        t = seconds(self.duration)
        x *= np.minimum(1, t/.005) * np.minimum(1, (t[-1]-t)/.047)
        assert np.max(abs(x)) > 1e-5
        # Match the loudest 100 ms across takes, including a presence weighting.
        # Keep short transients under the peak cap without flattening the tail.
        x = np.tanh(unit(x) * 1.3)
        y = x + .55 * band(x, 1700, 14000)
        energy = np.add.reduceat(y*y, np.arange(0, len(y), 480))
        level = np.sqrt(np.max(np.convolve(energy, np.ones(10))) / 4800)
        gain = min(.68 / max(abs(x)), 10**(target/20) / level)
        return x * gain


def write(file, x):
    channels = 1 if x.ndim == 1 else 2
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(channels),
                    '-i', '-', '-c:a', 'libvorbis', '-q:a', '5', str(ROOT / file)],
                   input=x.astype('<f4').tobytes(), check=True)


# Physical signatures: primary material, secondary articulation, playback rate, body resonance.
SPECIES = {
    'ambient-ant': ('crack', 'cloth', 1.72, 470),
    'ambient-spider': ('rock', 'crack', 1.50, 420),
    'ambient-bat': ('cloth', 'wing', 1.45, 345),
    'crab': ('rock', 'block', 1.27, 260),
    'fish': ('fin', 'wet', 1.38, 214),
    'reef-snapper': ('surf', 'crack', 1.11, 164),
    'lanternfish': ('wet', 'fin', .91, 189),
    'mermaid': ('fin', 'splash', .70, 220),
    'jellyfish': ('wet', 'surf', 1.06, 135),
    'squid': ('fin', 'wet', .73, 118),
    'shark': ('surf', 'heavy', .58, 87),
    'pink-dolphin': ('surf', 'wing', 1.04, 165),
    'lionfish': ('wet', 'crack', 1.23, 240),
    'pufferfish': ('fin', 'splash', .92, 130),
    'bone-parasite': ('rock', 'surf', .63, 101),
    'spider': ('crack', 'rope', 1.24, 253),
    'scorpion': ('rock', 'crack', 1.07, 218),
    'blood-bat': ('cloth', 'wing', 1.06, 160),
    'archer': ('bow', 'rock', .93, 209),
    'miner': ('grit', 'metal', .79, 123),
    'hammer': ('heavy', 'chain', .68, 83),
    'greatsword': ('blade', 'chain', .85, 126),
    'armored-skeleton': ('chain', 'rock', .85, 172),
    'mimic': ('block', 'snap', .81, 108),
    'cannibal-spear': ('swing', 'block', .85, 151),
    'cannibal-bow': ('bow', 'cloth', 1.09, 174),
    'shaman': ('rope', 'rock', .68, 138),
    'frog': ('frog', 'fin', 1.0, 167),
    'cave-frog': ('frog', 'wet', .77, 130),
    'worm': ('grit', 'heavy', .52, 77),
    'giant-spider': ('crack', 'rope', .61, 108),
    'tribal-brute': ('heavy', 'block', .66, 90),
    'jade-serpent': ('rope', 'rock', .67, 112),
    'temple-guardian': ('grit', 'chain', .58, 87),
    'temple-priest': ('cloth', 'wet', .64, 124),
    'ghost': ('cloth', 'gongHit_f', .66, 123),
    'captain-ghost': ('chain', 'gongHit_f', .54, 91),
    'pirate-skeleton': ('rock', 'blade', .97, 170),
    'pirate-captain': ('blade', 'links', .72, 130),
    'false-warden': ('heavy', 'chain', .67, 94),
    'false-wayfarer': ('bow', 'blade', .84, 164),
    'false-scholar': ('cloth', 'swing', .73, 138),
    'gatekeeper': ('grit', 'heavy', .45, 71),
    'kraken': ('surf', 'whale', .42, 68),
}
AQUATIC = {'fish', 'reef-snapper', 'lanternfish', 'mermaid', 'jellyfish', 'squid', 'shark',
           'pink-dolphin', 'lionfish', 'pufferfish', 'bone-parasite', 'kraken'}
ETHEREAL = {'mermaid', 'lanternfish', 'ghost', 'captain-ghost', 'temple-priest', 'false-scholar', 'shaman'}
CHITIN = {'spider', 'scorpion', 'bone-parasite', 'giant-spider', 'jade-serpent', 'crab'}
# Retain the dedicated Kraken entrance, phase changes and wet tentacle recordings.
KRAKEN = {'intro', 'enrage', 'death', 'implosion', 'telegraph', 'hit', 'release', 'attack',
          'grab', 'tackle', 'breach', 'dive'}


def creature(file, index, kind, action):
    if kind == 'kraken' and action in KRAKEN:
        return
    if action in {'cannon', 'cannon-impact', 'cannon-splash', 'fuse', 'sink'}:
        return pirate(file, index, action.removeprefix('cannon-'), True)
    first, detail, speed, pitch = SPECIES[kind]
    big = action in {'intro', 'enrage', 'rage', 'summon', 'territory'}
    magic = action in {'wave', 'blink', 'orb', 'bolt', 'hyper-beam', 'mark', 'horizon', 'feast', 'shock', 'burst'}
    slow = action in {'dive', 'burrow', 'devour-pull', 'ink-burst', 'beast', 'transform', 'eruption', 'grab'}
    length = 2.5 if action == 'intro' else 1.68 if big else 1.19 if slow or magic else {
        'idle': .56, 'alert': .54, 'telegraph': .5, 'hit': .33, 'death': .93, 'attack': .48,
    }.get(action, .73)
    take = Take(file, index, length)
    play, rush, strike = take.play, take.rush, take.strike
    water = kind in AQUATIC
    attack = action in {'attack', 'slash', 'cleave', 'strike', 'devour-lash', 'bite', 'dart', 'web', 'venom'}
    heavy = action in {'slam', 'bash', 'eruption', 'fist', 'devour-bite', 'counter', 'grab', 'hand'}
    rate = speed * take.rng.uniform(.95, 1.05)
    # Smaller creatures displace less air. Broad sweeps belong to melee,
    # rattles to shells, a soft undertow to submerged creatures.
    air = 490 + pitch * 3 if water else 660 + pitch * 6
    roll = kind in {'gatekeeper', 'temple-guardian', 'false-warden', 'tribal-brute', 'hammer', 'worm'}
    if big:
        # A low arrival and two staggered foreground gestures over a resonant tail.
        if roll:
            play('heavy', .01, .76, rate, 1900, .86)
            play('rock', .25, .48, rate, 3100, .76)
            strike(.04, .49, pitch, .17)
        elif kind in ETHEREAL:
            take.chime(.42, .27, 329.63 if kind == 'false-scholar' else 220, .53)
            rush(.01, length*.72, .42, 121, 1020, .39)
        elif kind == 'pirate-captain':
            play('metal_falling_01', .15, .65, .63, 4700, 1.58)
        elif kind == 'false-wayfarer':
            for i, note in enumerate([293.66, 440, 587.33]):
                take.chime(.07 + .115*i, .35, note, .39)
                play('bow', .021 + .115*i, .4, .73+i*.14)
        rush(.012, length*.93, .49, 54, pitch*2.9, .18)
        play('gongHit_f', .04, .32 if roll or kind in ETHEREAL else .12, .38 + pitch/400, 1200, length-.04)
        for at, level in [(.11, .74), (.49, .42)]:
            play(first, at, level, rate*.8, 3900, .92)
            play(detail, at+.08, .23, rate*.71, 2300, .78)
    elif action == 'telegraph':
        # Rising intake stops just before the strike.
        play(first, .005, .82, rate, 3900, .4, reverse=True)
        play(detail, .10, .42, rate, 2800, .3)
        rush(.01, take.rng.uniform(.37, .47), .37, 105, air, .74)
        if roll:
            play('grit', .05, .61, rate, 1500, .32)
    elif action in {'idle', 'alert', 'flee'}:
        play(first, .008, .55, rate, 3800, .43)
        play(detail, .064, .20, rate, 2600, .32)
        rush(.008, .39, .14, 115, air, .46 if action == 'idle' else .19)
        if action == 'alert':
            play(first, .16, .48, rate*1.24, 4100, .22)
    elif action in {'death', 'hit'}:
        fall = action == 'death'
        play('heavy' if pitch < 122 else 'heel', .006, .52 if roll else .28, .86 if fall else 1.15, 1900)
        play(first, .009, .62, rate*(.81 if fall else 1.20), 5100)
        play(detail, .06 if fall else .025, .25, rate, 3700, .32)
        strike(.012, .23, pitch, .036)
        if fall:
            landing = 'fin' if water else 'heavy' if roll else 'rock' if kind in CHITIN else 'cloth'
            play(landing, .17, .48, rate, 3100)
            play(first, .30, .26, rate*.7, 2200)
            rush(.09, .74, .27, 78, 680)
    elif magic:
        if action in {'shock', 'bolt', 'hyper-beam'}:
            arc(take, action)
        else:
            play('surf' if water or action == 'wave' else first, .01, .63, rate, 4900)
            rush(.008, .71, .46, 110, air, .20)
            take.chime(.035, .24, 293.66 if action in {'orb', 'mark', 'blink'} else 196)
            take.chime(.13, .11, 440, .16)
            if action in {'wave', 'burst'}:
                play('heavy', .08, .47, .68, 1800)
    elif heavy:
        play('heavy', .002, .85, .71, 3300)
        play('snap' if action in {'hand', 'grab', 'devour-bite'} else 'rock', .02, .59, rate, 4700)
        strike(.019, .38, 76, .115)
        rush(.016, length*.88, .49, 59, 760, .11)
        play(first, .082, .46, rate, 3400)
        if action in {'slam', 'eruption'}:
            for at in [.15, .26, .39]:
                play('rock', at, .29, take.rng.uniform(.52, 1.2), 3900)
    elif attack or action in {'arrow', 'overdraw'}:
        play('swing', .005, .30 if water or kind in CHITIN else .54, rate, 5400)
        rush(.01, .28, .26, 120, air, .27)
        play(first, .038, .82, rate*1.14, 5600, .32)
        play(detail, .069, .25, rate, 4100, .24)
        if action in {'bite', 'devour-lash'}:
            play('snap', .061, .62, .81, 4100)
            strike(.069, .25, 112)
        if action in {'arrow', 'overdraw'}:
            play('bow', .025, .76, 1.14 if action == 'arrow' else .72)
    else:
        reverse = action in {'inflate', 'devour-pull', 'wake'}
        play(first, .006, .64, rate, 5500, length*.78, reverse)
        play(detail, .09, .32, rate, 3500, length*.63)
        rush(.01, length*.88, .39, 89, 1480, .69 if reverse else .24)
        if action in {'burrow', 'transform', 'wake'}:
            play('rock' if action == 'burrow' else 'fin' if action == 'transform' else 'rope', .19, .53, .71)
        if action in {'leap', 'breach', 'ink-burst', 'devour-pull'}:
            play('surf', .15, .7, .69 if action == 'breach' else 1.16)
    if kind in CHITIN and action != 'hit':
        # Uneven claw ticks, with a longer hiss for serpents.
        for i in range(6 if big else 3):
            play('crack', .02+i*.068+take.rng.uniform(0, .026), .36/(1+i*.23), rate*1.2, 5200, .063)
        if kind == 'jade-serpent':
            rush(.014, length*.75, .48, 920, 4140, .31)
        elif big:
            for i in range(4):
                play('rock', .49 + .17*i, .57, rate*(1.2-.13*i), 4100)
            rush(.014, length*.67, .28, 410, 1750, .45)
    if kind in ETHEREAL and action != 'hit':
        base = {'mermaid': 392, 'lanternfish': 523, 'ghost': 196, 'captain-ghost': 147,
                'temple-priest': 220, 'false-scholar': 294, 'shaman': 165}[kind]
        take.chime(.047, .26, base, length*.28)
        if big:
            take.chime(.24, .11, base*1.5, .46)
            play('gongHit_f', .37, .29, .87, 2400, 1.41, True)
    if kind in {'ambient-bat', 'blood-bat', 'pink-dolphin'} and action != 'hit':
        play('wing', .066, .105, .81, 4900, .105)
        if not water:
            play('cloth', .16, .39, 1.59, 4100, .18)
    if water:
        rush(.002, length*.74, .27, 75, 730, .21)
        if big or kind == 'kraken':
            play('fin', .061, .48, .58, 3200, .87)
    target = -16 if big or heavy else -21 if action in {'hit', 'flee'} else -24 if action == 'idle' else -18
    if kind.startswith('ambient-') or kind in {'fish', 'crab'}:
        target -= 3
    return take.finish(target, room=.28 if big or kind in ETHEREAL else .105)


def arc(take, action):
    # An initial flash, a cluster of irregular electrical snaps and a low air concussion.
    beam = action == 'hyper-beam'
    long = beam or action == 'cast'
    for i in range(23 if beam else 8 if long else 5):
        at = .012 + i * take.rng.uniform(.019, .033)
        take.rush(at, take.rng.uniform(.009, .042), .8/(1+i*.13), 670, 7800, .08)
    take.play('snap', .012, .61, 1.33, 6900)
    take.play('heavy', .032, .66, .64 if long else 1.06, 2300)
    take.rush(.011, .81 if long else .39, .55, 98, 1480, .21)
    if action == 'impact' or beam:
        take.rush(.015, .89, .65, 57, 411, .09)
        take.strike(.033, .25, 80, .12)
    if long:
        take.chime(.05, .13, 196 if beam else 392, .18)


def pirate(file, index, action, boss):
    take = Take(file, index, {'sink': 3.36, 'fuse': .86, 'splash': 1.2}.get(action, 1.58))
    play, rush = take.play, take.rush
    if action == 'fuse':
        rush(.005, .81, .51, 1030, 5600, .67)
        for i in range(9):
            play('crack', .01+i*.081, .27, take.rng.uniform(1.2, 1.8), 6400, .051)
    elif action == 'sink':
        play('snap', .03, .74, .48, 4700)
        play('heavy', .16, .68, .43, 1600, 1.37)
        play('snap', .52, .56, .68)
        play('surf', .79, .92, .54, 4200, 1.39)
        play('fin', 1.29, .54, .38, 3600, 1.64)
        rush(.03, 3.18, .58, 55, 530, .31)
    elif action == 'splash':
        play('surf', .005, .91, .69, 5200, .88)
        play('fin', .094, .42, 1.11)
        rush(.01, 1.03, .42, 85, 1300, .13)
    else:
        play(f'cannon_0{index+1}', .005, .78, .74 if boss else .96, 5900, 1.23)
        play('snap' if action == 'impact' else 'heavy', .034, .61, .69)
        rush(.005, 1.49, .66, 48, 353, .054)
        take.strike(.025, .38, 68, .13)
        if action == 'impact':
            play('rock', .14, .43, .73)
    return take.finish(-21 if action == 'fuse' else -16, room=.2)


MATERIALS = {
    'stone': ('rock', 'grit', .92, 213),
    'reef': ('rock', 'fin', 1.34, 310),
    'deepstone': ('grit', 'rock', .63, 121),
    'sand': ('cloth', 'grit', .89, 144),
    'soil': ('grit', 'cloth', 1.26, 115),
    'wood': ('block', 'crack', .93, 171),
    'door': ('block', 'lock_open_01', .77, 135),
    'workbench': ('block', 'deck', .72, 133),
    'tent': ('cloth', 'rope', .84, 154),
    'fireplace': ('rock', 'crack', .74, 132),
    'cauldron': ('metal', 'metal_slam_01', .68, 183),
    'metal': ('metal', 'links', .87, 299),
    'tool': ('block', 'metal', 1.15, 244),
    'copper': ('rock', 'metal', .92, 295),
    'iron': ('rock', 'metal', .72, 236),
    'cobalt': ('rock', 'metal', 1.17, 387),
    'monolith': ('grit', 'rock', .54, 86),
    'trap': ('metal', 'crack', 1.12, 306),
    'yellow-gem': ('rock', 'glass-clink', .97, 329),
    'orange-gem': ('rock', 'glass-clink', .85, 262),
    'kelp': ('cloth', 'surf', 1.24, 198),
    'rope-bundle': ('rope', 'cloth', .84, 122),
}
METALS = {'iron', 'copper', 'cobalt', 'metal', 'tool', 'cauldron', 'trap'}


def material(file, index, action, name):
    first, second, rate, pitch = MATERIALS[name]
    length = {'mine': .31, 'break': .71, 'place': .46}.get(action, .39)
    t = Take(file, index, length)
    rate *= t.rng.uniform(.94, 1.08)
    if action in {'pickup', 'drop', 'equip'}:
        pickup = action == 'pickup'
        t.play('cloth', .002, .53, 1.34, 3100, .22, reverse=pickup)
        t.play(first, .041 if pickup else .013, .67, rate*1.24, 4400, .21)
        t.play(second, .064, .31, rate*1.23, 3900, .17)
        if action == 'equip':
            t.play('lock_open_01', .088, .47, 1.28, 4600, .24)
        else:
            t.strike(.065 if pickup else .023, .21, pitch*(1.33 if pickup else .76), .028)
        return t.finish(-18.5 if action == 'equip' else -20)
    broken = action == 'break'
    soft = name in {'soil', 'sand', 'kelp', 'tent', 'rope-bundle'}
    if action == 'place':
        t.play('deck' if first == 'block' else 'heel', .006, .67, .8, 2100)
        t.play(first, .026, .74, rate, 4400, .29)
        t.play(second, .088, .36, rate, 3700, .29)
        t.strike(.019, .25, pitch*.67, .049)
        return t.finish(-17.7)
    # A short tool contact, then fragments scattering only when the block gives way.
    t.play('heel' if soft else 'block', .005, .51, rate*1.17, 3100, .16)
    t.play(first, .014, .76, rate, 5300, .27)
    t.play(second, .021, .41, rate, 4900, .23)
    t.strike(.014, .28, pitch, .032)
    if name in METALS:
        t.strike(.017, .14, pitch*3.8, .061)
    if broken:
        t.play('heavy', .024, .56, .92, 1600)
        debris = 'snap' if first == 'block' else 'crack' if soft else 'rock'
        for at, level in [(.048, .76), (.13, .51), (.235, .31), (.37, .18)]:
            t.play(debris, at+t.rng.uniform(-.015, .015), level, t.rng.uniform(.66, 1.34), 5900, .22)
        if name.endswith('gem'):
            t.chime(.098, .27, 659.25 if name == 'yellow-gem' else 523.25, .145)
    return t.finish(-15.9 if broken else -19.2)


def inventory(file, index, action, name):
    if action == 'use' and name in {'heart-gemstone', 'greater-soul', 'lesser-soul', 'glowshroom-torch'}:
        t = Take(file, index, 1.11)
        base = {'heart-gemstone': 329.63, 'greater-soul': 392, 'lesser-soul': 293.66, 'glowshroom-torch': 440}[name]
        t.play('crack' if name == 'glowshroom-torch' else 'glass-clink', .008, .34, .79, 4900)
        t.rush(.011, .68, .21, 230, 1790, .31)
        for i, ratio in enumerate([1, 1.5, 2]):
            t.chime(.031+.087*i, .21/(1+i*.2), base*ratio, .246)
        return t.finish(-17.9, .22)
    if action == 'craft' and name in {'refill', 'fletch'}:
        t = Take(file, index, .82)
        if name == 'refill':
            t.play('wet', .02, .66, .77)
            t.play('fin', .14, .42, 1.08)
            t.play('glass-clink', .46, .21, .73, 3400)
        else:
            t.play('cloth', .01, .43, .98, 3100)
            t.play('crack', .19, .52, .83, 4100)
            t.play('bow', .32, .56, 1.27, 3900)
        return t.finish(-19)
    if name in MATERIALS and action in {'mine', 'break', 'place', 'pickup', 'drop', 'equip'}:
        return material(file, index, action, name)
    if action in {'pickup', 'drop', 'equip'}:
        book = name.endswith(('-tome', '-recipe', '-scroll')) or name in {'paper', 'book', 'explorers-map'}
        if book or name in {'feather', 'cloth', 'thread', 'rope', 'packed-raft', 'padded-leg-wraps', 'leather'}:
            t = Take(file, index, .62)
            t.play('cloth', .008, .64, 1.13, 3700)
            t.play('book-flip' if book else 'rope', .024, .34, .81, 4200, .32)
            if name.endswith('-tome'):
                t.play('block', .082, .36, .85, 2100)
            if name.endswith(('-tome', '-scroll', '-recipe')):
                note = {'firebolt': 329.63, 'frost': 493.88, 'storm': 293.66, 'tidal': 392, 'mend': 440}.get(name.split('-')[0], 523.25)
                t.chime(.063, .14, note if action == 'pickup' else note*.75, .122)
            return t.finish(-20)
    if action == 'learn':
        t = Take(file, index, 1.14)
        t.play('book-flip', .01, .46, .68, 4200)
        t.play('cloth', .026, .57, .89, 2700)
        final = {'raft-log-recipe': 587.33, 'raft-helm-recipe': 659.25, 'raft-sail-recipe': 783.99}[name]
        for i, note in enumerate([293.66, 440, final]):
            t.chime(.075+.096*i, .27, note, .23)
        return t.finish(-17)
    if action == 'craft' and name in {'forge', 'salvage', 'joinery', 'masonry', 'weave', 'perfect'}:
        t = Take(file, index, .96)
        metal = name in {'forge', 'salvage', 'perfect'}
        sound = 'metal' if metal else {'joinery': 'block', 'masonry': 'rock', 'weave': 'cloth'}[name]
        for at, rate in [(.01, .86), (.19, .97), (.42, 1.09)]:
            t.play(sound, at, .64, rate, 4600, .29)
            t.play('cloth' if name == 'weave' else 'block', at+.01, .52, rate*.86, 3000)
            if metal:
                t.strike(at+.012, .16, 632*rate, .061)
        if name == 'perfect':
            t.chime(.45, .25, 587.33, .16)
            t.chime(.54, .21, 880, .14)
        return t.finish(-17.5)


def movement(file, index, action):
    mode, _, surface = action.partition('.')
    if mode == 'crawl' or (mode in {'run', 'footstep'} and surface in {'sand', 'soil', 'reef'}):
        t = Take(file, index, .36)
        crawl = mode == 'crawl'
        rate = 1.1 if mode == 'run' else .94
        dry = surface in {'sand', 'soil'}
        t.play('cloth' if crawl else 'heel', .007, .54, rate, 2100, .22)
        if dry:
            t.play('grit', .025, .45, 1.51 if surface == 'sand' else .92, 4900, .18)
            t.rush(.01, .22, .37 if surface == 'sand' else .19, 590, 4800, .29)
        else:
            material = {'wood': 'deck', 'stone': 'heel', 'reef': 'rock', 'deepstone': 'grit'}[surface]
            t.play(material, .035, .48, rate, 3800, .22)
            if surface == 'reef':
                t.play('fin', .054, .14, 1.38, 3500, .15)
        if crawl:
            t.play('rope', .105, .34, 1.12, 3100, .19)
        return t.finish(-24 if crawl else -22 if mode == 'footstep' else -21.5)
    if mode == 'grapple' and surface != 'reel':
        t = Take(file, index, .48)
        if surface == 'attach':
            t.play('rock', .008, .58, .97)
            t.play('block', .018, .87, .81, 3700)
            t.play('metal', .022, .42, .73, 4900)
            t.strike(.022, .18, 690, .059)
        else:
            launch = surface == 'launch'
            t.play('swing' if launch else 'rope', .002, .76, 1.16, 4400)
            t.play('chain', .021, .38, 1.25, 5100, .31)
            t.play('bow' if launch else 'links', .016, .52, .86, 4200)
        return t.finish(-17.6 if surface == 'attach' else -19)
    if action in {'land.light', 'flutter', 'jump'}:
        t = Take(file, index, .33)
        if action == 'flutter':
            t.play('cloth', .003, .61, 1.44, 3700, .18)
            t.play('cloth', .098, .31, 1.20, 3200, .19, True)
            t.rush(.009, .29, .4, 390, 3700, .35)
        else:
            t.play('heel', .002, .67, 1.02, 3100)
            t.play('cloth', .012, .33, 1.22, 3900, .26)
            if action == 'jump':
                t.play('swing', .029, .32, .98, 3100)
                t.rush(.006, .26, .29, 210, 2600, .35)
        return t.finish(-21)


def effect(file, index, group, name):
    if group == 'items':
        return inventory(file, index, *name.split('.'))
    if group == 'movement':
        return movement(file, index, name)
    if group == 'combat':
        return combat(file, index, name)
    if group in {'world', 'raft', 'ui'}:
        return world(file, index, name)


def combat(file, index, action):
    if action.startswith('spell.storm-arc.') or action == 'skill.hyper-beam':
        t = Take(file, index, .56 if action.endswith('chain') else 1.16)
        arc(t, action.split('.')[-1])
        return t.finish(-19 if action.endswith('chain') else -15.8, .21)
    if action in {'impact.metal', 'impact.armor', 'shield.block', 'shield.brace', 'shield.parry'}:
        brace = action == 'shield.brace'
        parry = action == 'shield.parry'
        t = Take(file, index, .69 if parry else .47)
        t.play('block', .006, .83, .81, 3400)
        t.play('chain' if brace else 'metal', .022, .42, .85, 5200, .29)
        t.play('rope' if brace else 'rock', .04, .46, .87, 3900, .32)
        t.strike(.022, .31, 160, .054)
        if parry:
            t.chime(.027, .24, 783.99, .17)
            t.play('blade', .04, .49, 1.19)
        return t.finish(-19.5 if brace else -16.8)
    if action in {'snare', 'poison.tick', 'skill.catch-ally', 'relic.root-ring.bind'}:
        t = Take(file, index, .59)
        poison = action == 'poison.tick'
        t.play('fin' if poison else 'rope', .005, .69, 1.21, 4100, .38)
        t.play('crack' if action != 'skill.catch-ally' else 'cloth', .036, .55, .86, 4200)
        t.play('wet' if poison else 'heel', .06, .48, 1.12, 3200)
        if action == 'relic.root-ring.bind':
            t.play('snap', .10, .52, .66, 3800)
        return t.finish(-21 if poison else -18)
    if action.startswith('spell.firebolt'):
        cast = action.endswith('cast')
        t = Take(file, index, 1.05)
        t.play('swing' if cast else 'heavy', .006, .68, .8, 2900)
        t.rush(.014, .65 if cast else .93, .84, 70, 1140, .25 if cast else .08)
        t.rush(.022, .72, .36, 630, 4800)
        for i in range(7):
            t.play('crack', .015+i*.082, .32/(1+i*.3), t.rng.uniform(.81, 1.6), 6200)
        if not cast:
            t.strike(.024, .32, 81, .119)
        return t.finish(-16.2, .17)
    # Spell and class feedback share a struck-glass palette. Keep the notes
    # behind the gesture so repeated spells and the score can coexist.
    motifs = {
        'spell.mend.cast': ('fin', 329.63, 493.88),
        'spell.mend.receive': ('wet', 493.88, 659.25),
        'spell.frost-lance.cast': ('blade', 587.33, 880),
        'skill.hunters-mark.ready': ('bow', 440, 659.25),
        'skill.hunters-mark.hit': ('heavy', 330, 220),
        'skill.horizon-shot': ('bow', 293.66, 587.33),
        'skill.feast.spinach': ('fin', 392, 493.88),
        'skill.feast.carrot': ('fin', 293.66, 440),
        'skill.feast.garlic': ('wet', 329.63, 523.25),
        'skill.aegis-aura': ('chain', 196, 293.66),
        'skill.confusing-touch': ('fin', 493.88, 349.23),
        'skill.lifesteal': ('wet', 329.63, 246.94),
    }
    if action in motifs:
        sound, a, b = motifs[action]
        t = Take(file, index, 1.02)
        t.play(sound, .006, .61, 1.06, 4300)
        t.rush(.008, .53, .49, 142, 2100, .26)
        t.chime(.018, .18, a)
        t.chime(.116, .135, b, .203)
        if action in {'skill.horizon-shot', 'spell.frost-lance.cast'}:
            t.play('swing', .04, .49, 1.14)
            t.play('links', .08, .18, 1.35, 5300)
        return t.finish(-18.6, .24)


def plank(t, at, rate, level):
    # Hull flex is wood fibres, rope friction and a muted timber knock.
    # Avoid the stock squeaky door that used to repeat on every helm action.
    t.play('crack', at, level*.66, rate*.49, 3300)
    t.play('rope', at+.03, level, rate*.67, 1760, .56)
    t.play('deck', at+.073, level*.53, rate*.72, 1650)
    t.play('wood_squeak_01', at+.054, level*.32, rate*.47, 1570, .43)


def onboard(file, leak):
    t = Take(file, 0, 12 if leak else 18)
    stereo = np.zeros((len(t.x), 2))
    # Wrap each independent event through the seam, including its decay.
    for i in range(15 if leak else 9):
        at = int(t.rng.uniform(0, t.duration) * SR)
        side = t.rng.uniform(-.48, .48)
        sound = Take(file + str(i), i, 1.18)
        if leak:
            sound.play('fin', .01, .41, t.rng.uniform(.74, 1.46), 3400, .54)
            sound.play('splash', .09, .56, t.rng.uniform(.72, 1.35), 3200, .48)
        else:
            plank(sound, .014, t.rng.uniform(.63, 1.14), .75)
            if i % 3 == 0:
                sound.play('crack', .35, .22, .49, 2100)
        x = sound.finish(-17) * t.rng.uniform(.47, 1)
        frames = (at + np.arange(len(x))) % len(stereo)
        stereo[frames] += x[:, None] * np.sqrt([(1-side)*.5, (1+side)*.5])
    return unit(stereo) * (.37 if leak else .43)


def world(file, index, action):
    if action == 'belfry.howl':
        t = Take(file, index, 4.65)
        # A distant, answering ocean call with two slowly diverging registers.
        for rate, delay, level in [(.21, .016, .46), (.32, .27, .19)]:
            wave = source('creatures/source/whale.ogg')
            z = seconds(4.1)
            index_at = SR * (1.17 + rate*(z - .053*z*z))
            call = np.interp(index_at, np.arange(len(wave)), wave)
            t.layer(band(call, 65, 870) * np.sin(np.pi*z/4.1)**1.6, delay, level)
        t.rush(.04, 4.51, .53, 61, 410, .37)
        t.play('gongHit_f', .42, .22, .48, 740, 3.91)
        return t.finish(-17, .34)
    if action in {'reclaim', 'sign', 'teleport'}:
        t = Take(file, index, 1.54 if action != 'sign' else .61)
        if action == 'sign':
            t.play('cloth', .012, .44, 1.19, 2900)
            t.play('block', .034, .46, 1.29, 3500)
            t.chime(.063, .11, 587.33, .105)
        elif action == 'reclaim':
            t.play('snap', .007, .62, .83, 4800)
            t.play('chain', .064, .42, 1.01)
            t.play('rope', .19, .47, .97)
            t.play('block', .37, .55, .83)
        else:
            t.play('fin', .027, .29, .67, 3400, .53, True)
            t.rush(.009, 1.13, .4, 140, 1930, .46)
            for i, note in enumerate([293.66, 440, 587.33]):
                t.chime(.27+.11*i, .14, note, .21)
        return t.finish(-19 if action == 'sign' else -17.8, .19)
    if action in {'creaks', 'leak.loop'}:
        return onboard(file, action == 'leak.loop')
    if action.startswith('pirate.') and action not in {'pirate.approach', 'pirate.board'}:
        return pirate(file, index, action.split('.')[1], False)
    if action in {'chest.open', 'mimic.open', 'door.wood'}:
        mimic = action == 'mimic.open'
        t = Take(file, index, .92)
        t.play('lock_open_01', .004, .69, .98, 4700)
        plank(t, .078, .79 if mimic else 1.04, .56)
        t.play('snap' if mimic else 'block', .19 if mimic else .29, .57, .72, 3800)
        if action == 'chest.open':
            t.play('links', .305, .28, 1.17, 4100)
        if mimic:
            t.rush(.019, .64, .74, 78, 721)
        return t.finish(-18 if not mimic else -16)
    if action in {'wheel.grab', 'wheel.release', 'wind.headwind', 'wind.calm', 'sail.raise',
                  'sail.lower', 'pirate.board', 'pirate.approach', 'launch', 'anchor.lower', 'anchor.raise'}:
        approach = action == 'pirate.approach'
        t = Take(file, index, 2.65 if approach else .59 if action.startswith('wheel') else 1.52)
        if action.startswith('wheel'):
            t.play('block', .005, .56, 1.23 if action == 'wheel.release' else .84, 3300)
            plank(t, .034, 1.31 if action == 'wheel.release' else 1.0, .52)
        elif action.startswith('anchor'):
            down = action == 'anchor.lower'
            for i in range(4):
                t.play('chain', .011+i*.13, .59, (.74+.13*i) if down else (1.14-.10*i), 4700, .28)
            t.play('surf', .56 if down else .011, .84, .78, 4400, .86)
            t.play('metal', .62, .53, .57, 4100)
            t.play('block', .606, .67, .67, 2700)
        elif approach or action == 'pirate.board':
            plank(t, .14, .79, .49)
            t.play('chain', .078, .65, .66, 4200, .75)
            if approach:
                t.play('gongHit_f', .009, .75, .72, 1650, 2.55)
                t.rush(.016, 2.39, .49, 79, 470)
            else:
                t.play('heavy', .008, .88, .63)
        elif action == 'launch':
            plank(t, .015, .94, .49)
            t.play('heavy', .004, .63, .82)
            t.play('surf', .12, .81, .69, 4300, 1.27)
        else:
            raised = action == 'sail.raise'
            t.play('cloth', .067, .83, .68, 3100, .58, raised)
            t.rush(.005, 1.23, .52, 164, 2590, .59 if raised else .19)
            if action.startswith('sail'):
                t.play('rope', .018, .73, .86, 4400)
                t.play('block', .52, .38, .82)
                t.play('cloth', .48, .47, .84, 3900)
        return t.finish(-23 if action.startswith(('wheel', 'wind')) else -17.5)
    if action in {'hotbar', 'navigate'}:
        # Rapid navigation should not play a randomized melody.
        hotbar = action == 'hotbar'
        t = Take(file, index, .16)
        t.play('block', .002, .31, 1.62, 2400, .076)
        t.play('cloth', .003, .21, 1.91, 3100, .106)
        t.chime(.009, .28 if hotbar else .38, 440 if hotbar else 587.33, .038)
        return t.finish(-25.5 if hotbar else -23.5, .046)


def render(job):
    cue, file, index = job
    _, group, *parts = cue.split('.')
    if group in ('boss', 'creature'):
        x = creature(file, index, *parts)
    else:
        x = effect(file, index, group, '.'.join(parts))
    if x is not None:
        write(file, x)
        return 1
    return 0


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('samples', type=Path, help='CC0 recordings listed in world-ui/sources.csv')
    parser.add_argument('groups', nargs='*', help='Optional cue groups, e.g. creature boss')
    args = parser.parse_args()
    SAMPLES = args.samples
    catalog = json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import {catalog} from './src/audio/catalog.js'; console.log(JSON.stringify(catalog))"
    ], cwd=ROOT.parents[1]))
    jobs = [(cue, file, i) for cue, data in catalog.items() if cue.startswith('sfx.')
            and (not args.groups or cue.split('.')[1] in args.groups)
            for i, file in enumerate(data['files'])]
    with ThreadPoolExecutor(max_workers=4) as workers:
        count = 0
        for i, result in enumerate(workers.map(render, jobs), 1):
            count += result
            if i % 100 == 0 or i == len(jobs):
                print(f'{i}/{len(jobs)} checked, {count} rendered', flush=True)
