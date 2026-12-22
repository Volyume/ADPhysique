import kokoro_onnx, soundfile as sf, json, numpy as np
k=kokoro_onnx.Kokoro('../dl/k.onnx','../dl/voices.bin')
L=dict(a="Machine lateral raise. This one is for your side delts.",
b="Set the seat so your shoulders line up with the machine's pivots.",
c="Sit with your back against the pad, and your upper arms against the lever pads.",
d="Raise your arms out to the sides, to shoulder height.",
e="Then lower slowly. Take two to three seconds.",
f="Don't heave the pads up with a shrug. That moves the work to your traps.",
g="Raise with the arms only, and keep every rep smooth.")
d={}
for n,t in L.items():
    a,sr=k.create(t,voice='bm_george',speed=1.0,lang='en-gb'); 
    i=np.where(abs(a)>.01)[0]; a=a[max(0,i[0]-600):i[-1]+2400]; sf.write(f'vo_{n}.wav',a,sr); d[n]=round(len(a)/sr,2)
print(d,sr)
