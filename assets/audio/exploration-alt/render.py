"""Original exploration score — eight different cyclic chamber arrangements.

Run: python render.py PATH_TO_VSCO_SUBSET [cue-name ...]
Requires numpy, scipy, ffmpeg. Source files are downloaded by fetch_samples.py.
The score is intentionally editable: chord voicings and melodic phrases are
written out bar by bar; durations are in quarter-note beats.
"""
from dataclasses import dataclass
from pathlib import Path
import json
import math
import re
import subprocess
import sys
import tempfile
import warnings

import numpy as np
from scipy import signal
from scipy.io import wavfile

RATE = 44100
HERE = Path(__file__).resolve().parent
PITCHES = {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
SUSTAIN = {'cello','viola','violin','clarinet','flute','horn'}
PAN = {'harp':-.35,'glock':.37,'marimba':-.35,'flute':.22,'clarinet':-.18,
       'cello':.20,'viola':-.22,'violin':.12,'bass':.05,'horn':-.2,
       'drum':.05,'wood':-.4,'shaker':.45,'bells':.35}
# Relative levels after sample RMS matching. Wind and string sounds retain their
# original attacks, breath, bow pressure, vibrato and room coloration.
LEVEL = {'harp':.75,'glock':.48,'marimba':.72,'flute':.70,'clarinet':.74,
         'cello':.66,'viola':.54,'violin':.51,'bass':.82,'horn':.60,
         'drum':.63,'wood':.47,'shaker':.32,'bells':.32}
def midi(note):
    key, accidental, octave = re.fullmatch(r'([A-G])([#b]?)(-?\d)', note).groups()
    return (int(octave)+1)*12 + PITCHES[key] + (1 if accidental=='#' else -1 if accidental=='b' else 0)

def hz(note):
    return 440 * 2 ** ((note - 69) / 12)

def fade(n):
    return .5 - .5 * np.cos(np.linspace(0, np.pi, n, dtype=np.float32))

def read_sample(path):
    with warnings.catch_warnings():
        warnings.simplefilter('ignore')
        rate, data = wavfile.read(path)
    if data.dtype.kind == 'i':
        data = data.astype(np.float32) / (2**(data.dtype.itemsize*8-1))
    else:
        data = data.astype(np.float32)
    if data.ndim == 2:
        data = data.mean(axis=1)
    if rate != RATE:
        divisor = math.gcd(rate, RATE)
        data = signal.resample_poly(data, RATE//divisor, rate//divisor)
    # Preserve natural attacks, remove only empty pre-roll.
    peak = np.max(np.abs(data))
    indices = np.flatnonzero(np.abs(data) > peak * .012)
    if indices.size:
        data = data[max(0, indices[0]-int(.018*RATE)):min(len(data),indices[-1]+int(.09*RATE))]
    data = signal.sosfilt(signal.butter(2, 28, 'highpass', fs=RATE, output='sos'), data).astype(np.float32)
    return data

def measured_root(data, expected):
    # Use the documented filename pitch class and the instrument's octave
    # convention. Estimate tuning from its fundamental and overtones.
    length = min(len(data), 65536)
    start = min(int(.06*RATE), max(0,len(data)-length))
    spectrum = np.abs(np.fft.rfft(data[start:start+length]*np.hanning(length), n=131072))
    resolution = RATE/131072
    candidates = []
    for harmonic in (1, 2, 3, 4):
        frequency = hz(expected)*harmonic
        if frequency < 30 or frequency > 4200:
            continue
        low = max(2,int(frequency*.965/resolution))
        high = min(len(spectrum)-1,int(frequency*1.035/resolution)+1)
        index = low+np.argmax(spectrum[low:high])
        strength = spectrum[index]
        if index <= 1 or index >= len(spectrum)-1:
            continue
        a,b,c = np.log(np.maximum(spectrum[index-1:index+2],1.e-10))
        delta = .5*(a-c)/(a-2*b+c) if abs(a-2*b+c)>1.e-10 else 0
        measured = (index+np.clip(delta,-.5,.5))*resolution
        candidates.append((strength/math.sqrt(harmonic),measured/harmonic))
    if not candidates:
        return expected
    strength,measured = max(candidates)
    cents = 1200*np.log2(measured/hz(expected))
    return expected + float(np.clip(cents,-40,40))/100

class Bank:
    def __init__(self, folder):
        self.samples = {}
        for instrument in PAN:
            options = []
            for file in sorted((folder/instrument).glob('*.wav')):
                data = read_sample(file)
                match = re.search(r'_([A-G][#b]?\d)(?:_|\.wav)',file.name)
                # Harp files use scientific pitch notation; the other pitched
                # VSCO sets use C3 = middle C (including the mallet recordings).
                root = measured_root(data,midi(match[1])+(0 if instrument=='harp' else 12)) if match else None
                # Match the loudness of the active recording, not its silence.
                block = max(1,int(.065*RATE))
                nblocks = len(data)//block
                rms = np.sqrt(np.mean(data[:nblocks*block].reshape(nblocks,block)**2,axis=1)) if nblocks else np.array([np.std(data)])
                data *= np.float32(.105/max(float(np.percentile(rms,85)),.015))
                options.append((root,data,file.name))
            if not options:
                raise RuntimeError(f'No source recordings for {instrument}')
            self.samples[instrument]=options
            if options[0][0] is not None:
                print(instrument, 'roots', ', '.join(f'{name}={root:.1f}' for root,_,name in options),flush=True)
    def voice(self,instrument,note,seconds,dynamic,rng,colour=None):
        choices = self.samples[instrument]
        if note is None:
            root,data,_ = choices[int(rng.integers(len(choices)))]
            ratio = rng.uniform(.97,1.03)
        else:
            root,data,_ = min(choices, key=lambda x: abs(x[0]-note)+rng.uniform(0,.13))
            ratio = 2**((note-root+rng.uniform(-.035,.035))/12)
        # Pitch interpolation over recorded PCM. Bandlimited polyphase
        # conversion was already applied when the recording was loaded.
        count = int((len(data)-2)/ratio)
        x = np.interp(np.arange(count)*ratio,np.arange(len(data)),data).astype(np.float32)
        sustained = instrument in SUSTAIN
        release = (.28 if instrument in {'flute','clarinet','horn'} else .48) if sustained else .6
        target = max(2,int((seconds+release)*RATE))
        if sustained and len(x) < target:
            # Extend only the natural steady/bowed part, with overlapping
            # crossfades. Keep the onset of the actual performance intact.
            overlap = min(int(.25*RATE), len(x)//4)
            begin = min(int(.4*RATE),len(x)//4)
            finish = max(begin+overlap+1,min(len(x)-overlap,int(len(x)*.75)))
            grain = x[begin:finish]
            if len(grain) > overlap+1:
                extended = x[:finish].copy()
                cross = fade(overlap)
                while len(extended)<target:
                    extended[-overlap:] = extended[-overlap:]*(1-cross) + grain[:overlap]*cross
                    extended = np.concatenate((extended,grain[overlap:]))
                x=extended
        # Plucks are allowed to decay; bowed and wind notes release gently.
        if sustained:
            x=x[:target].copy()
            n=min(len(x),int(release*RATE))
            x[-n:]*=fade(n)[::-1]
            n=min(len(x),int((.025 if instrument in {'flute','clarinet'} else .085)*RATE))
            x[:n]*=fade(n)
            # Breath and bow-shaped emphasis through each phrase.
            shape = np.linspace(0,1,len(x),dtype=np.float32)
            x*=.80+.20*np.sin(np.pi*shape)
        else:
            x=x[:target].copy()
            n=min(len(x),int(.09*RATE))
            x[-n:]*=fade(n)[::-1]
            x[:min(len(x),80)]*=fade(min(len(x),80))
        if colour:
            x=signal.sosfilt(signal.butter(2,colour,'lowpass',fs=RATE,output='sos'),x).astype(np.float32)
        return x * np.float32(dynamic*LEVEL[instrument])

@dataclass
class Cue:
    name: str
    bpm: int
    beats: int
    chords: str
    melody: str
    wet: float
    space: float
    colour: int

# Each harmony lists a bass note and carefully voiced upper chord notes.
# Alternate lines establish and answer motifs across whole sections.
VOICINGS = {
    'D': 'D3 A3 F#4 A4','Dadd9':'D3 A3 E4 F#4','Dmaj7':'D3 A3 C#4 F#4',
    'G':'G2 D3 B3 G4','Gmaj7':'G2 D3 F#4 B4','G6':'G2 D3 B3 E4',
    'Gadd9':'G2 D3 A4 B4','A':'A2 E3 C#4 A4','Asus':'A2 E3 D4 B4',
    'A7':'A2 E3 G4 C#5','F#m':'F#2 C#3 A3 E4','Bm':'B2 F#3 D4 A4',
    'Bm7':'B2 F#3 A3 D4','Em':'E2 B2 G3 D4','Em9':'E2 B3 D4 F#4 G4',
    'Emadd9':'E2 B3 F#4 G4','C':'C3 G3 E4 B4','Cmaj7':'C3 G3 B3 E4',
    'Cadd9':'C3 G3 D4 E4','C6':'C3 G3 A3 E4','Am':'A2 E3 C4 G4',
    'Am9':'A2 E3 G3 B3 C4','Am6':'A2 E3 F#3 C4','Dm':'D3 A3 F4 C5',
    'Dm9':'D3 A3 C4 E4 F4','F':'F2 C3 A3 E4','Fmaj7':'F2 C3 E4 A4',
    'Bb':'Bb2 F3 A3 D4','Bbmaj7':'Bb2 F3 A3 D4','B':'B2 F#3 D#4 A4',
    'C#m':'C#3 G#3 E4 B4','C#m9':'C#3 G#3 B3 D#4 E4',
    'Amaj7':'A2 E3 G#3 C#4','G#sus':'G#2 D#3 C#4 F#4',
    'G#':'G#2 D#3 B#3 F#4','E':'E2 B3 G#4 B4','Emaj7':'E2 B3 D#4 G#4',
    'F#m7':'F#2 C#3 E4 A4','Fm':'F2 C3 Ab3 Eb4',
    'Fm9':'F2 C3 Eb4 G4 Ab4','Ab':'Ab2 Eb3 G3 C4','Eb':'Eb2 Bb3 G4 Bb4',
    'Db':'Db3 Ab3 F4 C5','Bb7':'Bb2 F3 Ab3 D4','Bbm':'Bb2 F3 Ab3 Db4',
    'Cm':'C3 G3 Bb3 Eb4','Cm9':'C3 G3 Bb3 D4 Eb4','Gm':'G2 D3 F3 Bb3',
}
# B#3 is enharmonic to C4 and the parser accepts the accidental normally.
CUES = [
Cue('island',76,4,
'Dadd9 Dmaj7 Gmaj7 D | Bm7 G6 Em9 Asus | D Gmaj7 F#m Bm | Em9 Gadd9 A7 D | G6 F#m Bm7 Em | Gmaj7 D Asus Dadd9',
'''F#4:1 A4:.5 B4:.5 A4:1 E4:1 | F#4:1.5 E4:.5 D4:2 | E4:1 G4:1 F#4:2 | -:1 A4:1 F#4:1 E4:1
D4:1 F#4:1 A4:1 B4:1 | D5:2 B4:1 A4:1 | G4:1 E4:1 F#4:2 | -:1 E4:.5 F#4:.5 A4:2
F#4:1 A4:.5 B4:.5 A4:1 D5:1 | B4:1.5 A4:.5 G4:2 | C#5:1 A4:1 F#4:2 | B4:2 A4:1 F#4:1
E4:1 G4:.5 B4:.5 A4:2 | D5:1 E5:1 F#5:2 | E5:1 C#5:1 B4:1 G4:1 | A4:2 F#4:2
-:1 B4:1 G4:1 E4:1 | A4:2 G#4:.5 F#4:1.5 | D5:1 B4:1 A4:1 F#4:1 | G4:2 E4:2
B4:1 A4:1 F#4:1 E4:1 | F#4:1 A4:1 D5:2 | E5:1 B4:1 A4:2 | F#4:2 E4:1 -:1''',.23,1.25,7200),
Cue('island-night',64,4,
'Bm7 Gmaj7 Dmaj7 F#m | Em9 G6 Asus Bm | Dmaj7 Bm7 Gmaj7 Em | F#m Gmaj7 A Bm | Em9 Dmaj7 G6 Bm7',
'''-:1 F#4:1 D5:2 | B4:2 A4:1 F#4:1 | E4:1.5 F#4:.5 A4:2 | C#5:2 -:2
G4:1 B4:1 F#4:2 | E4:2 B4:2 | A4:1.5 E5:.5 D5:2 | F#4:3 -:1
A4:1 C#5:1 F#5:2 | E5:1 D5:2 B4:1 | B4:1 A4:1 G4:2 | E4:2 -:2
F#4:1 C#5:1 B4:2 | D5:1 B4:1 A4:2 | E5:2 C#5:1 A4:1 | B4:3 -:1
E4:1 G4:1 B4:2 | A4:2 F#4:1 E4:1 | B4:1 A4:1 E4:2 | F#4:2 D4:1 -:1''',.32,1.7,4800),
Cue('ocean',60,4,
'Em9 Cmaj7 Gmaj7 Dadd9 | Am9 Emadd9 Cmaj7 B | Em9 G6 Dmaj7 Am6 | Cmaj7 Emadd9 Asus B | Am9 Cmaj7 Dadd9 Em9',
'''-:1 B4:1 F#5:2 | E5:2 D5:1 B4:1 | A4:2 G4:2 | F#4:1 A4:1 E5:2
C5:2 B4:1 A4:1 | G4:1 B4:3 | E5:2 D5:1 G4:1 | F#4:2 -:2
B4:1 E5:1 G5:2 | F#5:2 E5:2 | D5:1 A4:1 F#4:2 | C5:1 B4:1 A4:2
E5:1 G5:1 B5:2 | A5:2 G5:1 E5:1 | D5:1 E5:1 B4:2 | D#5:2 B4:2
C5:2 E5:1 B4:1 | G4:1 B4:1 E5:2 | F#5:2 A4:2 | G4:3 -:1''',.49,2.6,4500),
Cue('sailing',84,3,
'G D Em C | G D C D | G G6 C D | Em C G D | Bm C G Am | Em C D G | C G Em D | C Am D G G6 C D G',
'''D5:.5 G5:.5 A5:.5 G5:.5 D5:1 | F#5:.5 A5:.5 B5:1 A5:1 | G5:.5 E5:.5 B4:1 E5:1 | G5:1 E5:.5 D5:.5 C5:1
D5:.5 G5:.5 A5:.5 B5:.5 G5:1 | A5:1 F#5:.5 E5:.5 D5:1 | E5:.5 G5:.5 C6:1 B5:1 | A5:2 -:1
G4:.5 B4:.5 D5:1 G5:1 | E5:1 D5:.5 B4:.5 G4:1 | C5:.5 E5:.5 G5:1 A5:1 | F#5:1 A5:1 D5:1
B4:.5 E5:.5 G5:.5 F#5:.5 E5:1 | C5:1 E5:1 G5:1 | D5:.5 B4:.5 G4:1 B4:1 | A4:1 D5:1 F#5:1
F#5:.5 B5:.5 A5:1 F#5:1 | E5:.5 G5:.5 C6:1 G5:1 | B5:1 A5:.5 G5:.5 D5:1 | E5:1 C5:1 A4:1
B4:.5 E5:.5 G5:1 B5:1 | C6:1 G5:.5 E5:.5 D5:1 | A5:1 F#5:1 E5:1 | G5:2 D5:1
E5:.5 G5:.5 C6:1 B5:1 | G5:.5 D5:.5 B4:1 G4:1 | B4:.5 E5:.5 G5:1 D5:1 | F#5:1 E5:1 D5:1
C5:.5 E5:.5 G5:1 E5:1 | A4:1 C5:1 E5:1 | D5:.5 F#5:.5 A5:1 C6:1 | B5:2 G5:1
E5:1 D5:1 B4:1 | C5:.5 E5:.5 G5:1 A5:1 | F#5:1 A5:1 D5:1 | G5:2 -:1''',.24,1.35,8200),
Cue('cave',61,5,
'C#m9 Amaj7 Emaj7 G#sus | C#m F#m7 Amaj7 G# | C#m9 Emaj7 F#m7 Amaj7 | G#sus Amaj7 G# C#m9',
'''-:2 G#4:1 E5:1 D#5:1 | C#5:2 -:3 | B4:1 G#4:2 -:2 | D#5:2 C#5:1 -:2
G#4:1 E4:1 C#4:2 -:1 | A4:2 F#4:1 -:2 | E5:1 B4:1 C#5:2 -:1 | G#4:3 -:2
-:1 E5:1 G#5:3 | F#5:2 D#5:2 -:1 | C#5:2 A4:2 -:1 | B4:2 E5:1 C#5:2
D#5:3 -:2 | E5:1 C#5:3 -:1 | B#4:1 D#5:1 G#4:2 -:1 | E4:3 -:2''',.48,2.9,5700),
Cue('underground',72,4,
'Fm9 Db Ab Eb | Bbm Fm9 Bb7 Fm | Ab Eb Cm9 Db | Fm9 Bb7 Eb Fm | Bbm Db Ab Cm | Fm9 Bb7 Db Fm9',
'''C4:1 Ab4:2 G4:1 | F4:2 Db4:1 -:1 | Eb4:1 G4:1 C5:2 | Bb4:2 G4:2
F4:2 Db4:2 | C4:1 Ab4:1 G4:2 | F4:1 D4:1 Bb3:2 | C4:3 -:1
Eb4:1 Ab4:1 C5:2 | Bb4:2 G4:1 Eb4:1 | G4:1 Bb4:1 D5:2 | C5:2 Ab4:1 F4:1
C5:1 Ab4:1 G4:1 F4:1 | D4:1 F4:1 Bb4:2 | G4:1 Bb4:1 Eb5:2 | C5:2 Ab4:2
F4:1 Bb4:1 Db5:2 | C5:2 Ab4:1 F4:1 | Eb4:1 G4:1 C5:2 | G4:1 Eb4:1 D4:2
F4:1 C5:1 G4:2 | F4:1 D4:1 Bb3:2 | Ab3:1 Db4:1 F4:2 | C4:3 -:1''',.32,2.0,4300),
Cue('jungle',84,4,
'Am6 D G6 Em | Am9 C Dm9 Am | Fmaj7 Gadd9 Am6 D | Em G6 D Am9 | C G Am6 D | Fmaj7 Em D Am6',
'''E5:.5 G5:.5 A5:1 E5:.5 D5:.5 C5:1 | F#5:.5 A5:.5 B5:1 A5:1 F#5:1 | G5:1 E5:.5 D5:.5 B4:1 D5:1 | E5:1 B4:1 G4:2
C5:.5 E5:.5 A5:1 B5:.5 A5:.5 G5:1 | E5:1 G5:1 D5:1 E5:1 | F5:.5 A5:.5 C6:1 E5:.5 F5:.5 D5:1 | E5:2 C5:1 -:1
A5:1 G5:.5 F5:.5 E5:1 C5:1 | D5:.5 G5:.5 B5:1 A5:1 G5:1 | E5:.5 A5:.5 C6:1 B5:.5 A5:.5 E5:1 | F#5:1 A5:1 D5:2
G5:.5 E5:.5 B4:1 D5:1 E5:1 | B4:.5 D5:.5 G5:1 E5:1 B4:1 | A4:.5 D5:.5 F#5:1 A5:1 F#5:1 | E5:2 A4:2
-:1 C5:.5 E5:.5 G5:1 E5:1 | B4:.5 D5:.5 G5:1 A5:.5 G5:.5 D5:1 | E5:.5 A5:.5 B5:1 C6:.5 B5:.5 A5:1 | F#5:1 D5:1 E5:2
C6:1 A5:.5 G5:.5 F5:1 E5:1 | B5:1 G5:.5 E5:.5 B4:1 G4:1 | A4:.5 D5:.5 F#5:1 A5:1 D5:1 | E5:2 C5:1 -:1''',.22,1.15,8000),
Cue('jungle-night',66,4,
'Am9 Fmaj7 Dm9 Em | Cmaj7 Am9 F Em | Dm9 Am6 G6 Fmaj7 | Am9 Cmaj7 Dm9 Em | Fmaj7 G6 Cmaj7 Am9',
'''-:1 E5:1 C5:2 | G4:1 A4:1 C5:2 | D5:1 A4:1 F4:2 | E4:2 B4:2
G4:2 E5:1 D5:1 | C5:2 B4:1 A4:1 | A4:1 E5:1 F5:2 | G5:2 E5:2
F5:1 E5:1 D5:2 | C5:1 F#4:1 A4:2 | B4:1 G4:1 E4:2 | A4:3 -:1
E5:1 A5:1 G5:2 | E5:2 D5:1 B4:1 | C5:1 A4:1 F4:2 | G4:2 B4:1 E5:1
A5:1 G5:1 F5:2 | D5:1 B4:1 G4:2 | E4:1 G4:1 C5:2 | A4:2 E4:1 -:1''',.38,1.95,5200),
]

class Score:
    def __init__(self,cue,bank):
        self.cue=cue
        self.bank=bank
        self.rng=np.random.default_rng(981+sum(ord(c) for c in cue.name))
        self.chords=[x for x in cue.chords.split() if x!='|']
        self.melody=[x.split() for x in cue.melody.replace('\n',' | ').split('|') if x.strip()]
        assert len(self.chords)==len(self.melody),(cue.name,len(self.chords),len(self.melody))
        self.beat=60/cue.bpm
        self.length=round(len(self.chords)*cue.beats*self.beat*RATE)
        self.dry=np.zeros((self.length,2),dtype=np.float32)
    def add(self,inst,when,note,duration,dynamic,octaves=0,colour=None,pan=None):
        note = midi(note)+12*octaves if note else None
        when=(when*self.beat)+self.rng.uniform(-.012,.012)
        y=self.bank.voice(inst,note,duration*self.beat,dynamic*self.rng.uniform(.92,1.08),self.rng,colour or self.cue.colour)
        pan=PAN[inst] if pan is None else pan
        pan=np.clip(pan + self.rng.uniform(-.07,.07),-.85,.85)
        stereo=y[:,None]*np.sqrt(np.array([(1-pan)/2,(1+pan)/2],dtype=np.float32))
        offset=int(when*RATE)%self.length
        first=min(self.length-offset,len(stereo))
        self.dry[offset:offset+first]+=stereo[:first]
        if first < len(stereo):
            self.dry[:len(stereo)-first]+=stereo[first:]
    def melody_line(self,i,inst,dynamic,octave=0,skip=0,counter=None):
        t=i*self.cue.beats
        tokens=self.melody[i]
        total=0
        for j, token in enumerate(tokens):
            pitch,length=token.split(':')
            length=float(length)
            if pitch!='-' and j>=skip:
                self.add(inst,t+total,pitch,length*.86,dynamic*(1.10 if j==0 else 1),octave)
                if counter and length>=1.5:
                    self.add(counter,t+total+.15,pitch,length*.75,dynamic*.33,octave-1)
            total+=length
        assert abs(total-self.cue.beats)<.001,(self.cue.name,i,total)
    def plucks(self,inst,t,notes,pattern,dynamic,octave=0):
        for beat,index,dur,accent in pattern:
            self.add(inst,t+beat,notes[index%len(notes)],dur,dynamic*accent,octave)
    def chord(self,inst,t,notes,duration,dynamic,octave=0):
        for j,note in enumerate(notes):
            self.add(inst,t+j*.065,note,duration-j*.065,dynamic/(len(notes)**.35),octave)
    def arrange(self):
        b=self.cue.beats
        name=self.cue.name
        for i,chord_name in enumerate(self.chords):
            root,*upper=VOICINGS[chord_name].split()
            t=i*b
            # Section dynamics follow a continuous musical contour with restrained
            # climaxes and lighter passages. The last section leads back home.
            arch=.68+.29*np.sin(np.pi*(i+.5)/len(self.chords))**1.3
            end=i>=len(self.chords)-4
            if name=='island':
                self.add('cello',t,root,3.25,.36*arch)
                self.plucks('harp',t,upper,[(.05,0,2.4,1),(.77,1,2,.75),(1.52,2,1.8,.88),(2.5,1,1.4,.64),(3.3,2,.9,.65)],.59*arch)
                if i<8 or i>=16:
                    self.melody_line(i,'flute',.72*arch)
                else:
                    self.melody_line(i,'clarinet',.70*arch,counter='violin')
                    self.chord('viola',t+.3,upper[1:],2.9,.24*arch)
                if i%4==2:
                    self.add('glock',t+2.05,upper[-1],1.5,.2,1)
                if i%4==0 and i>=8:
                    self.add('bass',t+.04,root,1.8,.22,-1)
            elif name=='island-night':
                self.plucks('harp',t,upper,[(.1,0,3.1,.80),(1.5,2,2.9,.62),(2.75,1,2.0,.58)],.53*arch)
                self.add('cello',t+.22,root,3.45,.30*arch)
                if i%2==0:
                    self.add('viola',t+.5,upper[1],3.05,.24*arch)
                self.melody_line(i,'clarinet' if i<8 or end else 'flute',.57*arch)
                if i%4 in (1,3):
                    self.add('glock',t+2,upper[-1],2.7,.22*arch,1)
                if 8<=i<16 and i%2==1:
                    self.add('violin',t+1,upper[-1],2.5,.21*arch)
            elif name=='ocean':
                self.add('cello',t-.32,root,4.45,.37*arch)
                self.chord('viola',t+.2,upper[:2],3.6,.25*arch)
                self.plucks('harp',t,upper,[(.4,1,2.6,.75),(1.8,3,2.7,.6),(3.05,2,2.8,.48)],.43*arch)
                self.melody_line(i,'flute',.63*arch,counter='clarinet' if 8<=i<16 else None)
                if i%3==1:
                    self.add('glock',t+2.45,upper[-1],3.5,.23*arch,1,3400)
                if 8<=i<16 and i%2==0:
                    self.add('violin',t+1.2,upper[-1],3.2,.22*arch)
            elif name=='sailing':
                self.add('bass',t,root,1.35,.51*arch,-1 if midi(root)>48 else 0)
                self.add('cello',t+1.5,root,1.25,.32*arch)
                self.plucks('harp',t,upper,[(.03,0,1.5,1),(.5,1,.9,.7),(1,2,.8,.85),(1.55,0,1.3,.95),(2,2,1,.74),(2.52,1,.8,.64)],.58*arch)
                self.melody_line(i,'flute' if (i<8 or 20<=i<28) else 'horn',.73*arch,0 if (i<8 or 20<=i<28) else -1)
                if 8<=i<25:
                    self.chord('viola',t+.12,upper[1:],2.6,.25*arch)
                if i%4 in (1,3):
                    self.add('marimba',t+1.52,upper[0],1.2,.25*arch)
                if i%4!=3:
                    self.add('drum',t+.04,None,.4,.22*arch)
                    self.add('shaker',t+1.52,None,.48,.20*arch)
            elif name=='cave':
                self.add('cello',t-.25,root,4.8,.31*arch)
                if i%2==0 or i>=8:
                    self.add('viola',t+1.1,upper[1],3.6,.20*arch)
                self.melody_line(i,'glock' if i<4 or end else 'clarinet',.51*arch,1 if i<4 or end else 0)
                self.plucks('harp',t,upper,[(.55,0,3.4,.9),(2.5,2,3.0,.63)],.37*arch)
                if 5<=i<11:
                    self.add('flute',t+1.3,upper[-1],2.6,.23*arch)
                if i in (3,7,11,15):
                    self.add('bells',t+3.1,None,2.8,.22*arch,colour=3600)
            elif name=='underground':
                self.add('cello',t-.15,root,3.65,.44*arch)
                self.add('bass',t+.05,root,1.35,.27*arch,-1 if midi(root)>43 else 0)
                self.plucks('marimba',t,upper,[(.03,0,1.2,.90),(1.58,1,1.1,.61),(2.7,2,1.7,.73)],.37*arch,-1)
                self.melody_line(i,'clarinet' if i<8 or end else 'cello',.64*arch,0 if i<8 or end else 0)
                if i%2:
                    self.add('harp',t+2.45,upper[-1],2.9,.31*arch,1)
                if 8<=i<20:
                    self.chord('viola',t+.4,upper[1:],3.1,.28*arch,-1)
                    if i%4==2:
                        self.add('horn',t+1,upper[0],2.7,.24*arch)
            elif name=='jungle':
                self.add('bass',t+.05,root,1.35,.42*arch,-1 if midi(root)>44 else 0)
                self.plucks('marimba',t,upper,[(.08,0,1.15,1),(.75,2,.72,.71),(1.53,1,1.0,.83),(2.1,2,1,.65),(3.25,0,.9,.81)],.64*arch)
                self.melody_line(i,'flute',.72*arch)
                if i%2==0:
                    self.add('harp',t+1.25,upper[1],2.5,.32*arch,1)
                if 8<=i<20:
                    self.add('clarinet',t+2.15,upper[-1],1.6,.29*arch)
                    self.add('viola',t+.3,upper[0],3.1,.18*arch)
                for off,weight in [(0,.80),(1.5,.51),(2.75,.65)]:
                    self.add('drum',t+off,None,.5,weight*.34*arch)
                for off,weight in [(0.5,.65),(1,.80),(2,.54),(3,.78),(3.5,.48)]:
                    self.add('shaker',t+off,None,.45,weight*.34*arch)
                if i%4!=3:
                    self.add('wood',t+2.5,None,.55,.25*arch)
            elif name=='jungle-night':
                self.add('cello',t,root,3.55,.29*arch)
                self.plucks('marimba',t,upper,[(.03,0,1.8,.83),(1.55,2,1.4,.54),(3.05,1,1.6,.65)],.51*arch)
                self.melody_line(i,'clarinet' if i<8 or end else 'flute',.54*arch)
                if i%2==0:
                    self.add('harp',t+2.1,upper[-1],2.7,.29*arch,1)
                if 6<=i<16:
                    self.add('viola',t+.5,upper[0],3.3,.24*arch)
                self.add('wood',t+1.03,None,.55,.21*arch)
                self.add('shaker',t+3.14,None,.5,.14*arch)
                if i%4==1:
                    self.add('bells',t+2.75,None,2.8,.17*arch,colour=4100)
    def master(self):
        # The loop is rendered on a circular timeline, including the entire
        # stereo reverb tail. Nothing fades out at the end of the exported cue.
        self.arrange()
        wet=np.zeros_like(self.dry)
        n=int(self.cue.space*RATE)
        times=np.arange(n,dtype=np.float32)/RATE
        decay=np.exp(-times*5.4/self.cue.space)
        for channel in range(2):
            impulse=self.rng.normal(0,1,n).astype(np.float32)*decay
            impulse[:int(.035*RATE)]*=fade(int(.035*RATE))
            impulse=signal.sosfilt(signal.butter(2,2800 if self.cue.space>2 else 4300,'lowpass',fs=RATE,output='sos'),impulse).astype(np.float32)
            impulse/=np.sqrt(np.sum(impulse**2))
            # Discrete early wall reflections, independent left and right.
            for delay,amp in [(0.043,.19),(0.071,.15),(0.109,.11),(0.163,.07)]:
                impulse[int((delay+channel*.008)*RATE)] += amp
            source=self.dry[:,channel]*.83 + self.dry[:,1-channel]*.31
            conv=signal.fftconvolve(source,impulse)
            wet[:,channel]=conv[:self.length]
            wet[:len(conv)-self.length,channel]+=conv[self.length:]
        mix=self.dry + wet*self.cue.wet
        # Periodic filtering: keep filter state continuous at the loop join.
        pad=RATE
        sos=signal.butter(2,[47,10500],'bandpass',fs=RATE,output='sos')
        padded=np.concatenate((mix[-pad:],mix,mix[:pad]),axis=0)
        mix=signal.sosfilt(sos,padded,axis=0)[pad:-pad].astype(np.float32)
        return mix

def encode(cue, mix):
    with tempfile.TemporaryDirectory() as tmp:
        pcm=Path(tmp)/'float.wav'
        wavfile.write(pcm,RATE,mix.astype(np.float32))
        measurement=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',str(pcm),'-af','loudnorm=I=-18:TP=-1.5:LRA=11:print_format=json','-f','null','-'],capture_output=True,text=True,check=True)
        meter,_=json.JSONDecoder().raw_decode(measurement.stderr[measurement.stderr.rfind('{'):])
        gain=min(-18-float(meter['input_i']), -1.7-float(meter['input_tp']))
        print(f'{cue.name}: {len(mix)/RATE:.3f}s, {meter["input_i"]} LUFS before mastering, gain {gain:.2f} dB',flush=True)
        mix*=np.float32(10**(gain/20))
        wavfile.write(pcm,RATE,mix)
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(pcm),'-c:a','libvorbis','-q:a','5','-metadata','TITLE='+cue.name,'-metadata','ARTIST=Aquaria original score',str(HERE/(cue.name+'.ogg'))],check=True)
if __name__=='__main__':
    bank=Bank(Path(sys.argv[1]))
    for cue in CUES:
        if len(sys.argv)>2 and cue.name not in sys.argv[2:]:
            continue
        print(f'Rendering {cue.name}',flush=True)
        encode(cue,Score(cue,bank).master())
