"""Deterministic original heartbeat, paper friction and energy score for PULSO."""
import argparse
import json
from pathlib import Path
import numpy as np
from sound import SR,add_at,band_noise,click,impact,reverb,smoothstep,stereo,sweep,write_wav

DURATION_SECONDS=16


def compose_pulse(seed=419):
    random=np.random.default_rng(seed)
    count=DURATION_SECONDS*SR
    clock=np.arange(count)/SR
    sfx=np.zeros((count,2));bed=np.zeros_like(sfx);cues=[]

    def event(kind,at,length,gain=1,pan=0,frequency=700):
        t=np.arange(round(length*SR))/SR
        if kind=='heartbeat':
            phase=2*np.pi*(39*t+(83-39)*.035*(1-np.exp(-t/.035)))
            mono=(np.sin(phase)*np.exp(-t/.14)+.22*np.sin(phase*2.01)*np.exp(-t/.07))*.22*gain
            mono+=band_noise(len(t),180,2400,random)*np.exp(-t/.025)*.025*gain
            mono*=smoothstep(t/.0015)
        elif kind=='impact':
            mono=impact(length,random,gain,metal=.75)
        elif kind=='sweep':
            mono=sweep(length,random)*gain
        elif kind=='reverse':
            mono=sweep(length,random,True)*gain
        elif kind=='paper':
            texture=band_noise(len(t),450,10000,random)
            rough=.25+.75*np.sin(2*np.pi*29*t+3*np.sin(2*np.pi*7*t))**2
            mono=texture*rough*np.sin(np.pi*t/length)**2*.085*gain
        elif kind=='tear':
            texture=band_noise(len(t),220,13000,random)
            rough=.3+.7*np.sin(2*np.pi*43*t+4*np.sin(2*np.pi*11*t))**2
            mono=texture*rough*np.exp(-t/.17)*smoothstep(t/.003)*.24*gain
        else:
            mono=click(length,random,frequency)*gain
        add_at(sfx,stereo(mono,pan,.34 if kind in ['sweep','reverse','paper']else .13),at)
        cues.append({'type':kind,'atS':round(at,6),'durationS':length,'gain':gain,'pan':pan})

    # Physical pulse is the clock: the second shorter hit shares the hero's deformation.
    for cycle in range(17):
        at=(cycle+.1)/1.65
        if at>10.2:break
        gain=.64 if at<3.4 else 1.1 if at<5.8 else .75
        event('heartbeat',at,.32,gain,0)
        second=(cycle+.3)/1.65
        event('heartbeat',second,.22,gain*.38,0)
        if cycle%2==0:event('paper',at-.03,.24,.5,(-1)**cycle*.2)
    for at in [1.5,3.4,5.8,7.5]:
        event('reverse',at-.25,.25,.9,-.25)
        event('tear',at,.31,.65,.15)
        event('sweep',at,.48,.8,.3)
    for index,at in enumerate([.35,1.05,2.1,2.85,4.1,4.75,5.35,6.35,6.95,8.0,8.6,9.15,9.75]):
        event('sweep',at,.31,.65+index*.018,(-1)**index*.55)
    event('paper',7.85,.62,.9,-.3)
    event('paper',8.65,.64,1.0,.25)
    event('reverse',9.7,.6,1.2,0)

    # Unstable bowed tones gain pressure, but never become a synthetic pop melody.
    fundamental=np.interp(clock,[0,1.5,3.4,5.8,7.5,10.3,16],[145,180,196,245,294,445,445])
    phase=np.cumsum(fundamental)/SR*2*np.pi
    level=np.interp(clock,[0,.25,1.5,3.4,5.8,7.5,9.9,10.3,16],[0,.07,.085,.075,.075,.10,.15,0,0])
    gate=smoothstep(clock/.2)*(1-smoothstep((clock-10.18)/.12))
    noise=band_noise(count,250,8500,random)
    for channel in range(2):
        tone=np.sin(phase+(channel-.5)*.12)+.27*np.sin(phase*2.004+channel)+.15*np.sin(phase*3.011+.6)
        tone+=.07*np.sin(phase*5.02-channel*.4)
        bed[:,channel]=(tone*(.88+.12*np.sin(clock*31+channel))+.13*noise)*level*gate

    # A 0.3-second vacuum then the largest impact, aligned to the typography blast.
    event('impact',10.667,2.0,1.35,0)
    event('tear',10.667,.42,.9,0)
    event('sweep',10.667,.5,1.25,.3)
    for index in range(5):
        event('click',10.78+index*.10,.14,.45,(index-2)*.2,670+index*97)
    for index,at in enumerate([11.38,11.80,12.22,12.65,13.07,13.50,13.92]):
        event('heartbeat',at,.27,.72,0)
        event('paper',at,.2,.6,(-1)**index*.35)
    event('tear',14.2,.4,.8,0)
    event('impact',14.2,.9,.7,0)
    event('reverse',14.56,.5,.7,-.3)
    event('sweep',15.05,.44,.75,.3)
    event('click',15.5,.22,.44,0,1510)

    elapsed=np.maximum(clock-10.667,0)
    bloom=smoothstep(elapsed/.015)*(clock>=10.667)*np.exp(-elapsed/1.8)
    for channel in range(2):
        # Released tension: a stable fifth with a low material resonance.
        resonance=np.sin(2*np.pi*49*clock)*.17
        resonance+=np.sin(2*np.pi*294*(1+(channel-.5)*.0008)*clock)*.055
        resonance+=np.sin(2*np.pi*440*(1+(channel-.5)*.0006)*clock)*.035
        bed[:,channel]+=resonance*bloom
    sfx=reverb(sfx,seed)
    vacuum=1-smoothstep((clock-10.30)/.025)+smoothstep((clock-10.65)/.012)
    ending=1-smoothstep((clock-15.70)/.3)
    gate=np.clip(vacuum,0,1)*ending
    sfx*=gate[:,None];bed*=gate[:,None]
    mix=sfx+bed
    peak=max(float(np.max(abs(a)))for a in [mix,sfx,bed])
    gain=.78/max(peak,1e-9)
    return mix*gain,sfx*gain,bed*gain,cues


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--seed',type=int,default=419)
    args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    mix,sfx,bed,cues=compose_pulse(args.seed)
    for name,samples in [('pulse-full.wav',mix),('pulse-sfx-only.wav',sfx),('pulse-bed.wav',bed)]:
        write_wav(args.out/name,samples)
    metadata={'sampleRate':SR,'durationS':16,'frames':384,'seed':args.seed,
              'silence':[10.325,10.65],'origin':'Original deterministic synthesis; no reference audio','cues':cues}
    (args.out/'pulse-cues.json').write_text(json.dumps(metadata,indent=2))
    print(json.dumps({'durationS':len(mix)/SR,'peakDb':float(20*np.log10(np.max(abs(mix)))),'cues':len(cues)},indent=2))

if __name__=='__main__':main()
