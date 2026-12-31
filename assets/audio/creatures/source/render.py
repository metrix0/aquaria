"""Offline creature sound design, 48 kHz mono Vorbis. Python + numpy/scipy + FFmpeg.
Run from repository root. Sources alongside this script are credited in ../CREDITS.md.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import hashlib
import io
import json
import subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
ROOT = Path(__file__).resolve().parent.parent
# Species: vocal/texture sources, register, weight, resonance, scale.
# Values are deliberately varied for species-specific timbres and articulation.
PROFILES = {
    'ambient-ant': ('clasp','stone',2.6,.23,2300,.35),
    'ambient-spider': ('clasp','bat',1.7,.30,1850,.42),
    'ambient-bat': ('bat','breath',1.55,.22,2600,.55),
    'crab': ('clasp','stone',1.35,.55,1350,.60),
    'fish': ('breath','whale',1.6,.22,720,.48),
    'reef-snapper': ('breath','clasp',1.15,.50,640,.70),
    'lanternfish': ('whale','bat',1.8,.44,930,.75),
    'mermaid': ('whale','breath',1.55,.40,1200,1.25),
    'jellyfish': ('whale','clasp',1.4,.45,1680,.80),
    'squid': ('breath','whale',.78,.60,520,.90),
    'shark': ('breath','clasp',.58,.92,310,1.06),
    'pink-dolphin': ('bat','whale',2.15,.54,2200,.90),
    'lionfish': ('clasp','breath',1.18,.63,1450,.78),
    'pufferfish': ('breath','frog',1.25,.62,880,.80),
    'bone-parasite': ('clasp','bat',.62,.92,460,1.15),
    'spider': ('bat','clasp',.90,.55,1600,.80),
    'archer': ('clasp','stone',1.10,.58,920,.75),
    'miner': ('stone','clasp',.83,.85,430,.88),
    'scorpion': ('clasp','bat',.79,.72,1050,.88),
    'hammer': ('stone','clasp',.48,1.0,260,1.16),
    'greatsword': ('clasp','stone',.59,.95,570,1.05),
    'armored-skeleton': ('clasp','stone',.71,.90,770,1.08),
    'mimic': ('clasp','frog',.63,.81,380,1.02),
    'blood-bat': ('bat','breath',.84,.62,1900,.76),
    'cannibal-spear': ('breath','stone',.97,.65,780,.86),
    'cannibal-bow': ('breath','clasp',1.17,.55,1350,.78),
    'shaman': ('frog','breath',.53,.79,620,1.15),
    'cave-frog': ('frog','breath',.85,.70,725,.90),
    'frog': ('frog','clasp',.57,.83,430,1.03),
    'worm': ('stone','frog',.44,.94,230,1.20),
    'giant-spider': ('bat','clasp',.44,.87,650,1.15),
    'tribal-brute': ('breath','stone',.47,.95,250,1.16),
    'jade-serpent': ('whale','breath',.88,.88,730,1.35),
    'temple-guardian': ('stone','clasp',.42,1.0,310,1.26),
    'temple-priest': ('frog','whale',.58,.80,470,1.35),
    'ghost': ('breath','whale',.90,.58,930,1.10),
    'captain-ghost': ('whale','breath',.62,.85,440,1.40),
    'pirate-skeleton': ('clasp','stone',.96,.66,1140,.85),
    'pirate-captain': ('clasp','breath',.66,.85,535,1.11),
    'false-warden': ('stone','breath',.50,.96,330,1.32),
    'false-wayfarer': ('clasp','breath',1.26,.74,1370,1.21),
    'false-scholar': ('whale','clasp',.93,.79,850,1.34),
    'gatekeeper': ('stone','clasp',.34,1.0,190,1.55),
    'kraken': ('whale','frog',.45,1.0,160,1.68),
}
BOSSES = ['bone-parasite','jade-serpent','temple-guardian','temple-priest','captain-ghost',
          'false-warden','false-wayfarer','false-scholar','gatekeeper','kraken','giant-spider','pirate-captain']
# Keep quieter windups clear over the score. Kraken's warning is already loud.
WARNING_GAIN = {
    'gatekeeper': .88, 'temple-guardian': .88, 'false-warden': .88, 'false-wayfarer': .88,
    'temple-priest': .76, 'jade-serpent': .76, 'captain-ghost': .76, 'bone-parasite': .76,
    'false-scholar': .76, 'kraken': .64,
}
SPECIAL = {
    'kraken': 'tackle grab ink-burst summon devour-lash devour-pull devour-bite enrage breach dive implosion territory release',
    'gatekeeper': 'slam fist eruption grab enrage',
    'false-warden': 'bash cleave slam rage enrage',
    'false-wayfarer': 'slash arrow overdraw horizon counter mark',
    'false-scholar': 'strike bolt orb hyper-beam beast feast',
    'captain-ghost': 'hand summon',
    'bone-parasite': 'bite slash',
    'temple-guardian': 'cleave burst',
    'temple-priest': 'orb wave blink enrage',
    'jade-serpent': 'bite',
    'giant-spider': 'web burrow',
    'pirate-captain': 'cannon fuse sink cannon-impact cannon-splash',
}
EXTRA = {'pufferfish':'inflate deflate bounce','pink-dolphin':'leap breach','mimic':'wake',
         'jellyfish':'shock','scorpion':'venom','worm':'burrow','frog':'transform','mermaid':'flee'}
PEACEFUL = {'ambient-ant','ambient-spider','ambient-bat','crab','fish','mermaid'}
SOURCES = {}
def normalize(x):
    return x / max(1e-8, np.max(np.abs(x)))
def track(name):
    p = next(Path(__file__).parent.glob(name+'.*'))
    pcm = subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-f','f32le','-ac','1','-ar',str(SR),'-'])
    x = np.frombuffer(pcm,dtype='<f4').astype(np.float64)
    x = signal.sosfilt(signal.butter(2,65,fs=SR,btype='highpass',output='sos'),x)
    return normalize(x)
def load():
    for name in {n for values in PROFILES.values() for n in values[:2]}:
        SOURCES[name] = track(name)
def filt(x,lo,hi):
    return signal.sosfilt(signal.butter(2,[max(30,lo),min(SR*.46,hi)],fs=SR,btype='bandpass',output='sos'),x)
def envelope(t,attack,decay):
    return np.minimum(1,t/max(attack,.001)) * np.exp(-t/max(decay,.015))
def clip(name,rng,t,rate,shape, reverse=False):
    x=SOURCES[name]
    # Choose one of several high-energy nonoverlapping windows. Each variation draws different original material.
    length=int(t[-1]*SR*rate)+3
    if length >= len(x): x=np.tile(x,1+length//len(x))
    starts=rng.integers(0,max(1,len(x)-length),size=12)
    ranked=sorted(starts,key=lambda i: np.mean(x[i:i+length]**2),reverse=True)
    start=ranked[rng.integers(0,min(4,len(ranked)))]
    speed=rate*(1+.04*np.sin(t*2*np.pi*2.1)+shape*t/max(.05,t[-1]))
    index=np.minimum(length-1,np.cumsum(speed))
    part=x[start:start+length]
    if reverse: part=part[::-1]
    return normalize(np.interp(index,np.arange(len(part)),part))
def impact(rng,t,f,weight,metal=False):
    # A bank of damped inharmonic resonances, excited by a short grain burst.
    result=np.zeros(len(t))
    for k,m in enumerate([1,1.47,2.03,2.79,4.62,6.13]):
        hz=f*m*rng.uniform(.94,1.06)
        result += np.sin(2*np.pi*hz*t+rng.uniform(-.5,.5))*envelope(t,.003,(.16 if metal else .055)/(1+k*.48)) / (1+k*.62)
    grain=normalize(filt(rng.normal(size=len(t)),f*.5,f*9))*envelope(t,.0015,.016+weight*.023)
    return normalize(result*.65+grain*.35)
def water(rng,t,f,swallow=False):
    # Bubble resonances have curved frequency and exponentially damped oscillation.
    out=np.zeros(len(t))
    for _ in range(14 if swallow else 8):
        start=rng.uniform(0,max(.03,t[-1]*.64))
        z=np.maximum(t-start,0)
        hz=f*rng.uniform(.6,4.2)
        phase=2*np.pi*hz*(z+.06*(1-np.exp(-z*22)))
        out+=np.sin(phase)*envelope(z,.007,rng.uniform(.025,.095))*(t>=start)*rng.uniform(.3,1)
    return normalize(out)
def layer(rng,t,f,weight):
    # Breath noise through broad resonances tracks the mouth opening and closing;
    # modulation adds turbulence and flutter instead of a periodic oscillator.
    dry=rng.normal(size=len(t))
    a=normalize(filt(dry,max(75,f*.32),f*1.22))
    b=normalize(filt(dry,f*1.08,min(15000,f*5.8)))
    throat=.64+.29*np.sin(2*np.pi*(rng.uniform(13,27)*t+7*t*t))*np.sin(2*np.pi*3.1*t)
    return (a*.61+b*.39)*throat*weight

# Close, wet impacts for the arms. Reserve the sustained two-register call for
# the entrance and major phase changes so the warning is easy to hear.
KRAKEN_CUES = {
    'intro':2.55, 'enrage':1.95, 'death':2.1, 'implosion':1.8,
    'telegraph':.52, 'hit':.39, 'release':.57, 'attack':.55,
    'grab':.66, 'tackle':.86, 'breach':1.38, 'dive':1.22,
}

def kraken_sound(action, index, rng):
    duration = KRAKEN_CUES[action]
    t = np.arange(round(SR*duration))/SR
    x = np.zeros_like(t)

    def foley(name, start, rate, level, reverse=False):
        path = ROOT.parent/'movement'/f'{name}-{index:02d}.ogg'
        raw = subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-f','f32le','-ac','1','-ar',str(SR),'-'])
        data = normalize(np.frombuffer(raw,dtype='<f4'))
        if reverse:
            data = data[::-1]
        at = (t-start)*SR*rate
        x[:] += np.interp(at,np.arange(len(data)),data,left=0,right=0)*level

    def thump(delay, pitch, decay, amp):
        z = np.maximum(0, t-delay)
        x[:] += amp*envelope(z,.006,decay)*np.sin(2*np.pi*(pitch*z+2.1*(1-np.exp(-z*39))))

    spray = normalize(filt(rng.normal(size=len(t)),740,7100))
    swell = normalize(filt(rng.normal(size=len(t)),90,780))
    pitch = rng.uniform(.91,1.08)
    if action in ('intro','enrage','death','implosion'):
        rage = action == 'enrage'
        fall = action in ('death','implosion')
        thump(.045, 51 if fall else 73, .32, .58)
        thump(.39, 54, .48, .32)
        foley('water-enter',0,.68 if rage else .49,.29 if rage else .48)
        foley('swim-surface',.26,.44,.21)
        # Keep the pitched whale call above the wash. Use the rising cry
        # at half health and a longer, dropping answer on the way down.
        for rate, weight in [(.19,.78),(.37,.45)]:
            start = 1.26 if rage else 2.8 if fall else 2.16
            position = start + rate * (t + (.24 if rage else -.10) * t*t)
            call = np.interp(position * SR,np.arange(len(SOURCES['whale'])),SOURCES['whale'])
            call = normalize(filt(call,62,1150))
            x += call * weight * envelope(t,.24,1.44) * (.8 + .2*np.sin(92*t))
        throat = .7+.19*np.sin(2*np.pi*(19*t-2*t*t))+.11*np.sin(89*t)
        x += (swell*.68+spray*.13)*throat*envelope(t,.19,.68)
        if rage or fall:
            foley('land-heavy',.28,.56,.52)
            x += impact(rng,t,104,1)*.33
    elif action == 'telegraph':
        # Short intake of water, rising into a stop just before the lash.
        foley('swim-stroke',0,1.1,.45,True)
        foley('climb-rope',.04,.68,.36)
        x += (swell*.51+spray*.22)*np.sin(np.pi*t/duration)**1.7
        x += clip('whale',rng,t,.52,.05,True)*envelope(t,.23,.46)*.19
    elif action in ('attack','tackle'):
        slam = action == 'tackle'
        foley('water-exit',0,1.12,.66)
        x += (swell*.63+spray*.28)*envelope(t,.075,.13)
        if slam:
            foley('water-enter',.17,.79,.82)
            foley('land-heavy',.19,.72,.61)
            thump(.18,68,.14,.52)
    elif action in ('breach','dive'):
        foley('water-exit' if action == 'breach' else 'water-enter',0,.53,.9)
        foley('swim-surface',.18,.7,.48)
        thump(.08,69,.23,.46)
        x += (spray*.3+swell*.48)*envelope(t,.12,.42)
    else:
        # A small suction pop, whip back, or short fleshy strike.
        if action == 'grab':
            foley('swim-stroke',0,.68,.81)
            foley('climb-rope',.06,.6,.42)
            thump(.01,104,.086,.48)
            thump(.12,80,.056,.23)
        elif action == 'release':
            foley('water-exit',0,1.3,.66)
            foley('swim-stroke',.05,1.38,.37)
            thump(.014,145,.053,.32)
        else:
            foley('land-heavy',0,1.26,.66)
            foley('swim-surface',0,1.3,.36)
            thump(.01,99*pitch,.072,.6)
            x += impact(rng,t,246*pitch,.9)*.32
        x += spray*envelope(t,.009,.06)*.23
    dry = x.copy()
    for lag, level in [(.038,.12),(.091,.082),(.184,.05)]:
        delay = int(lag*SR)
        x[delay:] += dry[:-delay]*level
    return t, x

def render(kind,action,index,folder,is_boss):
    seed=int.from_bytes(hashlib.sha256(f'{kind}/{action}/{index}'.encode()).digest()[:8],'little')
    rng=np.random.default_rng(seed)
    if kind == 'kraken' and action in KRAKEN_CUES:
        return write_cue(action,index,folder,*kraken_sound(action,index,rng))
    a,b,rate,w,f,scale=PROFILES[kind]
    aquatic=kind in {'fish','reef-snapper','lanternfish','mermaid','jellyfish','squid','shark','pink-dolphin','lionfish','pufferfish','kraken','bone-parasite'}
    hard=a in {'clasp','stone'}
    # Action contour, timbre and physical timing. Boss moments carry longer tails.
    style = {'idle':(.77,.12,.48,.62), 'alert':(.69,.055,.24,-.14), 'telegraph':(.60,.13,.42,.32),
             'attack':(.53,.011,.12,-.24),'hit':(.37,.003,.085,-.35),'death':(.95,.022,.40,-.51),
             'intro':(2.25,.14,.86,-.31),'flee':(.54,.025,.20,.22)}.get(action)
    if style is None:
        if action in {'enrage','rage','summon','feast','beast','territory'}: style=(1.44,.095,.65,-.34)
        elif action in {'fuse','devour-pull','hyper-beam','horizon','ink-burst','wave','burrow','implosion','sink'}: style=(1.28,.035,.42,-.34)
        elif action in {'breach','dive','inflate','deflate','blink','release','transform'}: style=(.85,.045,.36,.26)
        elif action in {'web','dart','arrow','bolt','orb','venom','shock'}: style=(.54,.007,.19,.13)
        else: style=(.72,.008,.20,-.20)
    length,attack,decay,contour=style
    signature = {
        ('kraken','ink-burst'): ('breath','frog',.68,620,1.02,.004,.35,-.10),
        ('kraken','summon'): ('whale','whale',.86,220,1.48,.09,.63,-.12),
        ('kraken','devour-lash'): ('breath','clasp',.71,440,.75,.006,.18,.22),
        ('kraken','devour-pull'): ('whale','breath',.36,150,1.48,.07,.73,-.33),
        ('kraken','devour-bite'): ('stone','frog',.32,190,.95,.002,.28,-.46),
        ('kraken','territory'): ('whale','whale',.78,265,1.48,.12,.64,-.08),
        ('gatekeeper','slam'): ('stone','stone',.31,160,.90,.001,.27,-.30),
        ('gatekeeper','fist'): ('clasp','stone',.48,280,.60,.002,.16,-.21),
        ('gatekeeper','eruption'): ('stone','clasp',.73,360,1.04,.002,.42,.12),
        ('gatekeeper','grab'): ('stone','clasp',.28,210,.99,.07,.30,-.40),
        ('gatekeeper','enrage'): ('stone','clasp',.51,420,1.50,.02,.65,.14),
        ('false-warden','bash'): ('clasp','stone',.55,460,.70,.003,.21,-.17),
        ('false-warden','cleave'): ('breath','clasp',.81,700,.59,.007,.17,.23),
        ('false-warden','slam'): ('stone','breath',.34,215,.94,.001,.32,-.23),
        ('false-wayfarer','overdraw'): ('clasp','breath',1.45,1320,.63,.002,.24,.23),
        ('false-wayfarer','horizon'): ('whale','breath',1.60,1050,1.10,.008,.42,.27),
        ('false-scholar','hyper-beam'): ('whale','clasp',1.35,1270,1.31,.012,.44,.06),
        ('false-scholar','beast'): ('frog','breath',.48,340,1.24,.06,.49,-.35),
        ('false-scholar','feast'): ('frog','clasp',1.1,940,.91,.02,.29,.17),
        ('pirate-captain','cannon'): ('stone','clasp',.45,195,1.28,.001,.42,-.42),
        ('pirate-captain','cannon-impact'): ('stone','stone',.66,325,.82,.001,.27,-.22),
        ('pirate-captain','cannon-splash'): ('breath','frog',1.2,570,1.03,.004,.38,-.29),
        ('pirate-captain','fuse'): ('clasp','breath',1.23,1750,.82,.11,.4,.15),
        ('pirate-captain','sink'): ('clasp','stone',.35,225,1.64,.04,.55,-.25),
        ('pink-dolphin','breach'): ('bat','breath',2.3,2000,.76,.01,.23,-.15),
        ('pink-dolphin','leap'): ('bat','whale',1.7,1750,.65,.014,.27,.17),
        ('pufferfish','inflate'): ('breath','frog',1.0,540,.87,.09,.26,.33),
        ('pufferfish','deflate'): ('breath','frog',1.52,1260,.68,.002,.31,-.42),
        ('giant-spider','web'): ('clasp','bat',1.32,1350,.48,.004,.18,.30),
        ('giant-spider','burrow'): ('stone','clasp',.55,510,.85,.04,.30,-.15),
    }.get((kind,action))
    if signature:
        a,b,rate,f,length,attack,decay,contour=signature
    length*=scale*rng.uniform(.91,1.1)
    t=np.arange(max(480,int(SR*length)))/SR
    # Each action begins with a distinctive recorded gesture, followed by the body texture.
    speed=rate*rng.uniform(.92,1.08)*(1.13 if action in {'alert','hit','telegraph'} else .86 if action in {'intro','death','enrage'} else 1)
    voice=clip(a,rng,t,speed,contour,reverse=action in {'telegraph','fuse'})
    texture=clip(b,rng,t,speed*rng.uniform(.55,1.35),contour*.5)
    voice=normalize(filt(voice,max(60,f*.13),min(13000,f*5.5)))
    texture=normalize(filt(texture,max(60,f*.18),min(14500,f*8.0)))
    grit=layer(rng,t,f,w)
    env=envelope(t,attack,decay*scale)
    # Telegraphed strikes rise, actual attacks are sharply articulated.
    if action in {'telegraph','fuse'}:
        env=(np.sin(np.pi*np.minimum(1,t/t[-1]))**.72)*(.22+.78*t/t[-1])
    elif action in {'intro','enrage','rage','territory','death'}:
        env*=.68+.32*np.sin(2*np.pi*(2.1*t+.26*t*t))**2
    x=(voice*.66+texture*.23+grit*.21)*env
    if action in {'hit','attack','death','bite','slash','strike','slam','fist','eruption','bash','cleave','grab','hand','devour-bite','cannon','implosion','sink','bounce'}:
        x+=impact(rng,t,f*.68,w,hard)*(.54 if hard or action in {'slam','cannon','implosion'} else .36)
        if action in {'death','slam','implosion','sink','eruption','cannon'}:
            delayed=int(SR*length*.20)
            x[delayed:]+=impact(rng,t[:len(t)-delayed],f*.47,w,hard)*.20
    if aquatic or action in {'ink-burst','devour-pull','inflate','deflate','breach','dive','sink'}:
        x += water(rng,t,f*.67,action in {'ink-burst','devour-pull','implosion','inflate','sink'}) * env * (.33 if kind not in {'mermaid','pink-dolphin'} else .14)
    if action in {'web','venom','dart','arrow','bolt','shock','hyper-beam','horizon','blink','orb','mark'}:
        # Fast filtered noise traverses the resonant source to give the projectile its own attack signature.
        sweep=np.sin(np.pi*np.minimum(1,t/(.23*scale)))**2
        x+=layer(rng,t,f*2.2,w)*sweep*.34
    # Multi-stage physical gestures: stones break in sequence, tentacles suck
    # and let go, and the powder blast has an expanding low-pressure tail.
    if action in {'slam','eruption','cannon','cannon-impact','devour-bite','implosion','enrage'}:
        count=5 if action in {'eruption','implosion','enrage'} else 3
        for n in range(count):
            offset=int(SR*(length*.11+n*length*.095)*rng.uniform(.91,1.09))
            if offset>=len(x):continue
            chunk=t[:len(t)-offset]
            x[offset:]+=impact(rng,chunk,f*rng.uniform(.42,1.1),w,hard)*(.26/(1+n*.38))
    if action in {'grab','devour-pull','ink-burst','cannon-splash','inflate','deflate','breach','dive'}:
        x += water(rng,t,f*.53,True)*env*.36
        if action in {'grab','devour-pull','inflate'}:
            swell=np.sin(np.pi*np.minimum(1,t/t[-1]))**2
            x+=clip('breath',rng,t,.55,contour,True)*swell*.22
    if action in {'cannon','cannon-impact','implosion'}:
        boom=normalize(filt(rng.normal(size=len(t)),45,260))*envelope(t,.002,.22*scale)
        x+=boom*.55
    if is_boss and action not in {'idle','hit','telegraph'}:
        # Short early reflections, with a longer dark tail matching the caves/ocean.
        dry=x.copy()
        for seconds,g in [(0.041,.11),(.093,.075),(.177,.052)]:
            delay=int(seconds*SR)
            if delay<len(x): x[delay:]+=dry[:-delay]*g
    write_cue(action,index,folder,t,x)

def write_cue(action,index,folder,t,x):
    x=signal.sosfilt(signal.butter(2,48,fs=SR,btype='highpass',output='sos'),x)
    x=np.tanh(x*1.5)
    x*=np.minimum(1,t/.004)*np.minimum(1,(t[-1]-t)/.036)
    peak=.76 if action in {'intro','enrage','death','slam','cannon','implosion'} else .63 if action not in {'idle','flee'} else .45
    x=normalize(x)*peak
    wav=io.BytesIO()
    wavfile.write(wav,SR,(x*32767).astype(np.int16))
    file=folder/f'{action}-{index}.ogg'
    subprocess.run(['ffmpeg','-v','error','-y','-f','wav','-i','pipe:0','-map_metadata','-1','-c:a','libvorbis','-q:a','5',str(file)],input=wav.getvalue(),check=True)
def main():
    load()
    registry={}
    tasks=[]
    def add(kind,action,boss=False):
        namespace='boss' if boss else 'creature'
        folder=ROOT/kind
        folder.mkdir(exist_ok=True)
        count=1 if action in {'intro','enrage','rage','territory','implosion','sink','transform'} else 3
        files=[f'creatures/{kind}/{action}-{i}.ogg' for i in range(1,count+1)]
        radius=680 if boss else 175 if kind.startswith('ambient-') else 300 if kind in PEACEFUL else 440
        if kind == 'kraken' and action in {'telegraph','attack','hit','death'}:
            radius=760
        gain=.82 if boss and action not in {'hit','idle'} else .55 if action in {'idle','flee'} else .72 if action in {'attack','death'} else .64
        cooldown=4.5 if action=='idle' else .75 if action=='alert' else .12 if action=='hit' else .28
        priority=3 if boss else 1 if action in {'idle','flee'} else 2
        if action == 'telegraph' and kind in WARNING_GAIN:
            gain, radius, priority = WARNING_GAIN[kind], max(radius, 680), 3
        registry[f'sfx.{namespace}.{kind}.{action}']={'bus':'sfx','files':files,'gain':gain,'pitchVariance':.025 if boss else .045,'cooldown':cooldown,'radius':radius,'priority':priority}
        # Director intros are intentionally non-positional.
        for i in range(1,count+1):tasks.append((kind,action,i,folder,boss))
    for kind in PROFILES:
        for action in (['idle','alert','hit','death'] if kind in PEACEFUL else ['idle','alert','telegraph','attack','hit','death']):
            add(kind, action)
        for action in EXTRA.get(kind,'').split():add(kind,action)
    for kind in BOSSES:
        add(kind,'intro',True)
        for action in SPECIAL[kind].split():add(kind,action,True)
    path=ROOT.parents[2]/'src'/'audio'/'packs'/'creatures.js'
    lines=[f'  {json.dumps(key)}: {json.dumps(value,separators=(", ",": "))},' for key,value in registry.items()]
    path.write_text('// Creature and boss recordings, baked and mastered offline.\nexport default {\n'+'\n'.join(lines)+'\n};\n',encoding='utf-8')
    with ThreadPoolExecutor(max_workers=6) as pool:
        for i,_ in enumerate(pool.map(lambda args: render(*args),tasks),1):
            if i%50==0 or i==len(tasks): print(f'{i}/{len(tasks)} files',flush=True)
    print(f'{len(registry)} cues, {len(tasks)} files',flush=True)
if __name__=='__main__':main()
