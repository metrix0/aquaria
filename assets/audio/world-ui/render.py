"""Offline sound design session. Run with the CC0 source directory from CREDITS.md.
Requires numpy/scipy and ffmpeg locally; the game uses only the resulting Ogg files.
"""
from pathlib import Path
import sys, subprocess
from functools import lru_cache
import numpy as np
from scipy import signal

SR = 48000
OUT = Path(__file__).parent
SOURCE = Path(sys.argv[1])
rng = np.random.default_rng(48110)
def time(seconds):
    return np.arange(round(seconds * SR)) / SR

@lru_cache(None)
def decode(name):
    file = next(SOURCE.glob(name + '.*'))
    raw = subprocess.check_output(['ffmpeg','-v','error','-i',str(file),'-ac','1','-ar',str(SR),'-f','f32le','-'])
    return np.frombuffer(raw, np.float32).astype(float)

def foley(name, rate=1, cutoff=12000, duration=None):
    x = decode(name)
    if rate != 1:
        from fractions import Fraction
        r = Fraction(1/rate).limit_denominator(100)
        x = signal.resample_poly(x,r.numerator,r.denominator)
    x = signal.sosfilt(signal.butter(2, [50,cutoff],btype='bandpass',fs=SR,output='sos'),x)
    if duration:
        x = x[:int(duration*SR)]
    x /= max(1e-8,np.max(np.abs(x)))
    n = min(len(x)//3,round(.012*SR))
    x[:n] *= np.linspace(0,1,n)
    x[-n:] *= np.linspace(1,0,n)
    return x

def layer(dest, sound, at, gain, pan=0, wrap=False):
    start = int(at*SR)
    if dest.ndim == 2:
        sound = sound[:,None]*np.sqrt([(1-pan)/2,(1+pan)/2])
    n = min(len(sound),len(dest)-start)
    if n>0:
        dest[start:start+n] += gain*sound[:n]
    if wrap and n<len(sound):
        dest[:len(sound)-n] += gain*sound[n:]

def shell(freq,duration,brightness=1):
    t=time(duration)
    # Inharmonic glass and wooden mallet modes excited by a soft impulse.
    x=np.zeros_like(t)
    for ratio, amplitude, decay in [(1,1,.32),(2.01,.28,.16),(2.77,.16,.095),(4.19,.10,.055),(5.42,.06,.04)]:
        x += amplitude*brightness**(ratio/3)*np.sin(2*np.pi*freq*ratio*t+rng.uniform(0,.4))*np.exp(-t/(decay*duration*2))
    return x*np.minimum(1,t/.004)

def chord(notes,duration,spacing=.09):
    x=np.zeros(len(time(duration)))
    for i,n in enumerate(notes):
        layer(x,shell(440*2**((n-69)/12),duration-i*spacing),i*spacing,.34)
    return x

def wash(duration, lo, hi, shape='rise'):
    t=time(duration)
    x=signal.sosfilt(signal.butter(2,[lo,hi],fs=SR,btype='bandpass',output='sos'),rng.normal(size=len(t)))
    x/=max(np.abs(x))
    env=np.sin(np.pi*t/duration)**(1.7 if shape=='rise' else .6)
    return x*env

def room(x, decay=.3, wet=.12):
    out=x.copy()
    for delay,weight in [(0.031,.55),(.053,.35),(.091,.25),(.143,.18),(.227,.13),(.311,.09),(.473,.05)]:
        p=int(delay*SR)
        if p<len(x): out[p:]+=wet*weight*np.exp(-delay/decay)*x[:-p]
    return out

def save(name, x, peak=-5,loop=False):
    if not loop:
        n=min(len(x)//4,round(.035*SR))
        x[:n] *= np.linspace(0,1,n)**.6 if x.ndim==1 else np.linspace(0,1,n)[:,None]**.6
        x[-n:] *= np.linspace(1,0,n) if x.ndim==1 else np.linspace(1,0,n)[:,None]
    x *= 10**(peak/20)/max(np.max(np.abs(x)),1e-7)
    cmd=['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac',str(1 if x.ndim==1 else 2),'-i','-','-c:a','libvorbis','-q:a','6',str(OUT/(name+'.ogg'))]
    subprocess.run(cmd,input=x.astype('<f4').tobytes(),check=True)

def effect(name,duration,variants,design,peak=-5,wet=.13):
    for i in range(variants):
        x=np.zeros(len(time(duration)))
        def f(src,at=0,gain=1,rate=1,cutoff=12000,limit=None):
            if isinstance(src,list): src=src[i%len(src)]
            layer(x,foley(src,rate*(1+rng.uniform(-.027,.027)),cutoff,limit),at,gain)
        def m(notes,at=0,gain=1,length=None,spacing=.09):
            layer(x,chord(notes,length or duration-at,spacing),at,gain)
        def w(at=0,gain=1,length=.5,lo=120,hi=1800):
            layer(x,wash(length,lo,hi),at,gain)
        design(i,f,m,w)
        save(name+('-'+str(i+1) if variants>1 else ''),room(x,wet=wet),peak)

wood=['wood_hit_01','wood_hit_02','wood_hit_03']
slams=['wood_slam_01','wood_slam_02','wood_slam_03']
creaks=['creak1','creak2','door-creak']
cracks=['wood_cracking_01','wood_cracking_02','wood_cracking_03']
metal=['metal_hit_01','metal_hit_02','metal_hit_03']
chains=['chain_01','chain_02','chain_03']
cloth=['cloth1','cloth2','cloth3','cloth4']
stones=['sfx100v2_stones_01','sfx100v2_stones_02','sfx100v2_stones_03']
water=['splash_01','splash_06','splash_12']
cannon=['cannon_01','cannon_02','cannon_03']
effect('chest-open',1.5,4,lambda i,f,m,w:(f('lock_open_01',0,.48,1.05),f(creaks,.09,.47,.83),f(wood,.48,.56,.83),f('keys_01',.53,.12,1.25)),wet=.18)
effect('chest-close',.7,3,lambda i,f,m,w:(f(slams,.035,.7,1.02),f('lock_open_01',.18,.17,1.25)),peak=-8)
effect('rare-reveal',2.8,3,lambda i,f,m,w:(f('coin-drop',.03,.22,1.2,4500,.75),f(['BellTree_Stroke1_v1_Sum','BellTree_Stroke2_v1_Sum'],.2,.29,1.1,9000,2.4),m([57,64,69,76],.08,.75,2.55,.14)),peak=-5,wet=.34)
effect('mimic-open',1.2,3,lambda i,f,m,w:(f('lock_open_01',0,.44),f(creaks,.09,.53,.63),f(['wood_breaking_01','wood_breaking_02'],.3,.8,.88)),peak=-4)
effect('dial-turn',.85,4,lambda i,f,m,w:(f(stones,.03,.63,.86),f(metal,.31,.2,1.6,5900),m([52+i],.28,.23,.52)),peak=-8)
effect('puzzle-solved',3.0,1,lambda i,f,m,w:(f('gongHit_f',.09,.3,1.08,3500,2.8),f(stones,.21,.36,.56),m([50,57,62,65,69],.05,.8,2.9,.16),w(.3,.18,2.4)),wet=.34)
effect('stone-door',2.8,3,lambda i,f,m,w:(f(stones,.02,.62,.57),f(stones,.45,.4,.72),f('metal_slam_01',1.13,.37,.63),w(.08,.42,1.7,65,480)),wet=.3)
effect('pedestal',2.4,1,lambda i,f,m,w:(f('metal-clang',0,.34,.72),f('gongHit_f',.16,.28,.85,4600,2.2),m([48,55,60,63],.11,.7,2.2,.17)),wet=.3)
effect('piston',2.4,3,lambda i,f,m,w:(f(chains,0,.5,.8),f(stones,.22,.42,.58),f(metal,.79,.34,.78),w(.09,.3,2.05,80,750)),wet=.21)
effect('sign',1.8,1,lambda i,f,m,w:(f('BellTree_Stroke2_v1_Sum',.02,.45,1.06,7800,1.7),m([53,60,67],.1,.6,1.6,.2)),wet=.27)
effect('class-awaken',4.5,1,lambda i,f,m,w:(f('gongHit_f',0,.36,.77,4000,4.4),w(.05,.27,3.6,180,3200),m([45,52,57,60,64,69],.25,.9,4.1,.27),f('BellTree_Stroke1_v1_Sum',1.1,.27,.95,7900,2.9)),wet=.35)
effect('teleport',1.75,3,lambda i,f,m,w:(w(0,.43,.7,170,3800),f('glass-clink',.52,.32,.72,8500),m([64,71,76],.34,.7,1.35,.10)),wet=.27)
effect('telescope',.82,3,lambda i,f,m,w:(f(metal,.02,.3,1.3,7000),f(chains,.07,.32,1.35,5000),f('lock_open_01',.38,.43,1.23)),peak=-9)
effect('tent',.92,3,lambda i,f,m,w:(f(cloth,0,.64,.78),f(wood,.33,.32,.83),f('cloth-2',.46,.24,1.0)),peak=-8)
effect('workbench',.65,3,lambda i,f,m,w:(f(wood,.025,.59,.95),f(metal,.17,.23,1.24,5000)),peak=-9)
effect('fireplace',.85,3,lambda i,f,m,w:(f(cracks,.02,.53,.95),f(wood,.18,.24,.81),w(.04,.18,.65,650,4900)),peak=-9)
effect('cauldron',.92,3,lambda i,f,m,w:(f(metal,0,.42,.72),f(['bubble_01','bubble_02','bubble_03'],.23,.39,.91)),peak=-8)
effect('bell',5.2,1,lambda i,f,m,w:(f('gongHit_f',.015,.73,.74,6400,5.16),f('metal-clang',0,.27,.65),m([33,45,52],0,.18,5.1,.025)),peak=-2,wet=.34)
effect('answering-howl',4.65,1,lambda i,f,m,w:(f('howl',.05,.58,.38,2600),f('howl',.39,.38,.29,1300),w(.2,.25,4.2,65,620),f('gongHit_f',.24,.22,.62,620,4.3)),peak=-3,wet=.43)
effect('sail-up',1.4,3,lambda i,f,m,w:(f(chains,0,.36,1.26),f(cloth,.18,.78,.64),f(creaks,.31,.31,.9),w(.35,.18,.75,400,3500)),peak=-6)
effect('sail-down',1.12,3,lambda i,f,m,w:(f(cloth,0,.75,.82),f(chains,.25,.32,1.3),f(wood,.52,.45,.79)),peak=-6)
effect('anchor-down',1.9,3,lambda i,f,m,w:(f(chains,.01,.68,.85),f(chains,.33,.48,.77),f(water,.83,.59,.69),f(metal,.89,.23,.64)),peak=-5)
effect('anchor-up',1.58,3,lambda i,f,m,w:(f(water,.03,.35,1.12),f(chains,.11,.62,.86),f(chains,.43,.44,1.17),f(metal,.91,.28,.9)),peak=-6)
effect('reclaim',1.8,1,lambda i,f,m,w:(f(cracks,0,.64,.72),f(chains,.14,.4,1.3),w(.2,.4,1.13,150,2800),m([67,62,55],.43,.55,1.25,.11)),wet=.24)
effect('launch',1.7,3,lambda i,f,m,w:(f(slams,0,.51,.65),f(water,.15,.82,.7),f(creaks,.54,.34,.8)),peak=-5)
effect('wheel-grab',.65,3,lambda i,f,m,w:(f(wood,0,.45,.85),f(creaks,.1,.53,1.08)),peak=-9)
effect('wheel-release',.59,3,lambda i,f,m,w:(f(creaks,.01,.44,1.17),f(wood,.22,.37,1.1)),peak=-10)
effect('wind-head',1.2,3,lambda i,f,m,w:(f(cloth,.03,.52,.85),f(creaks,.24,.36,.88),w(.05,.25,.91,300,2900)),peak=-9)
effect('wind-tail',1.35,3,lambda i,f,m,w:(f(cloth,.14,.63,.7),w(0,.28,1.2,250,3200),m([57,64],.26,.12,.9,.07)),peak=-10)
effect('wind-calm',1.0,1,lambda i,f,m,w:(f('cloth-2',.05,.4,.86),f('creak3',.23,.23,.77)),peak=-12)
effect('leak',1.25,3,lambda i,f,m,w:(f(cracks,0,.63,.77),f(water,.14,.55,.97),f(['bubble_01','bubble_02','bubble_03'],.39,.37,.8)),peak=-6)
effect('repair',.95,3,lambda i,f,m,w:(f(['wood_hammer_01','wood_hammer_02'],0,.69,.94),f(wood,.30,.42,.83),f(cloth,.47,.22,1.15)),peak=-7)
effect('pirate-approach',2.6,1,lambda i,f,m,w:(f('gongHit_f',0,.28,.67,2600,2.5),f(chains,.31,.4,.72),f(creaks,.7,.35,.65),m([40,43,46],.15,.42,2.4,.28)),peak=-6,wet=.33)
effect('pirate-fuse',.98,3,lambda i,f,m,w:(f(cracks,.03,.25,1.4,9000),w(.01,.55,.94,1700,7900),f(metal,.02,.1,1.2)),peak=-9)
effect('pirate-cannon',2.4,3,lambda i,f,m,w:(f(cannon,0,.82,.9),f(cracks,.015,.25,.75),w(.1,.25,2.1,70,490)),peak=-2,wet=.32)
effect('pirate-impact',1.8,3,lambda i,f,m,w:(f(cannon,0,.54,1.08),f(['wood_breaking_01','wood_breaking_02'],.06,.64,.7),f(stones,.2,.29,.74),w(.02,.23,1.6,70,750)),peak=-3)
effect('pirate-splash',1.9,3,lambda i,f,m,w:(f(water,0,.84,.64),f(['bubble_01','bubble_02','bubble_03'],.3,.32,.7),w(.02,.23,1.5,100,2400)),peak=-4)
effect('pirate-board',1.1,3,lambda i,f,m,w:(f(slams,0,.56,.71),f(chains,.14,.39,1.0),f(creaks,.23,.37,.84)),peak=-7)
effect('pirate-sink',4.6,1,lambda i,f,m,w:(f('wood_breaking_01',.08,.55,.58),f('wood_breaking_02',.8,.62,.72),f('splash_12',1.02,.65,.61),f('gongHit_f',.4,.18,.67,1700,4),w(.15,.37,4.1,65,580),f('splash_06',2.17,.33,.7)),peak=-3,wet=.3)
effect('ui-navigate',.19,4,lambda i,f,m,w:(f(wood,0,.21,1.8,3600,.12),m([72+i%2],.015,.32,.17)),peak=-14,wet=.04)
effect('ui-confirm',.43,3,lambda i,f,m,w:(f('glass-clink',.02,.18,1.23,6000,.22),m([67,74],0,.55,.42,.085)),peak=-11,wet=.09)
effect('ui-cancel',.31,3,lambda i,f,m,w:(f('cloth-2',0,.17,1.6,3600,.18),m([69,62],0,.48,.30,.058)),peak=-13,wet=.05)
effect('ui-invalid',.31,3,lambda i,f,m,w:(f(wood,0,.30,.85,2700,.15),m([49,46],.035,.36,.26,.056)),peak=-11,wet=.05)
effect('ui-hotbar',.22,4,lambda i,f,m,w:(f(wood,0,.26,1.5,3600,.17),m([65+(i%3)*2],.005,.4,.21)),peak=-13,wet=.05)
effect('ui-inventory-open',.48,3,lambda i,f,m,w:(f(cloth,.015,.47,1.23,5900,.4),m([60,67],.045,.33,.40,.07)),peak=-12,wet=.07)
effect('ui-inventory-close',.43,3,lambda i,f,m,w:(f(cloth,0,.44,1.45,4800,.32),f(wood,.16,.22,1.22,3500,.19)),peak=-12,wet=.06)

# Independent seeds keep the two late additions reproducible on their own.
rng = np.random.default_rng(48111)
effect('wood-door',.8,3,lambda i,f,m,w:(f(['door-close-1','door-close-2','door-creak'],.02,.69,.85),f(wood,.26,.28,.87)),peak=-8)
rng = np.random.default_rng(48112)

# A long, non-repeating onboard texture with independent creaks placed around a
# circular timeline. Stereo ambience is local to the rider, independently of weather.
for name,bank,duration,n,peak in [('raft-creaks',creaks,18,21,-6),('raft-leak-loop',['water-drop','bubble_01','bubble_02','bubble_03'],12,22,-4)]:
    x=np.zeros((len(time(duration)),2))
    for j in range(n):
        at=(j*duration/n+rng.uniform(-.24,.24))%duration
        fx=foley(bank[j%len(bank)],rng.uniform(.69,1.18),6000)
        layer(x,fx,at,rng.uniform(.26,.75),rng.uniform(-.65,.65),wrap=True)
    save(name,x,peak,loop=True)
