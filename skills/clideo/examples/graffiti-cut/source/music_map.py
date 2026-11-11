"""Align the official and instrumental 4X4 and print the official's energy per bar."""
import numpy as np, json
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, correlate, resample_poly
def load(p):
    sr,x=wavfile.read(p); x=x.astype(np.float64).mean(1)/32768; return x,sr
a,sr=load("4x4_official.wav"); b,_=load("4x4_instrumental.wav")
sos=butter(4,180,'low',fs=sr,output='sos')
def env(x):
    y=resample_poly(sosfilt(sos,x),1,48)
    return y/(np.std(y)+1e-9)
ea,eb=env(a),env(b)
N=120000
c=correlate(ea[:N],eb[:N],mode='full'); lag=int(np.argmax(np.abs(c))-(N-1))
print("lag official - instrumental (s):",lag/1000,"peak",round(float(np.max(np.abs(c))/N),3))
for t0 in (30,90,150):
    s=t0*1000; sa=ea[s:s+20000]; sb=eb[s-lag-3000:s-lag+23000]
    cc=correlate(sb,sa,mode='valid'); print(t0,"local extra lag ms",int(np.argmax(np.abs(cc))-3000),round(float(np.max(np.abs(cc))/20000),3))
bj=json.load(open("4x4_official_beats.json")); print({k:(v if not isinstance(v,list) else len(v)) for k,v in bj.items()})
beat=60/143.0; bar=4*beat; first=0.3626
lo=sosfilt(butter(4,120,'low',fs=sr,output='sos'),a)
db=lambda x:round(float(20*np.log10(np.sqrt(np.mean(x**2))+1e-9)),1)
for i in range(int((len(a)/sr-first)/bar)):
    s=int((first+i*bar)*sr); e=int((first+(i+1)*bar)*sr)
    print(i,round(first+i*bar,2),db(a[s:e]),db(lo[s:e]))
