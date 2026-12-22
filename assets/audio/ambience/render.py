"""Offline field-recording soundscape editor. See CREDITS.md for source files.

Usage: python render.py PATH_TO_SOURCE_RECORDINGS [effect-name ...]
Requires FFmpeg (Vorbis encoder), numpy and scipy. No runtime dependency.
"""

from pathlib import Path
import json
import subprocess
import sys

import numpy as np
from scipy import signal


RATE = 48000
OUTPUT = Path(__file__).resolve().parent
SOURCES = Path(sys.argv[1])
SELECTED_EFFECTS = set(sys.argv[2:])
VOICE_FREE_BEDS = {"cave", "underground", "jungle-temple", "mermaid", "water-temple", "shipwreck"}
RNG = np.random.default_rng(5072)


def samples(seconds):
    return round(seconds * RATE)


def source(name, speed=1.0):
    path = next(path for path in SOURCES.glob(name + '.*')
                if path.suffix in {'.mp3', '.ogg', '.flac', '.wav'})
    raw = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(path), '-t', '180', '-ac', '2',
        '-ar', str(RATE), '-f', 'f32le', '-',
    ])
    data = np.frombuffer(raw, dtype='<f4').reshape(-1, 2).copy()
    data -= data.mean(axis=0)
    if speed != 1:
        original = np.arange(len(data))
        index = np.arange(0, len(data) - 1, speed)
        data = np.column_stack([np.interp(index, original, channel) for channel in data.T]).astype('f4')
    return data


def tone(data, highpass, lowpass):
    sos = signal.butter(2, [highpass, lowpass], 'bandpass', fs=RATE, output='sos')
    return signal.sosfiltfilt(sos, data, axis=0).astype('f4')


def rms(data):
    return np.sqrt(np.mean(np.square(data), dtype=np.float64))


def balance(data, width):
    middle = data.mean(axis=1, keepdims=True)
    return middle + (data - middle) * width


def crossfade(left, right, count):
    angle = np.linspace(0, np.pi / 2, count, dtype='f4')[:, None]
    return left * np.cos(angle) + right * np.sin(angle)


def field(names, seconds, highpass, lowpass, *, speed=1, width=1, variation=.12):
    """Edit changing passages with equal-power overlaps, then fold the seam."""
    if isinstance(names, str):
        names = [names]
    clips = []
    for name in names:
        clip = tone(source(name, speed), highpass, lowpass)
        clips.append(clip / max(rms(clip), 1e-7))
    count = samples(seconds)
    seam = samples(4)
    target = count + seam
    assembled = np.empty((0, 2), dtype='f4')
    index = 0
    while len(assembled) < target:
        clip = clips[index % len(clips)]
        index += 1
        # Long recordings preserve extended natural evolution. Shorter
        # recordings enter the montage at independently selected offsets.
        want = min(len(clip) - 2, max(samples(8), target - len(assembled) + seam))
        if len(clips) > 1:
            want = min(want, samples(RNG.uniform(19, 39)))
        offset = int(RNG.integers(0, max(1, len(clip) - want)))
        part = clip[offset:offset + want]
        overlap = min(samples(2.8), len(assembled) // 3, len(part) // 3)
        if overlap:
            join = crossfade(assembled[-overlap:], part[:overlap], overlap)
            assembled = np.concatenate((assembled[:-overlap], join, part[overlap:]))
        else:
            assembled = part.copy()

    seam_mix = crossfade(assembled[count:count + seam], assembled[:seam], seam)
    bed = np.concatenate((assembled[seam:count], seam_mix))
    # Small, aperiodic-feeling swells are continuous through the loop point.
    phase = np.arange(count, dtype='f4') / count * (2 * np.pi)
    envelope = 1 + variation * (.60 * np.cos(phase + RNG.uniform(0, 6)) +
                               .28 * np.cos(phase * 3 + RNG.uniform(0, 6)) +
                               .12 * np.cos(phase * 7 + RNG.uniform(0, 6)))
    return balance(bed, width) * envelope[:, None]


def chamber(bed, amount, decay):
    """Decorrelated reflections of the actual recordings, with a wrapped tail."""
    reflected = np.zeros_like(bed)
    softened = tone(bed, 100, 5300)
    for channel in range(2):
        for i in range(19):
            delay = (.035 + i * decay / 19) * RNG.uniform(.88, 1.16)
            level = np.exp(-3.8 * i / 19) * RNG.uniform(.045, .11)
            polarity = -1 if i % 3 == 0 else 1
            reflected[:, channel] += polarity * level * np.roll(softened[:, (channel + i) % 2], samples(delay))
    return bed + reflected * amount


def layer(bed, weight):
    return bed * (weight / max(rms(bed), 1e-7))


def place(target, name, at, duration, volume, *, offset=0, speed=1, hp=80, lp=4500, pan=0):
    data = tone(source(name, speed), hp, lp)
    data = data[samples(offset):samples(offset + duration)].copy()
    data /= max(rms(data), 1e-7)
    fade = min(samples(.65), len(data) // 3)
    data[:fade] *= np.linspace(0, 1, fade)[:, None] ** 2
    data[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
    data *= np.array([np.sqrt(1 - pan), np.sqrt(1 + pan)]) * volume
    start = samples(at)
    end = min(len(target), start + len(data))
    target[start:end] += data[:end - start]


def encode(name, data, *, ambient=True, peak=-5):
    channels = data.shape[1]
    raw_options = ['-f', 'f32le', '-ar', str(RATE), '-ac', str(channels), '-i', '-']
    if ambient:
        analysis = subprocess.run([
            'ffmpeg', '-hide_banner', *raw_options, '-af',
            'loudnorm=I=-24:TP=-2:LRA=20:print_format=json', '-f', 'null', '-',
        ], input=data.astype('<f4').tobytes(), capture_output=True, check=True).stderr.decode(errors='replace')
        stats = json.loads(analysis[analysis.rfind('{'):analysis.rfind('}') + 1])
        gain = min(-24 - float(stats['input_i']), -2.2 - float(stats['input_tp']))
        data *= 10 ** (gain / 20)
    else:
        data *= 10 ** (peak / 20) / max(np.abs(data).max(), 1e-7)
    subprocess.run([
        'ffmpeg', '-y', '-v', 'error', *raw_options, '-c:a', 'libvorbis', '-q:a',
        '5', str(OUTPUT / (name + '.ogg')),
    ], input=data.astype('<f4').tobytes(), check=True)
    print(name, round(len(data) / RATE, 2), 's', channels, 'ch', flush=True)


def bed(name, length, layers, *, space=0, decay=.8, events=()):
    if SELECTED_EFFECTS or name in VOICE_FREE_BEDS:
        return
    total = np.zeros((samples(length), 2), dtype='f4')
    for (names, highpass, lowpass, options), weight in layers:
        total += layer(field(names, length, highpass, lowpass, **options), weight)
    for event in events:
        place(total, *event[0], **event[1])
    if space:
        total = chamber(total, space, decay)
    encode(name, total)


def stem(names, hp, lp, weight, **options):
    return ((names, hp, lp, options), weight)


# Surface: wind through foliage, distant beach wash; sailing moves the water
# closer and emphasizes the gusts, without incidental raft mechanics.
bed('island', 58, [stem('beach', 100, 6300, .75, width=.9),
                   stem('wind', 150, 8000, .39, variation=.26),
                   stem('night', 2600, 5700, .07, variation=.4)])
bed('sailing', 66, [stem(['pebbles', 'beach'], 65, 9500, .85, variation=.22),
                    stem('wind', 120, 6700, .67, speed=.86, width=1.2, variation=.34)])

# Ocean supplies the soft granular body; the separate underwater loop is a
# quieter hydrophone pressure layer, with no additional full-band surf roar.
bed('ocean', 70, [stem('hydro2', 145, 2800, .82, width=.5, variation=.18),
                  stem('pebbles', 340, 1450, .32, speed=.78, variation=.3),
                  stem('hydro3', 380, 3600, .23, speed=.94)], space=.35, decay=.9)
bed('underwater', 49, [stem('hydro', 55, 480, .83, speed=.76, variation=.13),
                       stem('hydro2', 70, 600, .26, speed=.61, variation=.25)], space=.46, decay=1.5)

# Stone: the first cave is close and dripping. Descending beneath the island
# moves drops away, with a larger chamber and rare falling mineral debris.
bed('cave', 63, [stem('cave', 120, 8500, .83, variation=.18),
                 stem('wind', 95, 1700, .26, speed=.6)], space=.57, decay=.82)
bed('underground', 72, [stem('cave', 115, 3800, .59, speed=.73, width=.83),
                        stem('wind', 52, 680, .55, speed=.57, variation=.31)], space=1.20, decay=2.0,
    events=[(('stone', 19, 7.4, .23), dict(speed=.76, hp=80, lp=2200, pan=-.5)),
            (('stone', 51, 5.7, .15), dict(offset=3, speed=.91, hp=150, lp=3800, pan=.67))])

# Living forest, ancient masonry and the protected root chamber each keep a
# different density of wildlife, running water and reflected detail.
bed('jungle', 71, [stem(['jungle', 'jungle2'], 135, 10000, .87, variation=.14),
                   stem('night', 450, 7800, .20, width=1.05),
                   stem('wind', 160, 6400, .24, variation=.4)])
bed('jungle-temple', 64, [stem('cave', 150, 6100, .61, speed=.9),
                         stem('jungle2', 450, 2400, .31, speed=.9),
                         stem('stream', 150, 2800, .25, speed=.82)], space=1.0, decay=1.6,
    events=[(('stone', 33, 5.6, .13), dict(offset=2, speed=.7, hp=200, lp=4200, pan=.58))])
bed('root-grove', 62, [stem('night', 400, 7600, .78, width=1.1, variation=.19),
                       stem('wind', 100, 3300, .42, speed=.89),
                       stem('stream', 300, 4700, .16)], space=.45, decay=.65,
    events=[(('creak', 15, 3.2, .13), dict(speed=.86, hp=110, lp=2800, pan=-.48)),
            (('creak', 43, 4.8, .12), dict(speed=.72, hp=80, lp=1800, pan=.6))])

# Mermaid refuge has the delicate mids of flowing water; the water temple
# emphasizes lingering stone reflections and isolated drips.
bed('mermaid', 65, [stem('hydro3', 270, 2800, .60, variation=.28),
                    stem('stream', 450, 3900, .65, speed=.81, width=.8),
                    stem('cave', 520, 3100, .21, speed=1.05)], space=.70, decay=1.16)
bed('water-temple', 69, [stem('cave', 180, 7500, .83, speed=1.1, width=.75),
                         stem('stream', 125, 1550, .40, speed=.61, variation=.24),
                         stem('hydro', 75, 370, .17, speed=.88)], space=1.48, decay=2.2)

# Real tree strain is pitched and filtered to evoke timbers cooling and
# shifting under the wreck's pressure, with small, isolated mineral knocks.
bed('shipwreck', 73, [stem('hydro2', 100, 1050, .59, speed=.78),
                      stem('pebbles', 240, 2300, .32, speed=.68),
                      stem('cave', 170, 1700, .21, speed=.77)], space=.82, decay=1.05,
    events=[(('creak', 6, 5.6, .51), dict(speed=.63, hp=105, lp=3300, pan=-.65)),
            (('creak', 23, 6.2, .35), dict(speed=.49, hp=65, lp=1900, pan=.65)),
            (('stone', 39, 4.5, .16), dict(offset=2, speed=.65, hp=130, lp=1800, pan=-.23)),
            (('creak', 57, 4.6, .46), dict(speed=.72, hp=90, lp=2900, pan=.2))])

bed('rain', 68, [stem('rain', 140, 10600, .87, variation=.16),
                  stem('rain2', 230, 8500, .34, speed=.94, variation=.30)], space=.2, decay=.40)


def effect(name, origin, start, duration, hp, lp, *, speed=1, peak=-6, fade_in=.06, fade_out=.5):
    if SELECTED_EFFECTS and name not in SELECTED_EFFECTS:
        return
    data = tone(source(origin, speed), hp, lp)[samples(start):samples(start + duration)].mean(axis=1, keepdims=True)
    count = len(data)
    attack = min(count // 3, samples(fade_in))
    tail = min(count // 2, samples(fade_out))
    data[:attack] *= np.linspace(0, 1, attack)[:, None]
    data[-tail:] *= np.linspace(1, 0, tail)[:, None] ** 1.6
    encode(name, data, ambient=False, peak=peak)


# Distinct real calls from separate passages. Wide low rumbles are reserved
# for distant sheet flashes; the positional near strike keeps its crack.
effect('thunder-near-1', 'thunderNPS', 3.62, 13.5, 37, 9800, peak=-4, fade_out=2)
effect('thunder-near-2', 'thunder', 3.8, 12.1, 44, 9300, peak=-4, fade_out=1.7)
effect('thunder-near-3', 'thunderYellow', 13.47, 14.0, 36, 6500, peak=-4.5, fade_out=2)
effect('thunder-distant-1', 'thunderNPS', 19, 13, 36, 1400, speed=.87, peak=-8, fade_in=.28, fade_out=2.5)
effect('thunder-distant-2', 'thunder', 16, 13.5, 38, 1050, speed=.91, peak=-8, fade_in=.22, fade_out=2.4)
effect('thunder-distant-3', 'thunderYellow', 101, 12.4, 38, 1650, speed=.82, peak=-8, fade_in=.3, fade_out=2.3)
effect('gull-1', 'gull', .05, 2.15, 410, 7600, peak=-10, fade_out=.28)
effect('gull-2', 'gull', 2.02, 2.53, 380, 7100, speed=.97, peak=-10, fade_out=.3)
effect('gull-3', 'gull', .42, 3.55, 480, 6500, speed=1.04, peak=-11, fade_out=.32)
effect('bird-1', 'bird2', 1.8, 3.3, 550, 9300, peak=-12, fade_out=.45)
effect('bird-2', 'bird2', 11.6, 3.4, 650, 9600, peak=-12, fade_out=.45)
effect('bird-3', 'bird2', 23.7, 4.0, 500, 8500, peak=-12, fade_out=.55)

# Never reintroduce the original cave field recording.
if not SELECTED_EFFECTS:
    subprocess.run([sys.executable, str(OUTPUT / "render-voice-free-caves.py")], check=True)
