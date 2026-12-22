"""Render the combat one-shots from the licensed source recordings in CREDITS.md.
Usage: python render.py path/to/48k-mono-source-wavs
Requires numpy, scipy, and ffmpeg for offline authoring only.
"""
from pathlib import Path
import hashlib
import sys
import subprocess
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
OUT = Path(__file__).resolve().parent
SOURCE = Path(sys.argv[1])
CUES = [["melee.fist.swing",3],["melee.fist.hit",4],["melee.spear.swing",4],["melee.spear.hit",3],["melee.copper-spear.swing",4],["melee.copper-spear.hit",3],["melee.cobalt-spear.swing",4],["melee.cobalt-spear.hit",3],["melee.iron-sword.swing",4],["melee.iron-sword.hit",4],["melee.captains-cutlass.swing",4],["melee.captains-cutlass.hit",3],["melee.morningstar.windup",3],["melee.morningstar.swing",4],["melee.morningstar.hit",4],["bow.draw",4],["bow.release",4],["bow.overdraw",3],["arrow.hit",4],["impact.wood",4],["impact.stone",4],["impact.earth",3],["impact.metal",4],["impact.armor",4],["shield.block",4],["shield.brace",3],["shield.parry",3],["resist",3],["ward",3],["critical",3],["dodge",3],["poison.apply",4],["poison.tick",3],["snare",3],["spell.firebolt.cast",3],["spell.firebolt.impact",4],["spell.frost-lance.cast",3],["spell.frost-lance.impact",4],["spell.storm-arc.cast",3],["spell.storm-arc.impact",3],["spell.storm-arc.chain",3],["spell.tidal-pulse",3],["spell.mend.cast",3],["spell.mend.receive",3],["skill.shield-rush",3],["skill.shield-rush.hit",3],["skill.rage",3],["skill.aegis-aura",3],["skill.guardian-cry",3],["skill.horizon-shot",3],["skill.counter.ready",3],["skill.counter.hit",3],["skill.hunters-mark.ready",3],["skill.hunters-mark.hit",3],["skill.catch-ally",3],["skill.hyper-beam",3],["skill.beast-flask.drink",3],["skill.beast-flask.transform",3],["skill.feast.select",2],["skill.feast.spinach",3],["skill.feast.garlic",3],["skill.feast.carrot",3],["skill.confusing-touch",3],["skill.lifesteal",3],["relic.root-ring.cast",3],["relic.root-ring.bind",3],["relic.root-ring.squeeze",3],["relic.kraken-heart",3]]

SWISH = ('swing', 'whoosh', 'whoosh2', 'whoosh3')
BODY = ('body', 'body', 'body', 'wet')
WOOD = ('wood', 'wood2')
STONE = ('stone', 'stone2')
METAL = ('metal', 'metal2', 'bell')
ICE = ('ice', 'ice2')
WET = ('wet', 'wet2', 'water')
SPLASH = ('splash', 'splash2')
FIRE = ('fire', 'fire2')
STATIC = ('static', 'static2')

def n(seconds):
    return round(seconds * SR)

def peak(x):
    return max(float(np.max(np.abs(x))), 1e-8)

def norm(x):
    return x / peak(x)

def filter_audio(x, low, high):
    high = min(high, 21700)
    low = max(low, 30)
    sos = signal.butter(2, (low, high), 'bandpass', fs=SR, output='sos')
    return signal.sosfilt(sos, x)

def fade(x, up=.008, down=.025):
    x = x.copy()
    a, b = min(len(x)//2, n(up)), min(len(x)//2,n(down))
    if a: x[:a] *= np.sin(np.linspace(0,np.pi/2,a))**2
    if b: x[-b:] *= np.cos(np.linspace(0,np.pi/2,b))**2
    return x

@lru_cache
def recording(key):
    sample_rate, x = wavfile.read(SOURCE / (key + '.wav'))
    assert sample_rate == SR and x.ndim == 1
    return np.asarray(x, dtype=np.float64)

def fragment(keys, duration, rng, mode='hit'):
    key = str(rng.choice(keys if isinstance(keys,tuple) else (keys,)))
    x = recording(key)
    length = n(duration)
    energy = np.sqrt(np.mean(x[:len(x)//480*480].reshape(-1,480)**2,axis=1))
    limit = max(0,len(x)-length)
    if len(x) <= length*1.7:
        active = np.flatnonzero(energy > max(energy)*.065)
        start = max(0,min(limit, int(active[0]*480)-n(.02))) if len(active) else 0
    else:
        # Split long Foley takes by actual transients, or choose an active texture window.
        if mode == 'texture':
            candidates = np.flatnonzero(energy > max(energy)*.18)
        else:
            candidates = signal.find_peaks(energy, distance=max(8,round(duration*65)), prominence=max(energy)*.055)[0]
            if len(candidates):
                candidates = candidates[energy[candidates] > max(energy)*.16]
        index = int(rng.choice(candidates)) if len(candidates) else int(np.argmax(energy))
        start = max(0,min(limit,index*480-n(.055 if mode=='hit' else duration*.15)))
    return x[start:start+length].copy()

class Mix:
    def __init__(self, seed, duration):
        self.rng = np.random.default_rng(seed)
        self.x = np.zeros(n(duration),dtype=np.float64)

    def add(self, x, at, gain):
        i = max(0,n(at))
        k = min(len(x),len(self.x)-i)
        if k > 0:
            self.x[i:i+k] += norm(x[:k])*gain

    def foley(self, keys, gain, rate=1, at=.022, span=.35, low=90, high=10500, mode='hit', reverse=False):
        rate *= self.rng.uniform(.94,1.06)
        x = fragment(keys, span*rate, self.rng, mode)
        x = signal.resample(x,max(2,round(len(x)/rate)))
        x = filter_audio(x,low,high)
        if reverse: x = x[::-1]
        x = fade(x,.055 if reverse else .007,min(.09,span*.34))
        self.add(x,at,gain*self.rng.uniform(.92,1.08))

    def air(self, gain, at, length, pitch=1, low=170, high=6500):
        # Recorded air movement with a Doppler contour and a cottony tail.
        x = norm(fragment(SWISH,max(.12,length*pitch),self.rng,'texture'))
        t = np.linspace(0,1,n(length),endpoint=False)
        speed = pitch*(1.18-.4*t)
        positions = np.cumsum(speed)
        positions *= (len(x)-1)/positions[-1]
        x = np.interp(positions,np.arange(len(x)),x)
        x = filter_audio(x,low,high)*np.sin(np.pi*t)**1.15
        self.add(fade(x,.016,.035),at,gain)

    def ring(self, keys, notes, gain, at, decay=.4):
        # Excite tuned resonances with a real recorded strike. Each voice has
        # its own irregular overtones and decay; no bare oscillator tones.
        exc = norm(fragment(keys,.11,self.rng))[:n(.08)]
        for i, note in enumerate(notes):
            frequency = 440*2**((note-69)/12)
            t = np.arange(n(decay*3))/SR
            wave = np.zeros_like(t)
            impulse = np.pad(exc,(0,max(0,len(t)-len(exc))))[:len(t)]
            for ratio, level, damp in [(1,1,1),(2.01,.3,.74),(2.76,.16,.48),(4.12,.09,.29)]:
                f = frequency*ratio*self.rng.uniform(.997,1.003)
                r = np.exp(-1/(SR*max(.03,decay*damp)))
                denominator = [1,-2*r*np.cos(2*np.pi*f/SR),r*r]
                resonant = signal.lfilter([1-r],denominator,impulse)
                wave += norm(resonant)*level
            wave = fade(wave,.019,min(.13,decay*.35))
            self.add(wave,at+.047*i,gain/(1+.38*i))

    def finish(self, magic, target):
        x = signal.sosfilt(signal.butter(2,38,'highpass',fs=SR,output='sos'),self.x)
        dry = x.copy()
        for delay, gain in ([(.036,.12),(.071,.095),(.117,.075),(.181,.05),(.267,.028)] if magic else [(.023,.065),(.047,.037),(.089,.024)]):
            i=n(delay*self.rng.uniform(.95,1.05))
            x[i:] += filter_audio(dry[:-i],130,5200 if magic else 3500)*gain
        # Soft-knee transient shaping, followed by peak headroom.
        x = np.tanh(norm(x)*1.2)
        x = norm(fade(x,.006,.065))*10**(target/20)
        return x.astype('<f4')

def render(cue, variant):
    seed = int.from_bytes(hashlib.sha256(f'{cue}:{variant}'.encode()).digest()[:8],'little')
    magic = cue.startswith(('spell.','skill.','relic.','ward','snare','poison'))
    long = magic or cue in ('bow.draw','melee.morningstar.windup','shield.parry','critical')
    m = Mix(seed, 1.55 if magic else .88 if long else .59)
    f, a, r = m.foley, m.air, m.ring
    if cue.startswith('melee.'):
        _,weapon,action = cue.split('.')
        if action == 'windup':
            f('chain',.85,.86,.018,.58,180,8500,'texture')
            a(.44,.065,.37,.75,150,3500)
            f('leather',.28,1,.02,.29,150,4000,'texture')
        elif action == 'swing':
            spec = {
                'fist':(.25,1.15,190,3500,.18),
                'spear':(.21,1.36,380,5200,.18),
                'copper-spear':(.23,1.17,300,6300,.20),
                'cobalt-spear':(.26,.88,230,6900,.25),
                'iron-sword':(.30,.93,150,7200,.27),
                'captains-cutlass':(.22,1.25,220,9500,.23),
                'morningstar':(.37,.70,115,4500,.34),
            }
            _,rate,low,high,length=spec[weapon]
            f('leather',.22,1.15,.012,.10,180,4500,'texture')
            a(.86,.04,length,rate,low,high)
            if weapon=='morningstar':
                f('chain',.79,.9,.03,.45,180,8500,'texture')
                f(METAL,.22,.58,.16,.24,150,2200)
            elif weapon=='spear':
                f(WOOD,.18,1.5,.04,.095,400,3200)
            elif weapon=='cobalt-spear':
                f(METAL,.16,1.34,.13,.21,950,7000)
            elif weapon in ('iron-sword','captains-cutlass','copper-spear'):
                f(METAL,.19,1.46 if weapon=='captains-cutlass' else 1.12,.12,.16,1100,8500)
        else:
            data = {'fist':(.88,1.13,WET,.12,1.3),'spear':(.7,1.3,STONE,.43,1.4),'copper-spear':(.77,1.13,METAL,.43,1.5),'cobalt-spear':(.82,.97,METAL,.44,1.19),'iron-sword':(.85,.9,WET,.39,1.35),'captains-cutlass':(.75,1.13,WET,.44,1.4),'morningstar':(.93,.67,METAL,.57,.68)}
            body_gain,rate,accent,accent_gain,accent_rate=data[weapon]
            f(BODY,body_gain,rate,.018,.27,65,4700)
            f(accent,accent_gain,accent_rate,.032,.28,260,9800)
            if weapon in ('iron-sword','captains-cutlass'):
                a(.31,.009,.15,1.35,350,7600)
            if weapon=='morningstar':
                f('chain',.54,.81,.04,.31,180,8200,'texture')
                f(STONE,.28,.82,.043,.15,170,4100)
            if weapon=='cobalt-spear':
                r(METAL,[50,57],.13,.043,.13)
    elif cue=='bow.draw':
        f('leather',.78,.82,.024,.53,100,5800,'texture')
        f('creak',.37,.8,.22,.32,220,4800)
        f('bow',.12,.57,.41,.26,120,1300,reverse=True)
    elif cue=='bow.release':
        f('bow',.91,1,.016,.38,110,8300)
        a(.27,.025,.19,1.5,350,8000)
    elif cue=='bow.overdraw':
        f('creak',.53,.85,.015,.30,200,5400)
        f('bow',.58,1.22,.08,.35,150,7500)
        r(METAL,[69,76],.12,.15,.125)
    elif cue=='arrow.hit':
        f('arrow',.65,1.2,.02,.24,130,6400)
        f(BODY,.62,1.35,.025,.19,100,4200)
        f(WOOD,.16,1.4,.034,.12,350,6500)
    elif cue.startswith('impact.'):
        surface=cue.split('.')[1]
        table={'wood':(WOOD,1.13,120,4200),'stone':(STONE,1.13,190,8000),'earth':(STONE,1.3,130,2450),'metal':(METAL,1.05,250,9700),'armor':(METAL,.72,190,7200)}
        keys,rate,lo,hi=table[surface]
        f(keys,.85,rate,.016,.31,lo,hi)
        f('arrow',.22,1.18,.025,.15,380,7100)
        if surface=='earth': f(BODY,.37,1.38,.024,.17,90,1550)
        if surface=='armor': f('chain',.27,1.05,.06,.26,300,6700,'texture')
    elif cue=='shield.block':
        f(WOOD,.84,.73,.018,.27,100,4700)
        f(METAL,.42,.77,.026,.31,220,7300)
        f('leather',.23,1,.02,.19,100,3900,'texture')
    elif cue=='shield.brace':
        f('leather',.64,.86,.018,.32,110,4800,'texture')
        f(WOOD,.44,.71,.09,.18,110,4200)
        f('chain',.23,1.0,.07,.23,300,6400,'texture')
    elif cue in ('shield.parry','critical'):
        f(METAL,.78,1.2 if cue=='shield.parry' else .87,.019,.35,170,9600)
        f(STONE,.32,1.28,.02,.14,500,8500)
        r(METAL,[72,79] if cue=='shield.parry' else [55,62,67],.25,.034,.22)
        a(.21,.024,.34,1.1,180,6400)
    elif cue=='dodge':
        f('leather',.43,1.2,.017,.15,140,5200,'texture')
        a(.86,.015,.24,1.25,240,6500)
    elif cue in ('resist','ward'):
        f(METAL,.51,.67,.018,.30,200,3900)
        r(METAL,[48,55,60] if cue=='ward' else [45,52],.37,.027,.26)
        a(.32,.025,.27,.68,170,3300)
    elif cue.startswith('poison.') or cue=='snare':
        f(WET,.75,1.1 if cue=='poison.apply' else .77,.018,.34,150,4700)
        if cue=='poison.apply':
            r(METAL,[53,54],.14,.055,.17)
            f('static',.26,.89,.032,.24,900,6500,'texture')
        elif cue=='snare':
            f('creak',.51,.69,.035,.28,160,4000)
            f(ICE,.21,.73,.04,.18,900,7000)
    elif cue=='spell.firebolt.cast':
        f(FIRE,.79,1.05,.018,.65,190,7000)
        a(.54,.015,.40,.82,150,4800)
        f('static',.25,1.6,.07,.28,1400,9200,'texture')
        r(METAL,[48,55],.18,.045,.23)
    elif cue=='spell.firebolt.impact':
        f(FIRE,.86,.78,.02,.82,70,9300)
        f(BODY,.68,.60,.026,.31,65,2700)
        f(STONE,.35,.81,.035,.25,250,8400)
        f('static',.26,1.1,.08,.49,750,7600,'texture')
    elif cue=='spell.frost-lance.cast':
        f(ICE,.68,1.18,.025,.32,350,11200)
        a(.57,.035,.43,1.2,250,7900)
        r(ICE,[67,74,81],.37,.04,.28)
    elif cue=='spell.frost-lance.impact':
        f(ICE,.83,1.12,.022,.49,220,10600)
        f(STONE,.29,1.22,.024,.19,250,6200)
        f('creak',.32,1.38,.055,.25,640,7200)
        r(ICE,[69,74],.19,.06,.26)
    elif cue.startswith('spell.storm-arc'):
        is_chain=cue.endswith('chain')
        f(STATIC,.85,1.3 if is_chain else 1.02,.015,.18 if is_chain else .4,350,11000,'texture')
        f(ICE,.47,1.37,.018,.17,900,10500)
        a(.23,.045,.21 if is_chain else .4,.88,175,6200)
        if not is_chain:
            f(BODY,.4,.56,.022,.3,60,2400)
            r(METAL,[45,57,70] if cue.endswith('cast') else [50,61],.26,.035,.22)
    elif cue=='spell.tidal-pulse':
        f(SPLASH,.87,.67,.025,.85,90,7000)
        f(WET,.43,.72,.11,.43,130,4200)
        a(.6,.035,.55,.62,80,3600)
        r(METAL,[43,50,55],.26,.05,.32)
    elif cue.startswith('spell.mend'):
        f('water',.38,1.03,.045,.41,150,5300)
        f(SPLASH,.23,1.27,.12,.38,250,5200)
        r(METAL,[62,69,74,78] if cue.endswith('cast') else [69,74,81],.5,.04,.42)
        a(.21,.02,.38,.85,200,3600)
    elif cue=='skill.shield-rush':
        f('chain',.51,.9,.015,.46,200,7000,'texture')
        a(.91,.04,.49,.68,100,4800)
        f(WOOD,.39,.72,.04,.27,110,4000)
    elif cue=='skill.shield-rush.hit':
        f(WOOD,.87,.72,.02,.43,80,4900)
        f(BODY,.7,.62,.028,.28,60,3300)
        f('chain',.39,1.1,.04,.29,190,6900,'texture')
    elif cue=='skill.rage':
        f(BODY,.67,.49,.02,.28,50,2600)
        f(BODY,.38,.68,.20,.26,55,2700)
        f('leather',.38,.64,.027,.47,130,3500,'texture')
        r(METAL,[38,45,50],.51,.04,.36)
        a(.42,.065,.64,.70,100,4700)
    elif cue=='skill.aegis-aura':
        f(METAL,.46,.62,.02,.4,130,4500)
        a(.47,.04,.55,.65,130,5200)
        r(METAL,[48,55,60,64],.54,.04,.5)
    elif cue=='skill.guardian-cry':
        f('chain',.32,.71,.02,.5,140,5700,'texture')
        a(.46,.035,.74,.58,120,4900)
        r(METAL,[36,43,48],.66,.03,.48)
        f(BODY,.35,.45,.03,.36,60,1500)
    elif cue=='skill.horizon-shot':
        f('bow',.93,.9,.023,.47,130,8300)
        a(.72,.043,.55,1.22,180,10500)
        r(METAL,[57,69,76],.31,.04,.30)
        f('static',.22,1.4,.06,.4,1100,8900,'texture')
    elif cue=='skill.counter.ready':
        f('leather',.53,.85,.015,.26,150,5700,'texture')
        f(METAL,.51,.79,.05,.30,400,6900)
        r(METAL,[50,57],.35,.04,.27)
    elif cue=='skill.counter.hit':
        f(METAL,.74,.96,.018,.39,170,9600)
        f(BODY,.84,.66,.034,.31,75,4300)
        a(.57,.015,.38,.82,140,8000)
        r(METAL,[45,52,57],.31,.055,.33)
    elif cue.startswith('skill.hunters-mark'):
        f('bow',.31,1.38,.025,.30,450,7600)
        r(METAL,[76,81] if cue.endswith('ready') else [57,69,74],.49,.045,.39)
        f('static',.22,.78,.04,.23,700,5800,'texture')
    elif cue=='skill.catch-ally':
        f('leather',.62,.77,.02,.37,120,4500,'texture')
        f(BODY,.38,.85,.055,.22,90,2500)
        r(METAL,[60,67],.25,.08,.26)
    elif cue=='skill.hyper-beam':
        f(STATIC,.75,.82,.025,.77,300,9000,'texture')
        f(FIRE,.47,.52,.065,.72,120,5800)
        f(BODY,.65,.53,.045,.30,60,2200)
        a(.74,.015,.73,.77,130,9000)
        r(METAL,[40,52,64,71],.47,.025,.41)
    elif cue=='skill.beast-flask.drink':
        f(WET,.77,.72,.02,.58,95,4500)
        f('water',.45,1.2,.3,.33,180,6500)
        f(ICE,.19,1.53,.025,.18,1200,9500)
    elif cue=='skill.beast-flask.transform':
        f('creak',.64,.58,.03,.40,130,4200)
        f(BODY,.78,.49,.065,.35,65,2700)
        f(WET,.32,.7,.13,.42,170,6200)
        r(METAL,[38,45,53],.5,.07,.46)
        a(.48,.03,.62,.58,100,3600)
    elif cue.startswith('skill.feast.'):
        choice=cue.split('.')[-1]
        if choice=='select':
            f('leather',.39,1.3,.02,.15,300,6000,'texture')
            r(METAL,[67,74],.36,.02,.19)
        else:
            chords={'spinach':[55,62,67,71], 'garlic':[60,64,67,72], 'carrot':[62,69,74,78]}
            f('water' if choice=='garlic' else WET,.37,1.1,.025,.35,170,5400)
            r(METAL,chords[choice],.47,.042,.37)
            a(.26,.02,.35,.96,210,4400)
    elif cue=='skill.confusing-touch':
        f(WET,.67,.88,.02,.38,130,5200)
        f(STATIC,.42,.78,.05,.38,800,6800,'texture')
        r(METAL,[59,60,66],.33,.045,.3)
    elif cue=='skill.lifesteal':
        f('water',.48,.84,.022,.3,140,4300)
        r(METAL,[53,60],.36,.036,.25)
    elif cue.startswith('relic.root-ring.'):
        action=cue.split('.')[-1]
        f('creak',.67,.66 if action=='squeeze' else .87,.02,.37,120,5500)
        f(WOOD,.54,.69,.04,.28,110,4200)
        if action=='cast':
            a(.61,.03,.55,.63,130,5400)
            r(METAL,[48,55,58],.30,.04,.39)
        elif action=='bind':
            f('leather',.48,.71,.027,.42,130,3900,'texture')
            f(STONE,.32,.81,.065,.2,180,3900)
            r(METAL,[45,52],.24,.045,.28)
        else:
            f(BODY,.73,.62,.04,.34,70,4500)
            f('creak',.42,1.1,.12,.24,150,5500)
    elif cue=='relic.kraken-heart':
        f(SPLASH,.84,.56,.025,.8,70,5400)
        f(WET,.62,.64,.07,.48,90,4100)
        f(BODY,.50,.55,.025,.31,55,2000)
        r(METAL,[36,43,50],.4,.05,.43)
        a(.46,.035,.6,.56,80,3300)
    else:
        raise ValueError(cue)
    target=-4.8 if magic or cue in ('critical','shield.parry','melee.morningstar.hit') else -7.0 if cue.endswith('swing') or cue=='bow.draw' else -6
    return m.finish(magic,target)

def write_one(job):
    cue, i = job
    x=render(cue,i)
    filename=OUT/(cue.replace('.','-')+f'-{i}.ogg')
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','5',str(filename)],input=x.tobytes(),check=True)
    return filename

if __name__ == '__main__':
    jobs=[(cue,i) for cue,count in CUES for i in range(1,count+1)]
    with ThreadPoolExecutor(max_workers=4) as pool:
        for i,path in enumerate(pool.map(write_one,jobs),1):
            if i%20==0 or i==len(jobs): print(f'{i}/{len(jobs)}: {path.name}',flush=True)
