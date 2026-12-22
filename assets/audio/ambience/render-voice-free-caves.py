from pathlib import Path
import subprocess
import numpy as np
from scipy import signal

# Original non-verbal sound design: isolated water Foley from Aquaria's
# existing movement recordings + physical droplets and diffuse chamber tails.
# No location recordings, vocal layers, or music samples are used here.
RATE = 48000
HERE = Path(__file__).resolve().parent
AUDIO = HERE.parent
rng = np.random.default_rng(913024)
def decode(file):
    raw = subprocess.check_output(['ffmpeg','-v','error','-i',str(file),'-ac','1','-ar',str(RATE),'-f','f32le','-'])
    return np.frombuffer(raw,dtype='<f4').copy()
clips=[decode(AUDIO/'movement'/f'bubbles-{i:02}.ogg') for i in range(1,5)]
flow=[decode(AUDIO/'movement'/f'swim-stroke-{i:02}.ogg') for i in range(1,5)]
def band(data,low,high):
    return signal.sosfilt(signal.butter(2,[low,high],btype='bandpass',fs=RATE,output='sos'),data).astype('f4')
def unit(data):
    return data/max(np.sqrt(np.mean(data*data,dtype=np.float64)),1e-8)
def panplace(out,clip,start,pan,gain):
    pos=int(start*RATE)%len(out)
    clip=clip[:len(out)]
    stereo=clip[:,None]*np.array([np.sqrt((1-pan)*.5),np.sqrt((1+pan)*.5)],dtype='f4')*gain
    end=min(len(out),pos+len(clip));out[pos:end]+=stereo[:end-pos]
    if len(stereo)>end-pos:out[:len(stereo)-(end-pos)]+=stereo[end-pos:]
def droplet(pitch,decay):
    t=np.arange(int(RATE*decay*4),dtype='f4')/RATE
    phase=2*np.pi*(pitch*t + pitch*.045*decay*(1-np.exp(-t/decay)))
    body=np.sin(phase)*np.exp(-t/decay)+.2*np.sin(phase*1.41)*np.exp(-t/(decay*.6))
    attack=np.minimum(1,t/.003)
    air=band(rng.standard_normal(len(t)).astype('f4'),1100,7600)*np.exp(-t/.012)*.12
    return (body*.7+air)*attack
def sample(clip,rate):
    x=np.arange(0,len(clip)-1,rate)
    data=np.interp(x,np.arange(len(clip)),clip).astype('f4')
    fade=min(int(.018*RATE),len(data)//4)
    data[:fade]*=np.linspace(0,1,fade)
    data[-fade:]*=np.linspace(1,0,fade)
    return data
def render(name,seconds,air,drips,pitch,wet,depth,space):
    n=int(seconds*RATE)
    t=np.arange(n,dtype='f4')/RATE
    # Circular, decorrelated and slowly evolving air/water texture.
    bed=np.zeros((n,2),dtype='f4')
    common=rng.standard_normal(n).astype('f4')
    for ch in range(2):
        noise=common*.55+rng.standard_normal(n).astype('f4')*.45
        # Pad and crop so filter transients do not create a loop click.
        pad=int(RATE*.75)
        noise=np.concatenate([noise[-pad:],noise,noise[:pad]])
        noise=band(noise,95 if depth<.5 else 65,2200 if depth<.5 else 950)[pad:pad+n]
        swell=.8+.12*np.cos(2*np.pi*t/seconds*3+ch)+.08*np.cos(2*np.pi*t/seconds*7-ch)
        bed[:,ch]=unit(noise)*air*swell
    dry=np.zeros_like(bed)
    event=.55
    while event<seconds:
        event+=rng.exponential(1/drips)
        if event>=seconds:break
        p=pitch*rng.uniform(.65,1.45)
        clip=droplet(p,rng.uniform(.025,.095))
        panplace(dry,clip,event,rng.uniform(-.85,.85),rng.uniform(.018,.055))
        if rng.random()<wet:
            q=sample(clips[int(rng.integers(len(clips)))],rng.uniform(.9,1.55))
            q=band(q,320,4800)
            panplace(dry,q,event+rng.uniform(.01,.06),rng.uniform(-.8,.8),rng.uniform(.045,.12))
    if wet>.5:
        for event in np.arange(3,seconds,6.4):
            q=sample(flow[int(rng.integers(len(flow)))],rng.uniform(.9,1.25))
            q=band(q,380,4000)
            panplace(dry,q,event+rng.uniform(-1,1),rng.uniform(-.7,.7),.06)
    # Sparse real-time-like chamber reflections, wrapped across the loop seam.
    bed+=dry
    for ch in range(2):
        for i in range(12):
            delay=int((.026+i*space/12)*rng.uniform(.9,1.1)*RATE)
            bed[:,ch]+=np.roll(dry[:,(ch+i)%2],delay)*.27*np.exp(-i/3.1)
    # Aim for a subtle bed (not a booming effect); cap peaks.
    rms=np.sqrt(np.mean(bed*bed,dtype=np.float64))
    gain=min(.025/max(rms,1e-8),.35/max(np.max(np.abs(bed)),1e-8))
    bed*=gain
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(RATE),'-ac','2','-i','-','-c:a','libvorbis','-q:a','5',str(HERE/(name+'.ogg'))],input=bed.astype('<f4').tobytes(),check=True)
    print(name,seconds,'seconds',flush=True)

for spec in [
 ('cave',61,.009,.55,1500,.25,.15,.85),
 ('underground',67,.008,.23,850,.1,.7,1.6),
 ('jungle-temple',63,.008,.45,1310,.22,.36,1.1),
 ('mermaid',65,.009,.40,1960,.58,.42,1.15),
 ('water-temple',69,.009,.64,1240,.55,.3,1.45),
 ('shipwreck',73,.009,.30,930,.60,.65,.7),
]:render(*spec)
