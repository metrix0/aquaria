"""Render the original rune-awakening cue, synchronized to the stone animation."""
import math
import random
import struct
import subprocess
import wave
from pathlib import Path
from tempfile import TemporaryDirectory

RATE = 48000
DURATION = 3.15
TAU = 2 * math.pi
rng = random.Random(773)
stereo = []
low = mid = previous = 0
notes = [
    (.365,146.83,.23,-.15),(.38,220,.20,.25),(.40,261.63,.20,-.42),(.43,349.23,.15,.42),
    (.49,523.25,.13,-.4),(.57,587.33,.13,.4),(.68,698.46,.13,-.5),(.86,880,.095,.5),
    (1.28,293.66,.19,-.17),(1.31,440,.17,.27),(1.34,587.33,.16,-.35),
    (1.41,880,.11,.45),(1.52,1174.66,.095,0),
]
for i in range(round(RATE * DURATION)):
    t = i / RATE
    noise = rng.uniform(-1,1)
    low += .035 * (noise-low)
    mid += .18 * (noise-mid)
    left = right = 0

    # A tense bowed chord and rising scrape gather at the crown.
    if t < .40:
        envelope = math.sin(math.pi*t/.40)**.6 * (.35+.65*min(1,t/.37))
        choir = sum(math.sin(TAU*(f*t+v*.7*math.sin(t*12)))*a
                    for f,v,a in [(73.42,.2,.20),(110,.31,.12),(146.83,.5,.08),(174.61,.83,.075)])
        grit = .14*(mid-low)+.08*(noise-previous)
        rise = .17*math.sin(TAU*(65*t+360*t*t))
        left += envelope*(choir+rise+grit)
        right += envelope*(choir+rise-grit*.7)

    # The seal breaks at .37s. The second impact lands as the glyph reaches the diver.
    for at,amp,decay in [(0,.28,14),(.37,1,5.1),(1.28,.60,6.5)]:
        q = t-at
        if q < 0:
            continue
        sub = amp*.48*math.sin(TAU*(42*q+2.25*(1-math.exp(-23*q))))*math.exp(-decay*q)
        crack = amp*(.33*(noise-previous)*math.exp(-70*q)+.45*(mid-low)*math.exp(-15*q)+.20*low*math.exp(-6*q))
        left += sub+crack
        right += sub+crack*.92

    # Dark brass-like fundamentals and increasingly bright struck bell partials.
    for at,freq,vol,pan in notes:
        q = t-at
        if q < 0:
            continue
        envelope = (1-math.exp(-130*q))*math.exp(-2.8*q)
        tone = vol*envelope*(math.sin(TAU*freq*q)+.26*math.sin(TAU*freq*2.006*q)+.08*math.sin(TAU*freq*4.018*q))
        left += tone*(1-pan*.65)
        right += tone*(1+pan*.65)

    # Alternating metallic splinters spread away from the stone.
    for j in range(9):
        q = t-(.39+j*.069)
        if q < 0:
            continue
        freq = 1040+((j*317)%1100)
        tone = .065*(math.sin(TAU*freq*q)+.21*math.sin(TAU*freq*1.44*q))*math.exp(-9.5*q)*(1-math.exp(-200*q))
        left += tone*(.55 if j%2 else 1)
        right += tone*(1 if j%2 else .55)
    fade = min(1,t/.004,(DURATION-t)/.2)
    stereo.append((left*fade,right*fade))
    previous = noise

# Three stereo reflections create the short cavern tail.
for i,(left,right) in enumerate(stereo[:]):
    for delay,cross,gain in [(int(.072*RATE),True,.17),(int(.137*RATE),False,.12),(int(.251*RATE),True,.08)]:
        if i+delay < len(stereo):
            l,r = stereo[i+delay]
            stereo[i+delay] = (l+(right if cross else left)*gain,r+(left if cross else right)*gain)
peak = max(abs(v) for pair in stereo for v in pair)

def pcm(value):
    return round(math.tanh(value/peak*1.65)/math.tanh(1.65)*25800)

with TemporaryDirectory() as temp:
    raw = Path(temp)/'rune.wav'
    with wave.open(str(raw),'wb') as output:
        output.setparams((2,2,RATE,0,'NONE','not compressed'))
        output.writeframes(b''.join(struct.pack('<hh',pcm(l),pcm(r)) for l,r in stereo))
    subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error','-i',str(raw),
                    '-c:a','libvorbis','-q:a','5',str(Path(__file__).with_name('rune-awaken.ogg'))],check=True)
