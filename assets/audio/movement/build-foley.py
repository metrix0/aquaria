"""Render the movement pack from the CC0 recordings listed in CREDITS.md.

Usage: python build-foley.py path/to/source-recordings
       python build-foley.py --character-only
Requires NumPy, SciPy and FFmpeg on the production workstation only.
The original WAV files (and the published high-quality sand MP3) stay outside git.
"""
from pathlib import Path
import concurrent.futures
import subprocess
import sys

import numpy as np
from scipy import signal

RATE = 48000
OUT = Path(__file__).resolve().parent
SOURCE = Path(sys.argv[1])
MATERIALS = ('sand', 'stone', 'wood', 'soil', 'reef', 'deepstone')
raw = {}


def filter_audio(samples, frequency, kind='lowpass', order=2):
    return signal.sosfilt(signal.butter(order, frequency, fs=RATE, btype=kind, output='sos'), samples)


def fade(samples, attack=.008, release=.045):
    samples = samples.copy()
    a = min(len(samples) // 3, int(attack * RATE))
    b = min(len(samples) // 3, int(release * RATE))
    if a:
        samples[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if b:
        samples[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return samples


def normalize(samples, peak=.8):
    return samples * (peak / max(np.max(np.abs(samples)), 1e-7))


def decode(key):
    files = sorted(SOURCE.glob(key + '.*'))
    if not files:
        raise FileNotFoundError('Missing source: ' + key)
    data = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(files[0]), '-ac', '1', '-ar', str(RATE),
        '-f', 'f32le', '-'
    ])
    x = np.frombuffer(data, np.float32).astype(np.float64)
    x = filter_audio(x, 48, 'highpass')
    return x


def get(key):
    if key not in raw:
        raw[key] = decode(key)
    return raw[key]


def select_events(key, length, count=12, separation=.28, region=None):
    """Identify isolated attacks by measured short-window energy and retain their natural tails."""
    x = get(key)
    if region:
        x = x[int(region[0] * RATE):int(region[1] * RATE)]
    hop = RATE // 200
    envelope = np.sqrt(np.mean(np.pad(x, (0, (-len(x)) % hop)).reshape(-1, hop) ** 2, axis=1))
    envelope = np.convolve(envelope, np.ones(3) / 3, mode='same')
    baseline = np.median(envelope)
    prominence = max(np.max(envelope) * .035, baseline * .7, 1e-6)
    peaks, props = signal.find_peaks(envelope, prominence=prominence, distance=max(1, int(separation * 200)))
    if not len(peaks):
        peaks = np.array([int(np.argmax(envelope))])
        props = {'prominences': np.array([np.max(envelope)])}
    strength = props['prominences'] * np.sqrt(envelope[peaks])
    chosen = peaks[np.argsort(strength)[::-1][:count]]
    chosen = sorted(chosen)
    clips = []
    for peak in chosen:
        start = peak
        threshold = max(envelope[peak] * .13, baseline * 1.15)
        while start > max(0, peak - 32) and envelope[start] > threshold:
            start -= 1
        start = max(0, start * hop - int(.016 * RATE))
        size = int(length * RATE)
        clip = x[start:start + size]
        if len(clip) < size:
            clip = np.pad(clip, (0, size - len(clip)))
        clips.append(normalize(fade(clip, .009, min(.085, length * .22))))
    return clips


def stretch(samples, pitch):
    size = max(16, int(len(samples) / pitch))
    return signal.resample_poly(samples, 1000, int(round(1000 * pitch)))[:size]


def tone(samples, low=100, high=9000, pitch=1, duration=None):
    samples = stretch(samples, pitch) if pitch != 1 else samples.copy()
    samples = filter_audio(samples, low, 'highpass')
    samples = filter_audio(samples, high)
    if duration is not None:
        samples = samples[:int(duration * RATE)]
    return normalize(fade(samples), .75)


def blend(*layers, length=None):
    """Mix recorded layers at offset seconds and relative amplitude."""
    frames = int(length * RATE) if length else max(int(offset * RATE) + len(x) for x, offset, _ in layers)
    result = np.zeros(frames)
    for x, offset, weight in layers:
        start = int(offset * RATE)
        n = min(len(x), frames - start)
        if n > 0:
            result[start:start+n] += x[:n] * weight
    return result


def cycle(clips, i):
    return clips[i % len(clips)]


def room(samples, delay=.028, scale=.14):
    # Short, sparse reflections made from the original recording.
    return blend((samples, 0, 1), (samples, delay, scale), (samples, delay * 2.2, scale * .43))


jobs = []


def emit(cue, index, x, peak_db=-6, rms_db=-24):
    # Tame an unusually dominant transient, then keep both RMS and peak in a controlled range.
    x = filter_audio(x, 45, 'highpass')
    x = normalize(x, .9)
    x = np.tanh(x * 1.25) / np.tanh(1.25)
    x = fade(x, .004, .035)
    peak = 10 ** (peak_db / 20)
    rms = 10 ** (rms_db / 20)
    x *= min(peak / max(np.max(np.abs(x)), 1e-8), rms / max(np.sqrt(np.mean(x*x)), 1e-8))
    name = f'{cue}-{index + 1:02d}.ogg'
    jobs.append((name, np.asarray(x, '<f4').tobytes()))


def encode(job):
    name, pcm = job
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1',
        '-i', '-', '-c:a', 'libvorbis', '-q:a', '5', '-map_metadata', '-1', str(OUT / name)
    ], input=pcm, check=True)
    return name


def render_breathing():
    """Quiet, dry airflow and non-vocal underwater warning pulses."""
    for i in range(4):
        rng = np.random.default_rng(6123 + i)

        def airflow(duration, brightness, strength=1):
            t = np.arange(int(duration * RATE)) / RATE
            phase = t / duration
            noise = rng.standard_normal(len(t))
            soft = filter_audio(filter_audio(noise, 260, 'highpass'), brightness)
            air = filter_audio(filter_audio(noise, 1100, 'highpass'), 4700)
            envelope = np.sin(np.pi * phase) ** 1.6 * (1 - .27 * phase)
            return normalize(soft + .18 * air, .6) * envelope * strength

        emit('breath-exertion', i, airflow(.42 + .025 * i, 1750 + 80 * i), -13, -31)
        inhale = airflow(.50 + .025 * i, 2400 + 70 * i)
        exhale = airflow(.31 + .015 * i, 1650, .36)
        recovery = blend((inhale, 0, 1), (exhale, .57, 1), length=.96)
        emit('breath-recovery', i, recovery, -10, -28)

        # A subdued double heartbeat communicates dwindling air without a gasping voice.
        t = np.arange(int(.22 * RATE)) / RATE
        envelope = (1 - np.exp(-t * 105)) * np.exp(-t * 23)
        frequency = 73 + i * 2
        pulse = envelope * (np.sin(2 * np.pi * frequency * t) +
                            .26 * np.sin(4 * np.pi * frequency * t))
        pulse = fade(filter_audio(pulse, 360), .010, .060)
        for critical in (False, True):
            second = .22 if critical else .33
            warning = blend((pulse, 0, 1), (pulse, second, .8), length=.72)
            emit('oxygen-critical' if critical else 'oxygen-low', i, warning,
                 -7 if critical else -11, -22 if critical else -26)


def rendered_foley(cue, index):
    data = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(OUT / f'{cue}-{index + 1:02d}.ogg'),
        '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'
    ])
    return np.frombuffer(data, np.float32).astype(np.float64)


def render_character_feedback():
    """Build reactions from the movement pack's recorded foley and a soft revival tone."""
    for i in range(4):
        landing = rendered_foley('land-medium', i)
        splash = rendered_foley('swim-surface', i)
        droplets = rendered_foley('bubbles', i)
        rustle = rendered_foley('flutter', i % 3)

        impact = tone(landing, 100, 1600, 1.19 + i * .035, .22)
        cloth = tone(rustle, 320, 3000, .94, .18)
        emit('hurt', i, blend((impact, 0, 1), (cloth, .025, .21), length=.27), -8, -25)

        spray = tone(splash, 125, 7600, 1.05 + i * .025, .56)
        drip = tone(droplets, 340, 4200, 1.18, .21)
        emit('water-exit', i, blend((spray, 0, 1), (drip, .26, .16), length=.67), -7, -24)

        if i < 3:
            fall = tone(rendered_foley('land-heavy', i), 72, 1850, .83 + i * .025, .60)
            settling = tone(rustle, 220, 2400, .80, .28)
            emit('death', i, room(blend((fall, .035, 1), (settling, .22, .24),
                 length=.82), .043, .10), -5, -23)

            # A pair of soft glass-like resonances rises and fades as the player revives.
            t = np.arange(int(.74 * RATE)) / RATE
            notes = []
            for frequency in (523.25, 783.99):
                envelope = (1 - np.exp(-t * 17)) * np.exp(-t * 5)
                partials = (np.sin(2 * np.pi * frequency * t) +
                            .24 * np.sin(2 * np.pi * frequency * 2.01 * t) +
                            .08 * np.sin(2 * np.pi * frequency * 3.02 * t))
                notes.append(fade(envelope * partials, .045, .14))
            shimmer = tone(droplets, 650, 4000, 1.18 + i * .04, .38)
            revival = blend((notes[0], 0, .58), (notes[1], .19, .45),
                             (shimmer, .13, .12), length=1.02)
            emit('respawn', i, room(revival, .045, .14), -8, -25)


def write_jobs():
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        for name in executor.map(encode, jobs):
            print(name)
    print(f'{len(jobs)} rendered, all at {RATE} Hz mono Ogg Vorbis.')


if sys.argv[1] == '--character-only':
    render_breathing()
    render_character_feedback()
    write_jobs()
    sys.exit(0)


sand_a = select_events('sand_oga', .39, 20, .37)
beach_a = select_events('sand', .39, 20, .40)
stone_a = select_events('stone', .33, 18, .36)
wood_a = select_events('wood', .36, 18, .39) + select_events('wood2', .34, 12, .38)
gravel_a = select_events('gravel', .38, 28, .39)
grass_a = select_events('grass', .38, 18, .40)
dirt_a = select_events('soiljump', .30, 4, .29) + select_events('soiljump2', .30, 4, .29) + grass_a
cloth = select_events('cloth', .37, 18, .28)
rope = select_events('rope', .51, 18, .42) + select_events('rope2', .51, 18, .42)
jump = select_events('soiljump', .48, 4, .32) + select_events('soiljump2', .48, 4, .32)
# The quiet push-offs precede the much louder landing impacts in these recordings.
takeoff = (select_events('soiljump', .32, 1, region=(0, .52)) +
           select_events('soiljump2', .32, 1, region=(0, .79)))
metal = select_events('metal', .45, 16, .46)
swirl = select_events('swirl', .57, 8, .40)
hydro = select_events('hydro', .52, 6, .29)
bubbles = select_events('bubbles', .45, 20, .35)
body = sum([select_events(k, .57, 3, .45) for k in ['body1', 'body2', 'body3']], [])
splashes = sum([select_events('splash' + str(i), .56, 3, .42) for i in range(1, 5)], [])
big = sum([select_events('big' + str(i), 1.10, 3, .65) for i in range(1, 4)], [])

for material in MATERIALS:
    for pace in ['footstep', 'run', 'crawl']:
        for i in range(4):
            j = i + {'footstep': 0, 'run': 5, 'crawl': 10}[pace]
            surfaces = {
                'sand': (sand_a, 1.06, 6500),
                'stone': (stone_a, 1.01, 8500),
                'wood': (wood_a, .98, 7200),
                'soil': (dirt_a, .96, 5700),
                'reef': (gravel_a, 1.10, 8200),
                'deepstone': (stone_a[::-1], .79, 4800)
            }
            bank, pitch, high = surfaces[material]
            first = tone(cycle(bank, j), 75, high, pitch * (1 + .014 * (i - 1.5)))
            layers = [(first, 0, 1)]
            if material == 'sand':
                layers.append((tone(cycle(beach_a, j), 170, 6100, 1.02), .018, .30))
            elif material == 'soil':
                layers.append((tone(cycle(grass_a, j + 2), 160, 5100, 1.04), .02, .32))
            elif material == 'reef':
                layers.append((tone(cycle(bubbles, j), 220, 3200, 1.17, .19), .024, .17))
            elif material == 'deepstone':
                layers.append((tone(cycle(jump, j), 55, 480, .84, .20), .006, .37))
            if pace == 'run':
                layers.append((tone(cycle(jump, j), 58, 800, 1.15, .18), .004, .38))
                duration, peak, rms = .35, -5, -22
            elif pace == 'crawl':
                layers.append((tone(cycle(cloth, j), 130, 3900, .89), .015, .75))
                layers[0] = (tone(first, 100, 4500, .92), .025, .55)
                duration, peak, rms = .41, -9, -27
            else:
                duration, peak, rms = .36, -7, -24
            emit(pace + '-' + material, i, blend(*layers, length=duration), peak, rms)

for i in range(4):
    # Hands, wood and fibres are individually recorded, with a quieter fabric secondary.
    emit('climb-rope', i, blend((tone(cycle(rope, i+3), 100, 5900, 1.02), 0, 1),
        (tone(cycle(cloth, i+2), 180, 4500), .045, .35), length=.48), -7, -24)
    emit('climb-ladder', i, blend((tone(cycle(wood_a, i+8), 100, 7400), 0, 1),
        (tone(cycle(rope, i+7), 110, 5200, 1.12), .025, .32), length=.41), -7, -24)
    push = tone(cycle(takeoff, i), 100, 6500, (1.02, 1.06, .94, 1.12)[i])
    rustle = tone(cycle(cloth, i), 180, 4600, 1.12)
    emit('jump', i, blend((push, 0, 1), (rustle, .015, .32)), -8, -26)
    emit('jump-water', i, blend((tone(cycle(splashes, i+3), 120, 8800, 1.1), 0, 1),
        (tone(cycle(swirl, i), 120, 5800, 1.12), .04, .52), length=.66), -5, -22)
    emit('land-light', i, blend((tone(cycle(jump, i+2), 65, 5800, 1.12), 0, 1),
        (tone(cycle(cloth, i+8), 180, 4600), .014, .3), length=.43), -5, -23)
    emit('land-medium', i, blend((tone(cycle(body, i+1), 55, 4700, 1.06), 0, .9),
        (tone(cycle(jump, i+1), 75, 6000, .98), .009, .74), length=.60), -4, -21)
    emit('land-heavy', i, room(blend((tone(cycle(body, i+3), 48, 5600, .83), 0, 1),
        (tone(cycle(jump, i+3), 52, 2000, .83), .014, .75),
        (tone(cycle(gravel_a, i+6), 160, 6600, .96), .061, .4), length=.68), .038, .10), -3, -20)
    emit('swim-stroke', i, blend((tone(cycle(swirl, i), 75, 3000, .95), 0, 1),
        (tone(cycle(hydro, i+1), 60, 2600, .99), .036, .55),
        (tone(cycle(bubbles, i+5), 150, 3000, 1.10), .07, .27), length=.57), -5, -24)
    emit('swim-surface', i, blend((tone(cycle(splashes, i+5), 110, 9700, 1.08), 0, .83),
        (tone(cycle(swirl, i+2), 95, 7500), .08, .65), length=.62), -6, -24)
    emit('bubbles', i, blend((tone(cycle(bubbles, i+1), 100, 4500, 1.04), 0, 1),
        (tone(cycle(hydro, i), 70, 2300, 1.10), .05, .22), length=.54), -7, -25)
    emit('water-enter', i, blend((tone(cycle(big, i), 60, 10000, 1.01), 0, 1),
        (tone(cycle(hydro, i), 55, 2700, .93), .12, .65),
        (tone(cycle(bubbles, i+6), 100, 3200, .96), .25, .40), length=1.15), -3, -21)
    emit('grapple-launch', i, blend((tone(cycle(rope, i+2), 150, 7400, 1.34, .23), 0, .8),
        (tone(cycle(metal, i+2), 180, 9200, 1.65, .14), .015, .64),
        (tone(cycle(cloth, i+4), 180, 5500, 1.2), .045, .4), length=.40), -5, -24)
    emit('grapple-attach', i, blend((tone(cycle(metal, i), 160, 11000, 1.26, .24), 0, 1),
        (tone(cycle(stone_a, i+7), 100, 6500, 1.10), .014, .55),
        (tone(cycle(rope, i+4), 115, 4600, .99), .07, .38), length=.53), -4, -22)
    emit('grapple-release', i, blend((tone(cycle(rope, i+7), 120, 6200, 1.13), 0, 1),
        (tone(cycle(metal, i+6), 200, 7200, 1.55, .12), .035, .35), length=.49), -6, -24)
    emit('grapple-reel', i, blend((tone(cycle(rope, i+10), 130, 5900, .98, .34), 0, .85),
        (tone(cycle(cloth, i+7), 180, 3800, 1.07, .29), .035, .35),
        (tone(cycle(metal, i+5), 250, 6200, 1.8, .07), .085, .19), length=.38), -8, -26)
    if i < 3:
        emit('flutter', i, blend((tone(cycle(cloth, i+9), 350, 9500, 1.40), 0, 1),
            (tone(cycle(cloth, i+10), 350, 9500, 1.50), .12, .64), length=.42), -8, -27)

write_jobs()
jobs.clear()
render_breathing()
render_character_feedback()
write_jobs()
