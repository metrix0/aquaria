"""Render Beneath the Boughs, an original 16-bar instrumental in D minor."""
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal

rate = 44100
beat = 60 / 58
size = round(64 * beat * rate)
mix = np.zeros((size, 2), dtype=np.float32)
rng = np.random.default_rng(3491)
# Bass, open fifth, inner voices, top string.
chords = [
    (38, 45, 53, 57, 64), (34, 41, 50, 57, 62),
    (41, 48, 53, 57, 64), (36, 43, 52, 55, 62),
    (38, 45, 53, 57, 64), (33, 40, 48, 55, 60),
    (34, 41, 50, 53, 60), (36, 43, 52, 55, 62),
    (43, 50, 53, 58, 65), (41, 48, 53, 57, 64),
    (40, 47, 52, 55, 62), (33, 40, 49, 55, 64),
    (34, 41, 50, 57, 62), (36, 43, 52, 55, 62),
    (38, 45, 53, 57, 64), (33, 40, 50, 57, 64),
]
# A high glass mallet answers the plucked strings.
melody = [
    [(0, 76), (1.5, 74), (2, 69)], [(1, 65), (2.5, 69)],
    [(0, 72), (2, 69)], [(0, 67)],
    [(0, 76), (1.5, 77), (2, 81)], [(1, 79), (2, 76)],
    [(0, 74), (2, 69), (3, 65)], [(0, 67), (3.5, 72)],
    [(0, 74), (1, 77), (2.5, 82)], [(0, 81), (2, 76)],
    [(0, 79), (1.5, 76), (2.5, 74)], [(0, 73), (3, 69)],
    [(0, 77), (1.5, 76), (2, 74)], [(0, 72), (2, 67)],
    [(0, 69), (1, 65), (2, 62)], [(1, 64), (2.5, 69)],
]


def note(start, midi, kind, gain, pan):
    t = np.arange(rate * 6, dtype=np.float32) / rate
    freq = 440 * 2 ** ((midi - 69) / 12)
    phase = 2 * np.pi * freq * t
    if kind == 'bow':
        wave = sum(np.sin(phase * n) / n**1.7 for n in range(1, 7))
        wave += .52 * np.sin(phase * 1.002)
        env = np.minimum(1, t / .85) * np.clip((5.6 - t) / 2, 0, 1)
    elif kind == 'glass':
        wave = np.sin(phase) + .31 * np.sin(phase * 2.004) * np.exp(-2*t)
        wave += .17 * np.sin(phase * 3.98) * np.exp(-5*t)
        env = (1 - np.exp(-65*t)) * np.exp(-.94*t)
    else:
        wave = sum(np.sin(phase*n) * np.exp(-t*n) / n**1.35 for n in range(1, 6))
        env = 1 - np.exp(-220*t)
    tone = gain * wave * env * np.clip((6-t)*8, 0, 1)
    audio = tone[:, None] * np.sqrt([(1-pan)/2, (1+pan)/2])
    pos = round(start * beat * rate)
    end = min(size, pos + len(audio))
    mix[pos:end] += audio[:end-pos]
    mix[:len(audio)-(end-pos)] += audio[end-pos:]


for i, chord in enumerate(chords):
    start = i*4
    note(start, chord[0], 'bow', .23, -.12)
    note(start+.18, chord[1], 'bow', .12, .26)
    for j, k in enumerate([1, 2, 4, 3, 2, 4] if i % 2 == 0 else [0, 2, 3, 4, 3]):
        note(start + [0, .5, 1, 2, 2.5, 3.5][j] + rng.uniform(0, .018),
             chord[k], 'harp', .29 if j == 0 else .18, rng.uniform(-.48, .35))
    for j, (offset, pitch) in enumerate(melody[i]):
        note(start + offset, pitch, 'glass', .24 if j == 0 else .19, .18)

# Circular convolution carries the final chord's room decay over the loop seam.
for channel in mix.T:
    t = np.arange(rate * 4) / rate
    ir = rng.standard_normal(len(t)) * np.exp(-1.6*t) * np.minimum(1, 7*t)
    tail = signal.fftconvolve(channel, ir / np.linalg.norm(ir)) * .38
    channel += tail[:size]
    channel[:len(tail)-size] += tail[size:]
mix *= min(.087 / np.sqrt(np.mean(mix**2)), .59 / np.max(np.abs(mix)))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate),
                '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '5',
                str(Path(__file__).with_name('beneath-the-boughs.ogg'))],
               input=mix.tobytes(), check=True)
