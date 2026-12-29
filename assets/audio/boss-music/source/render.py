"""Render all Aquaria boss tracks from recorded VSCO2 CE samples.
Run: python render.py <sample-cache-directory> [boss-id]
Cache contains sample-manifest.json, wind-manifest.json and vsco-samples/.
Requires Python 3, NumPy, SciPy and FFmpeg. No runtime game dependencies.
"""
from pathlib import Path
import json, math, re, subprocess, sys
from functools import lru_cache
import numpy as np
from scipy.io import wavfile
from scipy import signal
from scores import SCORES

SR = 44100
BASE = Path(sys.argv[1]).resolve()
OUTPUT = Path(__file__).resolve().parent.parent
manifest = json.loads((BASE/'sample-manifest.json').read_text())
instruments = {**manifest['instruments'], **json.loads((BASE/'wind-manifest.json').read_text())}
PITCHED = {'cello','celloShort','bass','violin','trem','spic','solo','horn','trombone','tuba','harp','marimba','bells','piano','bassoon','clarinet','flute','oboe'}
SHORT = {'celloShort','spic','harp','marimba','bells','piano'}
PANS = {'cello':.28,'celloShort':.28,'bass':.02,'violin':-.35,'trem':-.36,'spic':-.31,'solo':-.24,'horn':-.1,'trombone':.22,'tuba':.13,'harp':.43,'marimba':-.32,'bells':.38,'piano':-.12,'bassoon':.28,'clarinet':.18,'flute':-.18,'oboe':.08,'drum':0,'snare':-.12,'log':-.38,'conga':.36,'gong':.18,'cymbal':-.2,'bow':.45,'claves':.3}
# Dynamic rather than peak-normalized recordings; offsets are relative to the lead.
LEVELS = {'bass':.8,'cello':.72,'tuba':.65,'celloShort':.72,'spic':.68,'trem':.48,'bells':.53,'harp':.64,'marimba':.71,'piano':.61,'drum':.9,'snare':.58,'log':.64,'conga':.63,'gong':.55,'cymbal':.46,'bow':.43,'claves':.49}
NOTE_NAMES = {'C':0,'C#':1,'D':2,'D#':3,'E':4,'F':5,'F#':6,'G':7,'G#':8,'A':9,'A#':10,'B':11}

def sample_pitch(data, filename):
    named = re.search(r'[_-]([A-G]#?)(\d)(?:_|\.)',filename)
    expected = 12*(int(named[2])+1)+NOTE_NAMES[named[1]] if named else 60
    start = min(int(.11*SR),len(data)//5)
    a = data[start:start+int(.65*SR)]
    if len(a)<1000: a=data
    spectrum = np.abs(np.fft.rfft(a*np.hanning(len(a)),n=65536))
    # VSCO uses several octave numbering conventions. Compare candidates using
    # actual recorded spectral energy, including the fundamental and harmonics.
    def energy(midi):
        f=440*2**((midi-69)/12); bins=f*np.arange(1,8)*65536/SR
        return sum(max(spectrum[max(1,int(b)-2):int(b)+3],default=0)/math.sqrt(i+1) for i,b in enumerate(bins) if b+3<len(spectrum))
    midi=max([expected-12,expected,expected+12],key=energy)
    return midi

@lru_cache(None)
def load(path, pitched):
    sr, raw=wavfile.read(BASE/'vsco-samples'/path)
    if np.issubdtype(raw.dtype,np.integer): data=raw.astype(np.float32)/max(abs(np.iinfo(raw.dtype).min),np.iinfo(raw.dtype).max)
    else: data=raw.astype(np.float32)
    if data.ndim==2: data=data.mean(axis=1)
    if sr!=SR: data=signal.resample_poly(data,SR//math.gcd(sr,SR),sr//math.gcd(sr,SR)).astype(np.float32)
    data=signal.sosfilt(signal.butter(2,32,fs=SR,btype='highpass',output='sos'),data).astype(np.float32)
    peak=np.max(np.abs(data)); audible=np.flatnonzero(np.abs(data)>peak*.012)
    if not len(audible): raise ValueError(path)
    data=data[max(0,audible[0]-480):min(len(data),audible[-1]+2200)]
    rms=np.sqrt(np.mean(np.square(data[:min(len(data),SR)])))
    data/=max(rms,peak*.17,1e-6)
    return data, sample_pitch(data,Path(path).name) if pitched else None

@lru_cache(None)
def bank(instrument):
    return [load(path,instrument in PITCHED) for path in instruments[instrument]]

@lru_cache(maxsize=160)
def tuned(instrument, index, midi):
    data,root=bank(instrument)[index]
    ratio=2**((midi-root)/12) if root is not None else 1
    if root is None or abs(ratio-1)<.0001: return data
    tx=np.arange(0,len(data)-1,ratio,dtype=np.float32)
    return np.interp(tx,np.arange(len(data)),data).astype(np.float32)

class Mixer:
    def __init__(self, duration, seed):
        self.size=round(duration*SR); self.out=np.zeros((self.size,2),np.float32); self.rng=np.random.default_rng(seed)
    def note(self, instrument, start, duration, pitch, velocity, pan=None):
        if velocity<=0: return
        sources=bank(instrument)
        if instrument in PITCHED:
            nearest=min(abs(root-pitch) for _,root in sources)
            choices=[i for i,(_,root) in enumerate(sources) if abs(root-pitch)==nearest]
        else: choices=list(range(len(sources)))
        index=int(self.rng.choice(choices)); wave=tuned(instrument,index,pitch if instrument in PITCHED else 0)
        jitter=self.rng.uniform(-.010,.010); start=round((start+jitter)*SR)%self.size
        # Preserve recorded attack/tail for struck instruments; bow and wind
        # envelopes follow the phrase, with an overlap if the source is short.
        if instrument in PITCHED and instrument not in SHORT:
            release=int(SR*(.15 if duration<.5 else .26)); sustain=int(duration*SR); length=sustain+release
            if len(wave)<length:
                repeated=wave.copy()
                take=wave[int(len(wave)*.35):int(len(wave)*.75)]
                overlap=min(2200,len(take)//4)
                while len(repeated)<length:
                    cross=np.linspace(0,1,overlap,dtype=np.float32)
                    repeated=np.concatenate((repeated[:-overlap],repeated[-overlap:]*(1-cross)+take[:overlap]*cross,take[overlap:]))
                wave=repeated
            wave=wave[:length].copy()
            wave[sustain:]*=np.linspace(1,0,release,dtype=np.float32)**1.25
            # subtle natural phrasing: swell through the held tone
            wave*=np.linspace(.82,1.05,len(wave),dtype=np.float32)
        else:
            maxlen=round(SR*(max(.25,min(2.7,duration+.28)) if instrument in SHORT else 3.6))
            if instrument in {'bells','gong','bow','cymbal'}: maxlen=round(SR*min(4.8,max(duration+.55,2.1)))
            wave=wave[:maxlen].copy()
            release=min(len(wave)//3,round(SR*.11)); wave[-release:]*=np.linspace(1,0,release,dtype=np.float32)
        attack=min(128,len(wave)//4); wave[:attack]*=np.linspace(0,1,attack,dtype=np.float32)
        wave*=velocity*LEVELS.get(instrument,1)*self.rng.uniform(.9,1.08)
        placement=np.clip((PANS[instrument] if pan is None else pan)+self.rng.uniform(-.045,.045),-.85,.85)
        stereo=wave[:,None]*np.array([math.cos((placement+1)*math.pi/4),math.sin((placement+1)*math.pi/4)],dtype=np.float32)
        n=min(len(stereo),self.size-start); self.out[start:start+n]+=stereo[:n]
        if n<len(stereo): self.out[:len(stereo)-n]+=stereo[n:]
    def finish(self):
        # Diffuse early and late reflections are circular: reverberation from the
        # final bar is present at the beginning. There is no head/tail fade.
        dry=self.out.copy(); wet=np.zeros_like(dry)
        for i in range(31):
            delay=int((.025+i*.047+self.rng.uniform(0,.019))*SR)
            gain=.065*math.exp(-i/10)
            wet[:,0]+=np.roll(dry[:,i%2],delay)*gain
            wet[:,1]+=np.roll(dry[:,(i+1)%2],delay+int(.009*SR))*gain
        wet=signal.sosfilt(signal.butter(2,3800,fs=SR,output='sos'),wet,axis=0).astype(np.float32)
        self.out=dry+wet
        self.out-=self.out.mean(axis=0)
        # Slight mastering compression controls infrequent orchestral accents.
        rms=float(np.sqrt(np.mean(self.out**2))); self.out=np.tanh(self.out/(rms*6.5))*.88
        return self.out

# Distinct rhythm sections for each musical identity. Second phase adds subdivisions
# and accented answers rather than repeating a louder master.
GROOVES={
 'stone': [('drum',0,.82),('log',2,.47),('drum',3,.65),('gong',0,.25)],
 'march': [('drum',0,.73),('snare',1,.63),('drum',2,.48),('snare',3,.59),('snare',3.5,.28)],
 'chase': [('log',0,.63),('claves',.75,.46),('log',1.5,.53),('claves',2.25,.38)],
 'arcane': [('bells',0,.38),('claves',1.5,.3),('log',2.5,.42),('bow',3,.26)],
 'nautical': [('drum',0,.43),('log',1,.25),('snare',2,.36)],
 'horror': [('drum',0,.5),('log',1.25,.42),('bow',2,.42),('claves',3.5,.4)],
 'ritual': [('conga',0,.63),('log',1,.52),('conga',1.5,.41),('claves',2.5,.42),('conga',3,.65),('log',4,.5),('claves',4.5,.35)],
 'sentinel': [('drum',0,.7),('gong',0,.27),('log',1.5,.57),('drum',2,.6),('log',3.5,.49)],
 'serpent': [('conga',0,.57),('log',.75,.35),('claves',1.25,.36),('conga',2,.53),('log',2.5,.3)]
}
OSTINATO={
 'stone':[0,1.5,2,3.5,4], 'march':[0,.5,1.5,2,2.5,3.5],
 'chase':[0,.5,1,1.5,2.25,2.5], 'arcane':[0,.75,1.5,2.5,3.25,4.25], 'nautical':[0,1,2],
 'horror':[0,.75,1.75,2.5,3.75], 'ritual':[0,.75,1.5,2,3,3.75,4.5], 'sentinel':[0,1,1.5,2.5,3],
 'serpent':[0,.25,.75,1.5,1.75,2.5]
}
CHORDS={'m':(0,3,7),'M':(0,4,7),'d':(0,3,6)}
LOW={'bass','cello','tuba','bassoon','trombone'}

def lead_offset(instrument):
    return 12 if instrument in LOW or instrument=='horn' else 24

def kraken_bar(note, act, bar, phase, root, third, phrase, lead, alt, bass, rhythm, color):
    # Let the low orchestra carry the fight. The semitone in the opening
    # motif returns in every section, with the enrage adding a second voice.
    submerged = act == 2 and bar < 6
    climax = act == 3 or (phase and act == 4)
    voice = [lead, alt, 'cello', alt, lead][act]
    position = 0
    for token in phrase.split():
        pitch, beats = token.split(':')
        beats = float(beats)
        if pitch != 'r':
            melody = 50 + int(pitch)
            strength = .65 if beats >= 1 else .48
            note(voice, position, beats * .96, melody + (12 if voice == alt else 0), strength)
            if not submerged and (climax or (phase and beats >= .75)):
                secondary = lead if voice == alt else alt
                note(secondary, position + .025, beats * .88,
                     melody + (12 if secondary == alt else 0), .34 if climax else .28)
        position += beats

    # A deep pedal and widely spaced sustained chords create the scale of
    # the creature. Inner strings and the bass have separate registers.
    bottom = root - 12 if root >= 36 else root
    note(bass, 0, 3.88, bottom, .74 if not submerged else .48)
    note('cello', .04, 3.76, root + 7, .28)
    note(color, .07, 3.82, root + 24 + third, .30 if submerged else .21)
    note('violin', .16, 3.65, root + 24 + 7, .18 if not climax else .32)
    if bar in (0, 4) or climax:
        note('trombone', 0, 1.4, root + 12, .34 if not climax else .53)
        note('horn', 1.5, 2.2, root + 12 + third, .24 if not climax else .38)

    # Uneven strokes suggest rowing against a dragging current. The quieter
    # middle section keeps the pulse while the second phase fills its gaps.
    if submerged and not phase:
        strokes = [(0, 0, .56), (2, 0, .39)]
    elif phase:
        strokes = [(0, 0, .7), (.5, 0, .38), (1, 7, .44), (1.5, 0, .62),
                   (2, 12, .4), (2.5, 7, .43), (3, 0, .67), (3.5, third, .46)]
    else:
        strokes = [(0, 0, .64), (.75, 0, .36), (1.5, 7, .55),
                   (2.5, 0, .42), (3, 0, .58), (3.5, third, .34)]
    for offset, interval, strength in strokes:
        note(rhythm, offset, .37, root + interval, strength)
        if phase and not submerged:
            note('spic', offset, .27, root + 12 + interval, strength * .48)

    hits = [(0, .98), (2.5, .75)] if not phase else [(0, 1.05), (1.5, .80), (3, .90)]
    if submerged:
        hits = [(0, .63), (2.5, .48)]
    for offset, strength in hits:
        note('drum', offset, 1.2, 0, strength)
    if phase and not submerged:
        for offset, strength in [(1, .42), (2.25, .24), (3.5, .46)]:
            note('snare', offset, .4, 0, strength)
        if climax:
            note('tuba', 0, 1.35, bottom + 12, .47)

    # The ends of phrases turn into the next downbeat, including the loop.
    if bar in (0, 4) and not submerged:
        note('gong', 0, 3.2, 0, .42 if not phase else .56)
    if bar in (3, 7):
        for index in range(3 if phase else 2):
            note('log', 3.25 + index * .25, .5, 0, .31 + index * .09)
        if bar == 7:
            note('cymbal', 3.75, 1.8, 0, .32 if not phase else .46)
    if submerged or bar == 7:
        note('bow', 1.8, 2.5, 0, .22 if submerged else .31)

def render(score, phase, seed):
    id,title,key,meter,bpm1,bpm2,lead,alt,bass,rhythm,color,style,ha,hb,theme_a,theme_b=score
    bpm=bpm2 if phase else bpm1; beat=60/bpm
    # Five eight-bar acts in 3/4 and 4/4; four acts in 5/4.
    acts=4 if meter==5 else 5; bars=8*acts; length=bars*meter*beat
    mixer=Mixer(length,seed+phase*207); rng=np.random.default_rng(seed+9)
    for bar in range(bars):
        act,local=divmod(bar,8); is_b=act in (1,3) and not (acts==4 and act==3)
        harmonies=(hb if is_b else ha).split(); root=int(harmonies[local][:-1]); triad=CHORDS[harmonies[local][-1]]
        base=bar*meter*beat; pulse=1 if phase else 0
        # Statement / answer / reduced texture / climax / cyclic reprise.
        contour=([.79,1.01,.67,1.10,.86] if not phase else [.98,1.09,.85,1.16,1.02])[act]
        def note(inst,position,duration,pitch,velocity,pan=None):
            mixer.note(inst,base+position*beat,duration*beat,pitch,velocity*contour,pan)
        if style == 'abyss':
            kraken_bar(note, act, local, phase, key + root, triad[1],
                       (theme_b if is_b else theme_a)[local], lead, alt, bass, rhythm, color)
            continue
        # Sustaining pedal and changing bass roots. Harmonic voice leads into each bar.
        bass_note=key+root-12 if key+root>=40 else key+root
        if style in {'chase','serpent','march','ritual'}:
            note(bass,0,1.2,bass_note,.57); note(bass,meter-1.25,1.05,bass_note+7,.37)
        else:
            note(bass,0,meter-.16,bass_note,.52)
        if phase and local%2==1: note(bass,meter-.55,.42,bass_note+12,.24)
        # Chord voicing is separated in register, keeps the melody audible.
        pad='violin' if style in {'nautical','march','chase','sentinel'} else 'trem' if style == 'horror' else 'cello'
        if act!=2 or phase:
            note(pad,.08,meter-.24,key+root+12+triad[1],.28 if act!=3 else .35)
            note('cello' if pad!='cello' else 'violin',.28,meter-.46,key+root+12+triad[2],.21)
        else:
            note(pad,.55,meter-1.0,key+root+12+triad[2],.24)
        active_lead=alt if act==1 else lead
        if act==2: active_lead=alt if style in {'stone','horror','arcane','sentinel'} else lead
        phrase=(theme_b if is_b else theme_a)[local]
        position=0
        for ix,token in enumerate(phrase.split()):
            pitch_text,dur_text=token.split(':'); duration=min(float(dur_text),meter-position)
            if duration<=0: break
            if pitch_text!='r':
                pitch=int(pitch_text); alto=lead_offset(active_lead)
                amp=.59 if ix==0 or duration>=1.5 else .48
                if active_lead=='bells': amp*=.78
                if act==2 and local%2==0 and ix==0: amp*=.78
                note(active_lead,position,duration*.91,key+alto+pitch,amp)
                # Phase II doubles selected gestures in a different family, with
                # real articulations and breath between phrases.
                if (phase and (ix==0 or duration>=1)) or (act==3 and ix==0):
                    secondary='horn' if active_lead in {'flute','solo','oboe','clarinet','bells'} else 'violin'
                    note(secondary,position+.035,max(.16,duration*.80),key+lead_offset(secondary)+pitch,.26 if phase else .18)
            position+=duration
        # Ostinati use chord-tone contours with passing notes in the second half;
        # phase 2 introduces syncopated subdivisions and additional octaves.
        pattern=OSTINATO[style]; pitches=(0,7,triad[1],12,triad[2],triad[1],7)
        if act==2 and not phase: pattern=pattern[::2]
        for i,position in enumerate(pattern):
            step=pitches[(i+local//2)%len(pitches)]
            rkey=key+root+(12 if rhythm in {'celloShort','spic','trem'} else 24)+step
            amp=(.31 if i%3==0 else .21)*(1.14 if phase else 1)
            note(rhythm,position,.48 if style != 'horror' else .74,rkey,amp)
            if phase and i%2==0 and position+.25<meter:
                note('spic' if style not in {'ritual','serpent'} else 'marimba',position+.25,.19,rkey+12,.19)
        # Small counterline arpeggios and ghostly echoes in selected bars.
        if (local%2==1 or act==3) and color in PITCHED:
            for j,step in enumerate((triad[2],12,triad[1]+12)):
                pos=meter-1.12+j*.34
                note(color,pos,.72,key+root+24+step,.15+phase*.035)
        elif color not in PITCHED and local%4==0: note(color,.05,2.3,0,.34)
        # A response to the main melody after the midpoint, confined to the
        # answer and climax to create ensemble development over the entire cue.
        if act in (1,3) or phase and local%2:
            coun='solo' if active_lead in LOW or active_lead=='horn' else 'bassoon'
            note(coun,meter*.56,meter*.35,key+root+lead_offset(coun)+triad[2],.20+.06*phase)
        for inst,pos,amp in GROOVES[style]:
            # Stagger the big metal impacts across phrases instead of striking every bar.
            if inst in {'gong','bow'} and local%4: continue
            if act==2 and not phase and pos>0 and local%2==0: continue
            note(inst,pos,1.2,key+root+24,amp*.66*(1.14 if phase else 1))
        if phase:
            for pos in (.5,1.25,meter-1.0,meter-.5):
                inst='snare' if style in {'march','stone','sentinel','horror'} else 'conga' if style in {'ritual','serpent'} else 'claves'
                note(inst,pos,.3,0,.33 if pos==meter-.5 else .22)
            if local in (3,7): note('cymbal',meter-1.0,2,0,.33)
        elif local==7 and act!=2: note('cymbal',meter-.55,1.7,0,.25)
    audio=mixer.finish(); filename=id+('-phase2' if phase else '')+'.ogg'; target=OUTPUT/filename
    # Analyze loudness before encoding; apply a static gain so the loop join and
    # entire-window dynamics are preserved. Limit only very rare peak excursions.
    payload=audio.astype('<f4').tobytes()
    inp=['ffmpeg','-hide_banner','-loglevel','info','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0']
    analyze=subprocess.run(inp+['-af','ebur128=peak=true','-f','null','-'],input=payload,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,check=True)
    found=re.findall(r'I:\s*(-?\d+\.\d+) LUFS',analyze.stderr.decode(errors='ignore'))
    loud=float(found[-1]); gain_db=min(-18-loud,20*math.log10(.87/float(np.max(np.abs(audio)))))
    gain_db=max(-30,gain_db)
    subprocess.run(inp+['-loglevel','error','-af',f'volume={gain_db:.3f}dB','-c:a','libvorbis','-q:a','5','-metadata',f'title={title}'+(' II' if phase else ' I'),'-y',str(target)],input=payload,check=True)
    print(f'{filename}: {length:.2f}s, pre-master {loud:.1f} LUFS, gain {gain_db:.2f} dB',flush=True)

if __name__=='__main__':
    for i,score in enumerate(SCORES):
        # The current Kraken masters are separate recordings. Preserve them
        # during batch renders, keeping the earlier score available by ID.
        if score[0] == 'kraken' and len(sys.argv) <= 2: continue
        if len(sys.argv)>2 and sys.argv[2]!=score[0]: continue
        for phase in (0,1): render(score,phase,seed=1971+91*i)
