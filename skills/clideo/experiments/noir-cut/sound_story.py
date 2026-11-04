"""Original deterministic sound for the 20-second 'Caos vira caminho' story."""
import argparse
import json
from pathlib import Path
import numpy as np
from sound import SR, add_at, band_noise, click, impact, reverb, smoothstep, stereo, sweep, write_wav

DURATION_SECONDS = 20


def compose_story(seed=147):
    random=np.random.default_rng(seed)
    count=DURATION_SECONDS*SR
    time=np.arange(count)/SR
    foley=np.zeros((count,2))
    bed=np.zeros_like(foley)
    cues=[]

    def event(kind,at,length,gain=1,pan=0,frequency=700):
        local=np.arange(round(length*SR))/SR
        if kind=='impact':
            mono=impact(length,random,gain,metal=.5)
        elif kind=='sweep':
            mono=sweep(length,random)*gain*1.8
        elif kind=='reverse':
            mono=sweep(length,random,True)*gain*1.8
        elif kind=='paper':
            noise=band_noise(len(local),400,9000,random)
            flutter=.5+.35*np.sin(local*math_tau(23))+.15*np.sin(local*math_tau(71))
            mono=noise*flutter*np.sin(np.pi*local/length)**2*.11*gain*2.3
        elif kind=='tear':
            noise=band_noise(len(local),250,12000,random)
            rough=.3+.7*np.sin(local*math_tau(39)+7*np.sin(local*23))**2
            mono=noise*rough*smoothstep(local/.008)*np.exp(-local/.18)*.21*gain
        else:
            mono=click(length,random,frequency)*gain*1.8
        add_at(foley,stereo(mono,pan,.4 if kind in ['sweep','reverse','paper'] else .17),at)
        cues.append({'type':kind,'atS':at,'durationS':length,'gain':gain,'pan':pan})

    def resonant(at,length,frequency,gain):
        local=np.arange(round(length*SR))/SR
        envelope=smoothstep(local/.025)*np.exp(-local/1.2)*(1-smoothstep((local-length+.15)/.15))
        mono=(np.sin(local*math_tau(frequency))+.2*np.sin(local*math_tau(frequency*2.003))+.07*np.sin(local*math_tau(frequency*4.013)))*envelope*gain
        add_at(bed,stereo(mono,0,.3,.017),at)

    # A nervous thread: many little friction changes, never a stock keyboard loop.
    event('paper',.04,.78,.45,-.4)
    for index,at in enumerate([.83,1.42,2.03,2.55]):
        event('paper',at,.31,.3+index*.07,(-1)**index*.35)
    event('reverse',2.72,.31,.5,-.2)
    event('tear',3,.25,.6,.2)
    event('paper',3.22,1.1,.5,-.5)
    event('sweep',4.55,.75,.75,.4)
    event('paper',5.42,.6,.55,.2)
    event('click',6,.12,.45,-.2,630)
    event('sweep',6.03,.54,.65,-.35)
    event('paper',6.83,.72,.5,.3)
    event('paper',7.72,.65,.45,-.2)
    event('reverse',8.58,.46,.8,.1)
    event('paper',8.88,.7,.6,0)
    event('click',9.55,.12,.35,0,510)

    # Tension follows the unwinding strip; the held cocoon clears all sound.
    phase=np.cumsum(103+28*np.clip(time/9.7,0,1)+7*np.sin(time*.4))/SR*2*np.pi
    envelope=smoothstep(time/.45)*(1-smoothstep((time-9.5)/.25))
    envelope*=np.interp(time,[0,1.3,3,5.7,8.8,9.5,20],[0,.045,.055,.036,.075,.03,0])
    grain=band_noise(count,250,5600,random)
    for channel in range(2):
        strain=np.sin(phase+(channel-.5)*.11)+.27*np.sin(phase*2.004+.3)+.12*np.sin(phase*3.011+channel)
        bed[:,channel]=(strain+.12*grain)*envelope*(.87+.13*np.sin(time*19+channel))

    # Loudest narrative turn: the paper opens and a low impact resolves upward.
    event('tear',10.75,.47,1.1,0)
    event('impact',10.75,1.7,1.35,0)
    for pitch,gain in [(293.665,.10),(440,.055),(587.33,.035)]:
        resonant(10.79,3.5,pitch,gain)
    for index,at in enumerate([11.5,12.21,12.92,13.63,14.34]):
        event('paper',at,.38,.52-index*.035,(-1)**index*.3)
        event('sweep',at+.04,.28,.35,(-1)**index*.3)
    event('tear',14.75,.28,.65,.15)
    event('sweep',14.78,.74,.65,-.3)
    for index,at in enumerate([15.23,15.40,15.58,15.76,15.94,16.12,16.29,16.46]):
        event('click',at,.11,.13+(index%3)*.035,(index-3.5)*.1,900+index*97)
    event('paper',16.1,.65,.3,.2)
    resonant(15.55,2.1,587.33,.025)
    resonant(16.12,1.45,440,.022)
    event('reverse',17.06,.27,.55,0)
    event('paper',17.25,1.02,.5,-.2)
    for index,at in enumerate([17.55,17.69,17.83,17.97,18.11]):
        event('click',at,.09,.16,(-1)**index*.15,740+index*63)
    event('sweep',18.1,.42,.6,.3)
    event('impact',18.5,.7,.42,0)
    resonant(18.5,1.1,440,.055)
    event('click',19.5,.14,.24,0,1600)

    foley=reverb(foley,seed)
    # All stems share the same exact editorial silence and gain.
    silence_gate=1-smoothstep((time-9.71)/.04)+smoothstep((time-10.7)/.025)
    gate=np.clip(silence_gate,0,1)*(1-smoothstep((time-19.78)/.22))
    foley*=gate[:,None]
    bed*=gate[:,None]*4.5
    mix=foley+bed
    gain=.78/max(np.max(np.abs(mix)),np.max(np.abs(foley)),np.max(np.abs(bed)))
    return mix*gain,foley*gain,bed*gain,cues


def math_tau(frequency):
    return 2*np.pi*frequency


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--seed',type=int,default=147)
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    mix,foley,bed,cues=compose_story(args.seed)
    for name,samples in [('story-full.wav',mix),('story-sfx-only.wav',foley),('story-bed.wav',bed)]:
        write_wav(args.out/name,samples)
    metadata={'sampleRate':SR,'durationS':20,'frames':480,'seed':args.seed,
              'silence':[9.75,10.7],'source':'Original deterministic synthesis; no reference samples',
              'cues':cues}
    (args.out/'story-cues.json').write_text(json.dumps(metadata,indent=2))
    assert mix.shape==(960000,2)
    assert np.max(np.abs(mix[round(9.75*SR):round(10.7*SR)]))<1e-12
    assert np.max(np.abs(mix))<1
    assert np.max(np.abs(mix-foley-bed))<1e-12
    assert np.array_equal(mix,compose_story(args.seed)[0])
    print('PASS: 20s stereo, deterministic, exact silence 9.75–10.70s, stems sum back, no clipping')

if __name__=='__main__':
    main()
