"""Original deterministic suspense Foley/score, no reference samples or dependencies beyond NumPy.
Usage: python generate.py --out ../assets/audio [--duration 14.208333] [--seed 41]
The measured cue structure is a study; tone/noise synthesis is independently authored.
"""
import argparse,json,wave
from pathlib import Path
import numpy as np
SR=48000

def write_wav(path,a):
    with wave.open(str(path),'wb') as f:
        f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes())

def smoothstep(x):
    x=np.clip(x,0,1);return x*x*(3-2*x)

def band_noise(n,low,high,rng):
    f=np.fft.rfftfreq(n,1/SR)
    roll=(1-np.exp(-(f/max(low,1))**4))*np.exp(-(f/high)**4)
    a=np.fft.irfft(np.fft.rfft(rng.standard_normal(n))*roll,n)
    return a/(np.std(a)+1e-9)

def stereo(a,pan=0,width=.35,delay=.013):
    n=len(a); side=np.zeros(n);d=int(delay*SR)
    if d<n:side[d:]=a[:-d]
    side=(side-a)*width
    return np.column_stack((a*(1-pan*.6)+side,a*(1+pan*.6)-side))*.707

def add_at(bus,a,start):
    start=round(start*SR);skip=max(-start,0);start=max(0,start)
    count=min(len(a)-skip,len(bus)-start)
    if count>0:bus[start:start+count]+=a[skip:skip+count]

def impact(length,rng,strength=1,metal=1):
    t=np.arange(round(length*SR))/SR
    phase=2*np.pi*(43*t+(92-43)*.055*(1-np.exp(-t/.055)))
    sub=np.sin(phase)*np.exp(-t/1.0)
    transient=band_noise(len(t),600,11500,rng)*np.exp(-t/.025)*.25
    body=band_noise(len(t),150,2800,rng)*np.exp(-t/.18)*.13
    rings=sum(np.sin(2*np.pi*f*t+rng.uniform(0,6.28))*np.exp(-t/tau)*amp for f,tau,amp in [(173,.35,.08),(411,.7,.055),(1171,.85,.025),(1757,.6,.022),(2227,1.2,.018)])
    return (sub*.5+transient+body+rings*metal)*smoothstep(t/.002)*strength

def sweep(length,rng,reverse=False):
    t=np.arange(round(length*SR))/SR;u=t/length
    # Air and rough paper rub; speed rises across a compact asymmetric envelope.
    a=band_noise(len(t),350,8500,rng)
    env=(np.sin(np.pi*np.clip(u,0,1))**2)*(0.3+.7*u)
    flutter=.8+.2*np.sin(2*np.pi*(12*t+28*t*t))
    a=a*env*flutter*.13
    return a[::-1].copy() if reverse else a

def click(length,rng,frequency=700):
    t=np.arange(round(length*SR))/SR
    a=band_noise(len(t),450,12000,rng)*np.exp(-t/.009)*.16
    a+=np.sin(2*np.pi*frequency*t)*np.exp(-t/.018)*.21
    a+=np.sin(2*np.pi*frequency*2.61*t)*np.exp(-t/.035)*.055
    return a*smoothstep(t/.0007)

def reverb(a,seed):
    # Finite, sparse early reflections, asymmetrical channels; no feedback instability.
    rng=np.random.default_rng(seed);out=a.copy()
    for delay,gain in [(0.043,.13),(.083,.11),(.137,.085),(.229,.07),(.349,.045),(.517,.025),(.733,.014)]:
        d=round(delay*SR)
        if d<len(a):out[d:]+=a[:-d,::-1]*gain
    return out

def compose(duration=341/24,seed=41):
    rng=np.random.default_rng(seed);n=round(duration*SR);t=np.arange(n)/SR
    ratio=duration/(341/24);sfx=np.zeros((n,2));bed=np.zeros((n,2));cues=[]
    def cue(kind,start,length,gain=1,pan=0,frequency=700):
        start*=ratio;length*=ratio
        if kind=='impact':a=impact(length,rng,gain)
        elif kind=='sweep':a=sweep(length,rng)*gain
        elif kind=='reverse':a=sweep(length,rng,True)*gain
        else:a=click(length,rng,frequency)*gain
        add_at(sfx,stereo(a,pan,width=.40 if kind in ['sweep','reverse'] else .16),start)
        cues.append({'type':kind,'atS':round(start,6),'durationS':round(length,6),'gain':gain,'pan':pan,'frequencyHz':frequency if kind=='click' else None})
    # First breath: a fly-in sound followed by the small centre lock.
    cue('sweep',.04,.44,1.25,-.4);cue('click',.42,.14,.65,.2,990)
    cue('sweep',2.22,.38,.75,.45);cue('click',2.41,.12,.32,-.2,560)
    cue('sweep',3.57,.7,.8,-.3);cue('sweep',4.15,.48,1.2,.2)
    cue('impact',4.625,3.9,1.1,0)
    for at,gain,pan,f in [(5.49,.68,-.5,620),(5.81,.55,.35,900),(6.33,.7,-.15,710),(6.84,.48,.5,580),(8.12,.6,-.3,1300),(9.54,.65,.3,690),(10.05,.25,-.3,1080),(10.36,.22,.2,550),(11.24,.78,-.2,670),(11.55,.23,.2,750),(12.24,.72,.35,610),(12.39,.35,-.2,950)]:
        cue('click',at,.15,gain,pan,f)
    cue('sweep',7.87,.4,.6,.6)
    cue('reverse',12.75,.35,.35,-.4);cue('impact',13.083,.8,.83,0)
    cue('sweep',13.06,.5,1.4,-.2)
    # Strained bowed harmonics: an uneasy rising interval, not a melody.
    u=t/ratio;start=.25;active=np.clip(u-start,0,None)
    rise=np.clip(active/4.4,0,1)
    fundamental=205+100*rise+95*rise**3
    env=smoothstep((u-start)/.17)*(1-smoothstep((u-4.5)/.15))
    env*=np.interp(u,[0,.4,1.7,2.5,3.5,4.45,4.65,14.2],[0,.14,.13,.11,.092,.115,0,0])
    texture=band_noise(n,300,12000,rng)
    for ch in range(2):
        tone=np.zeros(n)
        for v in range(3):
            detune=(v-1)*.004+(ch-.5)*.005
            freq=fundamental*(1+detune)*(1+.0016*np.sin(2*np.pi*(5.1+v*.27)*t+v))
            phase=np.cumsum(freq)/SR*2*np.pi+rng.uniform(0,6.28)
            for h in range(1,15):
                tone+=np.sin(phase*h+rng.uniform(0,6.28))*((1/h**1.12)*(.18 if h%2==0 else .23))
        tremolo=.86+.14*np.sin(2*np.pi*(7.1*t+.19*t*t)+ch*.9)
        bed[:,ch]=(tone*tremolo+.08*texture)*env*3.6
    # The reveal stops the ascent. Low, nearly static sustain blooms then drains away.
    td=np.maximum(u-4.625,0);dropgate=smoothstep(td/.02)*(u>=4.625)
    tail=np.exp(-td/.95)*.12+np.exp(-td/2.7)*.50
    for ch in range(2):
        resonance=np.zeros(n)
        for freq,amp in [(47,.32),(1171,.16),(1757,.10),(2227,.07),(3514,.025)]:
            resonance+=np.sin(2*np.pi*(freq*(1+(ch-.5)*.0007)*t)+rng.uniform(0,6.28))*amp
        bed[:,ch]+=resonance*tail*dropgate
        subenv=np.interp(td,[0,.1,.7,2.2,3.6,4.1,4.4,10],[0,.12,.16,.115,.055,.012,0,0])
        bed[:,ch]+=np.sin(2*np.pi*47*t)*subenv*dropgate
    # A short dry close, preventing a hanging reverb tail at the loop boundary.
    ending=1-smoothstep((u-13.55)/.6)
    bed*=ending[:,None];sfx=reverb(sfx,seed+1)*ending[:,None]
    full=sfx+bed
    gain=.78/max(np.max(np.abs(full)),1e-9)
    return full*gain,sfx*gain,bed*gain,cues

def main():
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--duration',type=float,default=341/24);p.add_argument('--seed',type=int,default=41)
    a=p.parse_args()
    if not .5<=a.duration<=120: p.error('duration must be between 0.5 and 120 seconds')
    a.out.mkdir(parents=True,exist_ok=True)
    full,sfx,bed,cues=compose(a.duration,a.seed)
    for name,samples in [('noir-full.wav',full),('noir-sfx-only.wav',sfx),('noir-suspense-bed.wav',bed)]:write_wav(a.out/name,samples)
    (a.out/'cues.json').write_text(json.dumps({'sampleRate':SR,'samples':len(full),'durationS':len(full)/SR,'seed':a.seed,'origin':'Original deterministic NumPy synthesis, no reference samples','cues':cues},indent=2))
    print(json.dumps({'duration':len(full)/SR,'peakDb':float(20*np.log10(np.max(np.abs(full)))),'files':str(a.out)},indent=2))
if __name__=='__main__':main()
