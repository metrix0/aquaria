"""Offline stereo chamber-orchestra renderer for the Aquaria action suite.

Requires Python 3, NumPy, SciPy and FFmpeg with libvorbis. The game only
loads the finished Ogg files. Run fetch_samples.py CACHE first, then
render.py CACHE [--cue NAME]. All timing is in beats until mixing.
"""

import argparse
import json
import math
from pathlib import Path
import re
import subprocess
import tempfile
import warnings

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

from fetch_samples import local_file
from scores import SCORES

RATE = 44100
HERE = Path(__file__).resolve().parent
SUSTAIN = {'bow', 'strings', 'flute', 'clarinet', 'horn'}
RINGING = {'glock', 'harp', 'marimba', 'bass', 'timp', 'drum'}
PANS = {'cello': -.26, 'viola': -.42, 'strings': -.34, 'bow': -.12, 'bass': .02,
        'harp': .4, 'flute': .19, 'clarinet': .25, 'bassoon': -.1, 'horn': .15,
        'glock': .47, 'marimba': -.21, 'drum': 0, 'hand': -.18, 'conga': .24,
        'wood': -.32, 'shaker': .42, 'snare': .16, 'timp': -.06}


def load_bank(cache):
    manifest = json.loads((HERE / 'samples.json').read_text())
    bank = {}
    for instrument, entries in manifest['instruments'].items():
        samples = []
        for entry in entries:
            with warnings.catch_warnings():
                warnings.simplefilter('ignore', wavfile.WavFileWarning)
                source_rate, source = wavfile.read(local_file(cache, entry['path']))
            source = source.astype(np.float32)
            if source.ndim == 1:
                source = np.column_stack([source, source])
            if source_rate != RATE:
                divisor = math.gcd(source_rate, RATE)
                source = resample_poly(source, RATE // divisor, source_rate // divisor, axis=0)
            # Keep the recorded attack, stripping only silent pre-roll.
            mono_peak = np.max(np.abs(source), axis=1)
            start = max(0, int(np.argmax(mono_peak > mono_peak.max() * .018)) - 300)
            source = source[start:start + RATE * 6]
            cutoff = 27 if instrument in {'bass', 'drum', 'timp', 'bow'} else 48
            source = sosfilt(butter(2, cutoff, fs=RATE, btype='highpass', output='sos'), source, axis=0).astype(np.float32)
            blocks = len(source) // 2205
            energy = np.sqrt(np.mean(source[:blocks * 2205].reshape(blocks, 2205, 2)**2, axis=(1, 2)))
            loud = float(np.percentile(energy, 95)) if len(energy) else float(np.std(source))
            source /= max(loud, float(np.max(np.abs(source))) / 5, 1e-6)
            # VSCO's sampled note labels use middle C = C3 for these instruments;
            # the separately recorded harp instead labels middle C as C4.
            pitch = entry['note']
            if pitch is not None and instrument != 'harp':
                pitch += 12
            samples.append((pitch, source))
        bank[instrument] = samples
    return bank


def scale_note(key, scale, degree):
    octave, step = divmod(degree, 7)
    return key + octave * 12 + scale[step]


def in_register(note, center):
    return note + 12 * round((center - note) / 12)


def add_wrapped(buffer, data, start):
    start %= len(buffer)
    head = min(len(data), len(buffer) - start)
    buffer[start:start + head] += data[:head]
    buffer[:len(data) - head] += data[head:]


class Orchestra:
    def __init__(self, bank, samples, rng):
        self.bank = bank
        self.mix = np.zeros((samples, 2), np.float32)
        self.send = np.zeros_like(self.mix)
        self.rng = rng

    def note(self, instrument, pitch, time, duration, level, pan=None):
        choices = self.bank[instrument]
        if pitch is not None:
            nearest = min(abs(note - pitch) for note, _ in choices)
            choices = [(note, pcm) for note, pcm in choices if abs(note - pitch) == nearest]
        root, sample = choices[int(self.rng.integers(len(choices)))]
        # Individual takes, a few cents of tuning and small timing deviations.
        bend = self.rng.normal(0, .035 if pitch is not None else .10)
        ratio = 2 ** (((pitch - root if pitch is not None else 0) + bend) / 12)
        sustained = instrument in SUSTAIN
        release = .26 if sustained else (.8 if instrument in RINGING else .12)
        if instrument in {'glock', 'harp'}:
            release = 1.45
        if instrument in {'drum', 'timp'}:
            release = 1.2
        length = min(int((duration + release) * RATE), int((len(sample) - 1) / ratio))
        if length < 16:
            return
        points = np.arange(length, dtype=np.float32) * ratio
        left = points.astype(np.int32)
        frac = (points - left).astype(np.float32)[:, None]
        pcm = sample[left] * (1 - frac) + sample[left + 1] * frac
        attack = .06 if sustained else .007
        t = np.arange(length, dtype=np.float32) / RATE
        envelope = np.minimum(1, t / attack)
        decay = np.clip((duration + release - t) / release, 0, 1)
        envelope *= decay * decay
        # Smooth cutoffs even for a sample shorter than the required note.
        tail = min(length, int(.045 * RATE))
        envelope[-tail:] *= np.linspace(1, 0, tail, dtype=np.float32)
        if sustained:
            envelope *= .86 + .14 * np.sin(np.pi * np.clip(t / max(.05, duration), 0, 1))
        pan = float(np.clip((PANS[instrument] if pan is None else pan) + self.rng.uniform(-.045, .045), -.8, .8))
        # Preserve the stereo recording's room detail while placing each player.
        mid = (pcm[:, 0] + pcm[:, 1]) * .5
        side = (pcm[:, 0] - pcm[:, 1]) * .16
        pcm[:, 0] = (mid + side) * math.sqrt(1 - pan)
        pcm[:, 1] = (mid - side) * math.sqrt(1 + pan)
        pcm *= (envelope * level * self.rng.uniform(.93, 1.07))[:, None]
        start = round((time + self.rng.uniform(-.012, .012)) * RATE)
        add_wrapped(self.mix, pcm, start)
        send_level = .75 if sustained else .48
        if instrument in {'glock', 'harp'}:
            send_level = .9
        add_wrapped(self.send, pcm * send_level, start)

    def room(self, amount):
        # Diffuse stereo room with discrete early reflections and a band-limited
        # late field. Convolution tails wrap into the start of the loop.
        seconds = 1.6 + 2.2 * amount
        count = int(seconds * RATE)
        time = np.arange(count) / RATE
        for channel in range(2):
            noise = self.rng.normal(0, 1, count)
            noise = sosfilt(butter(2, [160, 4400], fs=RATE, btype='bandpass', output='sos'), noise)
            impulse = (noise * np.exp(-5.8 * time / seconds) * np.minimum(time / .065, 1)).astype(np.float32)
            impulse /= np.linalg.norm(impulse) + 1e-9
            impulse *= amount * .45
            for delay, gain in ((.031, .13), (.066, .09), (.105, .065), (.161, .04)):
                impulse[int((delay + channel * .007) * RATE)] += gain * amount
            source = self.send[:, channel] * .8 + self.send[:, 1 - channel] * .2
            wet = fftconvolve(source, impulse, mode='full')
            self.mix[:, channel] += wet[:len(self.mix)]
            self.mix[:len(wet) - len(self.mix), channel] += wet[len(self.mix):]
        return self.mix


def melody_bar(orchestra, score, bar, start, seconds, section, strength):
    tokens = score['melody'][section].split('|')[bar % 8].split()
    parsed = [(token.split('/')[0], float(token.split('/')[1]) if '/' in token else 1) for token in tokens]
    unit = seconds / sum(weight for _, weight in parsed)
    offset = 0
    lead = score['lead'][section]
    center = {'horn': 62, 'bassoon': 56, 'bow': 58, 'clarinet': 68, 'strings': 72,
              'flute': 77, 'glock': 80, 'marimba': 70}[lead]
    for position, (degree, weight) in enumerate(parsed):
        duration = unit * weight
        if degree != 'x':
            tonic = in_register(score['key'], center - 3)
            pitch = scale_note(tonic, score['scale'], int(degree))
            level = (.15 if lead in {'horn', 'flute', 'glock'} else .19) * strength
            level *= 1.08 if position == 0 else .93 if position % 2 else 1
            orchestra.note(lead, pitch, start + offset, duration * (.82 if position < len(parsed) - 1 else .88), level)
            # A chamber counterpart answers the main motif, particularly its
            # cadences. Leave space in the low register for player/battle SFX.
            if section == 3 and bar % 4 in (0, 2) and position == 0:
                echo = 'viola' if lead in {'horn', 'flute'} else 'harp'
                orchestra.note(echo, pitch - 12, start + offset + .07, duration * .72, level * .45)
        offset += duration


def arrange(name, score, bank):
    beat = 60 / score['bpm']
    seconds = score['meter'] * beat
    roots = list(map(int, score['chords'].split()))
    assert len(roots) == 32 and all(len(line.split('|')) == 8 for line in score['melody'])
    length = round(seconds * len(roots) * RATE)
    seed = sum((index + 1) * ord(letter) for index, letter in enumerate(name))
    orchestra = Orchestra(bank, length, np.random.default_rng(seed))
    for bar, root in enumerate(roots):
        start = bar * seconds
        section, phrase_bar = divmod(bar, 8)
        strength = (0.88, 1.03, .62, 1.12)[section]
        strength *= (0.92, 1, 1.04, .96, .98, 1.04, 1.07, .9)[phrase_bar]
        if name == 'boss':
            strength *= 1.06
        chord = [scale_note(score['key'], score['scale'], root + interval) for interval in (0, 2, 4, 6)]
        bass = in_register(chord[0], 42 if name != 'underground' else 38)
        bass_times = (0, .5) if section in (0, 2) else (0, .375, .75)
        for index, phase in enumerate(bass_times):
            note = bass if index != 1 else in_register(chord[2], bass + 4)
            orchestra.note(score['bass'], note, start + phase * seconds, seconds * (.37 if score['bass'] == 'bow' else .24), .145 * strength)
        # Sustained dyads provide harmonic weight; the voicing changes as the
        # action progresses and is deliberately absent from some measures.
        if section != 2 or phrase_bar % 2 == 0:
            for index in (1, 2) if section == 0 else (0, 1, 2):
                pitch = in_register(chord[index], 56 + index * 4)
                instrument = 'bow' if index == 0 else 'strings'
                orchestra.note(instrument, pitch, start + .07 + index * .034,
                               seconds * (.78 if section != 1 else .62), .052 * strength)
        patterns = ((0, 2, 1, 2, 0, 1, 3), (0, 1, 2, 3, 2, 1, 2),
                    (0, 2, 3, 1, 2, 0, 1), (0, 2, 1, 3, 2, 1, 0))
        hits = score['hits']
        for hit_index, phase in enumerate(hits):
            if section == 2 and hit_index % 2 and phrase_bar % 2 == 0:
                continue
            if phrase_bar == 7 and hit_index == len(hits) - 1:
                continue
            index = patterns[(section + phrase_bar // 2) % 4][hit_index]
            pitch = in_register(chord[index], 56 if score['pulse'] in {'cello', 'viola'} else 65)
            # The plucked and struck parts use the natural ringing tails while
            # short bows articulate syncopations with alternating real takes.
            duration = min(.31, beat * (.46 if score['pulse'] in {'cello','viola'} else .61))
            accent = 1 if hit_index == 0 or phase == .5 else .66 + (hit_index % 2) * .12
            orchestra.note(score['pulse'], pitch, start + phase * seconds, duration, .132 * strength * accent)
        # Characteristic color: intermittent high mallets, harp answering lines,
        # or a second bowed ostinato. It has an independent rhythmic contour.
        if section != 2 or phrase_bar in (3, 7):
            phases = (.28, .67) if phrase_bar % 2 == 0 else (.185, .56, .84)
            for i, phase in enumerate(phases):
                pitch = in_register(chord[(i + bar) % 4], 76 if score['color'] in {'glock', 'harp'} else 64)
                orchestra.note(score['color'], pitch, start + phase * seconds, beat * .52, .064 * strength)
        first, second, third = score['drums']
        orchestra.note(first, None, start, beat * .52, .105 * strength)
        if section != 2 or phrase_bar % 3 == 2:
            phase = .5 if score['meter'] != 3.5 else 3/7
            orchestra.note(second, None, start + phase * seconds, beat * .33, .070 * strength)
        if section in (1, 3) or phrase_bar % 2 == 1:
            for phase in ((.25, .75) if score['meter'] >= 4 else (1/3, 5/6)):
                orchestra.note(third, None, start + phase * seconds, beat * .24, .045 * strength)
        if phrase_bar in (3, 7) and section != 2:
            for i, phase in enumerate((.78, .9)):
                orchestra.note(second, None, start + phase * seconds, beat * .18, (.045 + .015 * i) * strength)
        melody_bar(orchestra, score, bar, start, seconds, section, strength)
    return orchestra.room(score['room'])


def loudness(path):
    result = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(path), '-af',
                             'loudnorm=I=-18:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'],
                            capture_output=True, text=True, check=True)
    return json.loads(re.findall(r'\{[^{}]*\}', result.stderr)[-1])


def export(name, score, pcm):
    with tempfile.TemporaryDirectory(prefix='aquaria-action-') as temp:
        wav = Path(temp) / 'premaster.wav'
        wavfile.write(wav, RATE, pcm.astype(np.float32))
        stats = loudness(wav)
        gain = 10 ** ((-18 - float(stats['input_i'])) / 20)
        pcm *= gain
        # A soft knee preserves transients and reserves true-peak headroom for
        # the lossy encoder. Applied memorylessly so the loop remains periodic.
        limit = 10 ** (-1.7 / 20)
        knee = limit * .75
        high = np.abs(pcm) > knee
        pcm[high] = np.sign(pcm[high]) * (knee + (limit - knee) * np.tanh((np.abs(pcm[high]) - knee) / (limit - knee)))
        wavfile.write(wav, RATE, pcm.astype(np.float32))
        destination = HERE / (name + '.ogg')
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav),
                        '-c:a', 'libvorbis', '-q:a', '5', '-metadata', 'title=' + score['title'],
                        '-metadata', 'artist=Aquaria — Action Suite', '-metadata', 'album=Aquaria',
                        str(destination)], check=True)
    measured = loudness(destination)
    print(f"{name:14} {len(pcm)/RATE:6.2f}s  {measured['input_i']:>6} LUFS-I  {measured['input_tp']:>6} dBTP  {destination.stat().st_size/1e6:.2f} MB", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--cue', choices=SCORES)
    args = parser.parse_args()
    bank = load_bank(args.cache)
    for name, score in SCORES.items():
        if args.cue is None or name == args.cue:
            export(name, score, arrange(name, score, bank))


if __name__ == '__main__':
    main()
