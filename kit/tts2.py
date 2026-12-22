import kokoro_onnx, soundfile as sf, json, numpy as np
k=kokoro_onnx.Kokoro('../dl/k.onnx','../dl/voices.bin')
L=dict(setup="Sit with your back against the pad and your upper arms against the lever pads.",
execution="Raise your arms out to the sides to shoulder height, then lower slowly.",
watch1="Heaving the pads up with a shrug moves the work to your traps,",watch2="so raise with the arms only.")
for n,t in L.items():
    a,sr=k.create(t,voice='bm_george',speed=1.0,lang='en-gb'); i=np.where(abs(a)>.01)[0]; a=a[max(0,i[0]-600):i[-1]+2400]; sf.write(f'v2_{n}.wav',a,sr); print(n,len(a)/sr)
