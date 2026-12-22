"""Offline performance, mixing and mastering for the exploration cues.

Usage: python render.py /path/to/sample-cache [cue-name ...]
The adjacent sample-manifest.json gives pinned URLs to reproduce the cache.
Requires Python 3, NumPy, SciPy and FFmpeg. No runtime production dependencies.
"""
from pathlib import Path
import argparse
import concurrent.futures
import hashlib
import json
import math
import re
import subprocess
import tempfile
import urllib.request
import warnings

import numpy as np
from scipy import signal
from scipy.io import wavfile
from score import all_scores

SR = 44100
HERE = Path(__file__).resolve().parent
MIDDLE_C = {"harp": 60}  # other source sets label middle C as C3
SUSTAIN = {"cello", "flute", "bass-recorder", "glass", "bowed-vibes"}
PERCUSSION = {"drum", "rim", "shaker"}
NOTE = re.compile(r"([A-G])([#b]?)(-?\d)")
PITCHES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}

# Soft acoustic instruments are placed at a consistent apparent distance.
# Each value controls the extra natural decay allowed after note-off.
RING = {"harp": 1.5, "vibes": 1.75, "pizz": .65, "kalimba": .7,
        "balafon": .4, "drum": .55, "rim": .30, "shaker": .17}


def midi(note):
    letter, accidental, octave = NOTE.fullmatch(note).groups()
    return (int(octave) + 1) * 12 + PITCHES[letter] + {"": 0, "#": 1, "b": -1}[accidental]


def load_manifest():
    return json.loads((HERE / "sample-manifest.json").read_text(encoding="utf-8"))


def obtain_samples(directory, manifest):
    def obtain(entry):
        path = directory / entry["instrument"] / Path(entry["path"]).name
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.is_file():
            data = urllib.request.urlopen(entry["url"], timeout=90).read()
            path.write_bytes(data)
        if hashlib.sha256(path.read_bytes()).hexdigest() != entry["sha256"]:
            raise ValueError(f"Sample hash mismatch: {path}")
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(obtain, manifest))


def read_recording(path):
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", wavfile.WavFileWarning)
        rate, raw = wavfile.read(path)
    divisor = float(2 ** (8 * raw.dtype.itemsize - 1)) if raw.dtype.kind == "i" else 1
    samples = np.asarray(raw, dtype=np.float32) / divisor
    if samples.ndim == 1:
        samples = np.repeat(samples[:, None], 2, axis=1)
    elif samples.shape[1] != 2:
        raise ValueError(f"Unexpected channels: {path}")
    if rate != SR:
        gcd = math.gcd(SR, rate)
        samples = signal.resample_poly(samples, SR // gcd, rate // gcd, axis=0)
    samples = signal.sosfilt(signal.butter(2, 35, "highpass", fs=SR, output="sos"),
                             samples, axis=0).astype(np.float32)
    # Discard only recorder lead-in, preserving pluck, breath and bow transients.
    frames = np.max(abs(samples), axis=1)
    onset = np.flatnonzero(frames > max(.0003, float(frames.max()) * .012))
    if len(onset):
        samples = samples[max(0, onset[0] - int(.018 * SR)):]
    return samples


def tune(samples, expected_midi):
    """Correct each recording's measured tuning while retaining expressive vibrato."""
    mono = samples.mean(axis=1)
    window = mono[round(.12 * SR):round(1.2 * SR)]
    if len(window) < .1 * SR:
        return expected_midi
    spectrum = abs(np.fft.rfft(window * np.hanning(len(window)), n=262144))
    expected_hz = 440 * 2 ** ((expected_midi - 69) / 12)
    # At least one harmonic is present on all pitched recordings. Search a
    # narrow range around the labelled root (some instruments lack a strong f0).
    estimates = []
    for harmonic in (1, 2, 3, 4):
        hz = expected_hz * harmonic
        lo, hi = round(hz * .957 * 262144 / SR), round(hz * 1.045 * 262144 / SR)
        if hi >= len(spectrum) or hi <= lo:
            continue
        peak = lo + int(np.argmax(spectrum[lo:hi]))
        amplitude = spectrum[peak]
        if amplitude < spectrum.max() * .045:
            continue
        y = np.log(spectrum[peak-1:peak+2] + 1e-10)
        correction = .5 * (y[0] - y[2]) / min(-1e-10, y[0]-2*y[1]+y[2])
        measured = (peak + np.clip(correction, -.5, .5)) * SR / 262144 / harmonic
        estimates.append((amplitude / math.sqrt(harmonic), measured))
    if not estimates:
        return expected_midi
    measured = max(estimates)[1]
    return 69 + 12 * math.log2(measured / 440)


class Library:
    def __init__(self, directory, manifest):
        self.recordings = {}
        for entry in manifest:
            inst = entry["instrument"]
            path = directory / inst / Path(entry["path"]).name
            samples = read_recording(path)
            # Normalize the strongest short RMS window to a common dynamic,
            # rather than maximizing a single peak or amplifying tail noise.
            chunk = int(.15 * SR)
            powers = np.mean(samples[:len(samples)//chunk*chunk].reshape(-1, chunk, 2)**2,
                             axis=(1, 2))
            rms = math.sqrt(float(max(powers))) if len(powers) else float(np.std(samples))
            samples *= .24 / max(rms, .0001)
            root = actual = 0
            if inst not in PERCUSSION:
                label = re.search(r"_([A-G][#b]?\d)_", path.name).group(1)
                root = midi(label) + (0 if inst in MIDDLE_C else 12)
                actual = tune(samples, root)
            self.recordings.setdefault(inst, []).append((root, actual, samples))

    def perform(self, inst, note, length, style, rng):
        pitch = midi(note) if inst not in PERCUSSION else 0
        recordings = self.recordings[inst]
        distance = min(abs(r[0] - pitch) for r in recordings)
        closest = [r for r in recordings if abs(r[0] - pitch) == distance]
        _, root_pitch, recording = closest[int(rng.integers(len(closest)))]
        # Real performances retain the individuality of each recording.
        cents = rng.normal(0, .018) if inst not in PERCUSSION else rng.normal(0, .10)
        ratio = 2 ** ((pitch - root_pitch + cents) / 12)
        sustain = inst in SUSTAIN
        release = (.65 if style == "wash" else .32) if sustain else RING.get(inst, .7)
        if inst in PERCUSSION:
            release = .10
        total = min(length + release, (len(recording) - 2) / (SR * ratio))
        n = max(2, int(total * SR))
        indices = np.arange(n, dtype=np.float64) * ratio
        index = indices.astype(np.int32)
        fraction = (indices - index).astype(np.float32)[:, None]
        source = recording[index] * (1 - fraction) + recording[index + 1] * fraction
        env = np.ones(n, dtype=np.float32)
        if sustain:
            # Preserve natural variation, with legato-like note ends and
            # expressive slow swells for the glass/tremulous bowed textures.
            attack = .34 if style == "wash" else .06 if inst in ("flute","bass-recorder") else .13
            if inst == "glass":
                attack *= 1.5
            release_start = min(length, total * .90)
            attack_n = min(n, max(2, int(min(attack, length*.35) * SR)))
            env[:attack_n] *= np.sin(np.linspace(0, np.pi/2, attack_n))**2
            if style == "wash":
                env *= .78 + .22 * np.sin(np.linspace(0, np.pi, n))**2
            release_n = n - min(n-1, int(release_start * SR))
        else:
            # Plucked/mallet tails are allowed to ring and decay naturally.
            attack_n = min(n, 56)
            env[:attack_n] *= np.linspace(0, 1, attack_n)
            release_n = min(n, max(2, int(min(.35, release) * SR)))
            if total > length:
                tail = np.maximum(0, np.arange(n, dtype=np.float32)/SR - length)
                env *= np.exp(-tail / max(.1, release * .55))
        env[-release_n:] *= np.cos(np.linspace(0, np.pi/2, release_n))**2
        audio = source * env[:, None]
        if style in ("soft", "wash"):
            cutoff = 3200 if style == "soft" else 1800
            audio = signal.sosfilt(signal.butter(2, cutoff, fs=SR, output="sos"),
                                   audio, axis=0).astype(np.float32)
        return audio


def add_wrapped(destination, position, audio):
    """Sum a performance tail into a circular timeline across its musical seam."""
    position %= len(destination)
    first = min(len(audio), len(destination) - position)
    destination[position:position+first] += audio[:first]
    if first < len(audio):
        destination[:len(audio)-first] += audio[first:]


def reverb(mix, amount, decay, rng):
    """Stereo chamber: decorrelated early reflections and diffuse late field.
    Circular convolution keeps reverb from the previous phrase under bar one.
    """
    n = len(mix)
    seconds = min(6.0, decay * 1.4)
    t = np.arange(round(SR * seconds)) / SR
    wet = np.empty_like(mix)
    for ch in (0, 1):
        noise = rng.normal(size=len(t)).astype(np.float32)
        ir = signal.sosfilt(signal.butter(2, 4800, fs=SR, output="sos"), noise)
        ir *= np.minimum(1, t / .085) * 10**(-3*t/decay)
        ir[:int(.019*SR)] = 0
        ir /= max(np.sqrt(np.sum(ir**2)), .0001)
        for delay, level in ((.031,.11),(.047,.10),(.073,.08),(.109,.065),(.161,.04)):
            ir[round((delay + ch * .0037)*SR)] += level
        feed = (.72*mix[:,ch] + .28*mix[:,1-ch]).astype(np.float32)
        wet[:,ch] = np.fft.irfft(np.fft.rfft(feed) *
                                 np.fft.rfft(ir.astype(np.float32), n=n), n=n)
    return (mix + amount*wet).astype(np.float32)


def measure(path):
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af",
           "loudnorm=I=-18:TP=-1.5:LRA=20:print_format=json", "-f", "null", "-"]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return json.loads(re.search(r"\{\s*\"input_i\".*?\}", proc.stderr, re.S).group())


def render(score, library, directory, seed):
    rng = np.random.default_rng(seed)
    seconds_per_beat = 60 / score.bpm
    mix = np.zeros((round(score.seconds*SR),2), dtype=np.float32)
    for beat, duration, inst, pitch, level, pan, style in score.notes:
        bar_count = len(score.chords)
        phrase = beat / (score.meter * bar_count)
        # Microtiming, metre and phrase dynamics without wandering ensemble tempo.
        swell = .94 + .10 * math.sin(2*math.pi*(phrase-.12))
        accent = 1.045 if abs(beat % score.meter) < .1 else .98
        articulation = (.94 if inst in SUSTAIN else 1.0) * rng.uniform(.96,1.04)
        start = round((beat * seconds_per_beat + rng.normal(0,.013 if inst in PERCUSSION else .021)) * SR)
        raw = library.perform(inst, pitch, duration * seconds_per_beat * articulation, style, rng)
        mid = raw.mean(axis=1)
        side = (raw[:,0]-raw[:,1]) * .5
        # Retain the acoustic stereo image yet keep individual players located.
        angle = (np.clip(pan + rng.normal(0,.027),-.9,.9) + 1) * np.pi/4
        stereo = np.column_stack(((mid+.48*side)*np.cos(angle),
                                  (mid-.48*side)*np.sin(angle))).astype(np.float32)
        stereo *= level * swell * accent * rng.uniform(.91,1.09)
        add_wrapped(mix,start,stereo)
    mix = reverb(mix,score.reverb,score.decay,rng)
    # Frequency shaping is also circular, preventing a filter-reset seam.
    frequencies = np.fft.rfftfreq(len(mix),1/SR)
    low = 1 - .6/(1+(frequencies/110)**2)
    high = 1/np.sqrt(1+(frequencies/14500)**6)
    mix = np.fft.irfft(np.fft.rfft(mix,axis=0)*(low*high)[:,None],n=len(mix),axis=0).astype(np.float32)
    output = directory / (score.name+".ogg")
    with tempfile.TemporaryDirectory() as temp:
        wav = Path(temp)/"mix.wav"
        wavfile.write(wav,SR,mix)
        initial = measure(wav)
        gain_db = min(-18-float(initial["input_i"]), -1.55-float(initial["input_tp"]))
        mix *= 10**(gain_db/20)
        wavfile.write(wav,SR,mix)
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(wav),
                        "-c:a","libvorbis","-q:a","5.5","-metadata",f"title={score.name.replace('-',' ').title()}",
                        "-metadata","artist=Aquaria Original Exploration Score",str(output)],check=True)
        final = measure(output)
    print(f"{score.name:15s} {len(mix)/SR:6.2f}s  {final['input_i']:>6} LUFS-I  "
          f"{final['input_tp']:>6} dBTP   {output.stat().st_size//1024} KiB",flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("cache",type=Path,help="Outside of the repository; contains instrument sample folders")
    parser.add_argument("cues",nargs="*",help="Optional individual cue names")
    args = parser.parse_args()
    manifest = load_manifest()
    obtain_samples(args.cache,manifest)
    library = Library(args.cache,manifest)
    for i,score in enumerate(all_scores()):
        if not args.cues or score.name in args.cues:
            render(score,library,HERE.parent,19217+i*101)


if __name__ == "__main__":
    main()
