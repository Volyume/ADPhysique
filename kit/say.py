import sys,csv,json,os,numpy as np,kokoro_onnx,soundfile as sf
os.chdir('/home/claude/w');k=kokoro_onnx.Kokoro('../dl/k.onnx','../dl/voices.bin');R={r['ID']:r for r in csv.DictReader(open('list.csv',encoding='utf-8-sig'))}
F=json.load(open('fixes.json')) if os.path.exists('fixes.json') else {}
for s in sys.argv[1:]:
    for c,n in (('s','Setup'),('e','Execution'),('w','Watch')):
        t=F.get(s,{}).get(n) or R[s][n];a,sr=k.create(t,voice='bm_george',speed=1.0,lang='en-gb');i=np.where(abs(a)>.01)[0];sf.write(f'voice/{s}_{c}.wav',a[max(0,i[0]-600):i[-1]+2400],sr)
