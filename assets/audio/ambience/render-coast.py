"""Render the coast, open sea and submerged currents without location recordings."""
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal

rate = 48000
here = Path(__file__).resolve().parent
rng = np.random.default_rng(16097)


def swell(seconds, low, high):
    n = int(seconds * rate)
    noise = rng.standard_normal(n)
    filt = signal.butter(3, (low, high), btype='bandpass', fs=rate, output='sos')
    wave = signal.sosfilt(filt, noise)
    # Short attack and a much longer retreat, with silence between sets.
    envelope = np.sin(np.pi * np.linspace(0, 1, n)**.66)**2
    return envelope * wave / np.std(wave)


def place(mix, start, wave, pan, level):
    i = int(start * rate) % len(mix)
    stereo = wave[:, None] * level * np.sqrt([(1-pan)/2, (1+pan)/2])
    length = min(len(mix)-i, len(wave))
    mix[i:i+length] += stereo[:length]
    mix[:len(wave)-length] += stereo[length:]


def render(name, seconds, count, cutoff, spray):
    mix = np.zeros((seconds * rate, 2), dtype='f4')
    period = seconds / count
    for i in range(count):
        start = (i + rng.uniform(-.16, .16)) * period
        pan = rng.uniform(-.58, .58)
        length = period * rng.uniform(1.12, 1.55)
        gain = rng.uniform(.52, 1)
        place(mix, start, swell(length, 95, cutoff), pan, gain)
        place(mix, start+.45, swell(length*.8, 180, cutoff*1.6), -pan, gain*.45)
        if spray:
            place(mix, start+.3, swell(length*.55, 580, 3200), pan, spray*gain)
        # Irregular small lapping or bubble sounds trail the main swell.
        for _ in range(rng.integers(4, 12)):
            f = rng.uniform(480, 1480) if spray else rng.uniform(330, 840)
            t = np.arange(int(rate*.15)) / rate
            ripple = np.sin(2*np.pi*f*t*(1+1.4*t)) * np.exp(-40*t) * np.minimum(1, t*550)
            place(mix, start+length*rng.uniform(.3, .86), ripple, rng.uniform(-.8, .8),
                  rng.uniform(.3, 1.4))
    mix *= min(.033/np.sqrt(np.mean(mix**2)), .32/np.max(np.abs(mix)))
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(rate),
                    '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '5',
                    str(here / (name+'.ogg'))], input=mix.tobytes(), check=True)


render('shore', 58, 10, 940, .29)
render('open-sea', 66, 18, 760, .23)
render('currents', 70, 9, 415, 0)
