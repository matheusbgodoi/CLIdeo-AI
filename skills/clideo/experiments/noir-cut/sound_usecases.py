"""Original event-aligned sound for four Noir Cut use cases. Requires sound.py."""
from pathlib import Path
import json
import numpy as np
from sound import SR,write_wav,band_noise,stereo,add_at,impact,sweep,click,smoothstep,reverb

def compose_usecases(seed=92):
    rng=np.random.default_rng(seed);duration=18;n=duration*SR
    sfx=np.zeros((n,2));bed=np.zeros_like(sfx);cues=[]
    def event(kind,at,length,gain=1,pan=0,freq=700):
        if kind=='impact':a=impact(length,rng,gain)
        elif kind=='sweep':a=sweep(length,rng)*gain
        elif kind=='reverse':a=sweep(length,rng,True)*gain
        elif kind=='scratch':
            t=np.arange(round(length*SR))/SR
            a=band_noise(len(t),500,7000,rng)*.045*gain*np.sin(np.pi*t/length)**2*(.6+.4*np.sin(2*np.pi*19*t)**2)
        else:a=click(length,rng,freq)*gain
        add_at(sfx,stereo(a,pan,.35 if kind in ['sweep','reverse'] else .15),at)
        cues.append({'type':kind,'atS':at,'durationS':length,'gain':gain,'pan':pan})
    def tone(at,length,freq,gain=.06,reverse=False):
        t=np.arange(round(length*SR))/SR
        env=smoothstep(t/.035)*np.exp(-t/.8)*(1-smoothstep((t-length+.15)/.15))
        a=(np.sin(2*np.pi*freq*t)+.25*np.sin(2*np.pi*freq*2.003*t)+.1*np.sin(2*np.pi*freq*3.011*t))*env*gain
        if reverse:a=a[::-1].copy()
        add_at(bed,stereo(a,0,.28,.019),at)
    event('sweep',0,.42,.55,-.4)
    event('scratch',.25,.85,.8,-.15)
    tone(.15,1.08,230,.055,True)
    event('click',1.25,.12,.5,0,1171);tone(1.25,2,587,.08)
    event('impact',3.25,.8,.45,0);event('sweep',3.06,.25,.8,.3)
    for i,at in enumerate(np.arange(4.5,6.75,.25)):
        event('click',round(float(at),3),.09,.26+i*.022,(-1)**i*.2,650 if i%2==0 else 940)
    tone(4.5,2.25,145,.065,True)
    event('impact',6.75,.34,.85,0);event('scratch',6.76,.29,1.25,-.2)
    event('click',8.25,.16,1,0,810);tone(8.25,.5,293,.04)
    event('scratch',9,1.25,.9,-.35)
    event('click',9,.12,.45,-.3,710)
    event('sweep',10.25,.5,.8,.2);tone(10.50,1.1,392,.06)
    event('sweep',11.5,.47,1,.7);event('click',11.75,.13,.5,.5,1171);tone(11.75,1.25,587,.06)
    event('click',13.5,.15,.55,0,710)
    at=14.25;i=0
    while at<16.22:
        event('click',round(at,4),.07,.20+.02*i,(-1)**i*.15,540+i*28)
        at+=max(.075,.24-i*.013);i+=1
    tone(14.25,2,196,.09,True)
    event('sweep',15.8,.45,1.1,-.2)
    event('impact',16.25,1.2,1.05,0);tone(16.25,1.2,293,.08)
    event('click',17.5,.18,.6,0,1760);tone(17.5,.5,1174,.045)
    sfx=reverb(sfx,seed)
    # Exact planned editorial silence, including all residual reverb and sustained tones.
    t=np.arange(n)/SR
    gate=1-smoothstep((t-7.06)/.04)+smoothstep((t-8.15)/.025)
    gate=np.clip(gate,0,1)*(1-smoothstep((t-17.8)/.2))
    sfx*=gate[:,None];bed*=gate[:,None]
    full=sfx+bed;gain=.78/np.max(abs(full))
    return full*gain,sfx*gain,bed*gain,cues

if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,required=True)
    out=parser.parse_args().out
    out.mkdir(parents=True,exist_ok=True)
    full,sfx,bed,cues=compose_usecases()
    for name,a in [('noir-usecases-full.wav',full),('noir-usecases-sfx-only.wav',sfx),('noir-usecases-bed.wav',bed)]:write_wav(out/name,a)
    (out/'usecases-cues.json').write_text(json.dumps({'durationS':18,'sampleRate':SR,'seed':92,'silence':[7.1,8.15],'cues':cues},indent=2))
    assert full.shape==(864000,2)
    assert np.max(abs(full[int(7.1*SR):int(8.15*SR)]))<1e-12
    assert np.max(abs(full))<1
    assert np.array_equal(full,compose_usecases()[0])
    print('PASS: 18s stereo, exact editorial silence, no sample clipping, deterministic')
