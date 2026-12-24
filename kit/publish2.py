import os,shutil,json,subprocess,time,re
w='/home/claude/w/';p=w+'pub/';ls=os.listdir
for d in ('v1','v2','kit/ex','kit/v/ex'): os.makedirs(p+d,exist_ok=True)
rev=json.load(open(w+'review.json'));rv2=json.load(open(w+'review2.json')) if os.path.exists(w+'review2.json') else {}
rv3=json.load(open(w+'review3.json'))
def put(a,b):
    if not os.path.exists(b) or os.path.getmtime(a)>os.path.getmtime(b): shutil.copy2(a,b)
for f in ls(w+'loops'):
    if f.endswith('.mp4') and os.path.exists(w+'loops/'+re.sub(r'-(dark|light)\.mp4$','.ok',f)): put(w+'loops/'+f,p+'v1/'+f)
vids=sorted(f[1:-3] for f in ls(w+'v2') if f.endswith('.ok'))
for i in vids:
    for e in ('-dark.mp4','-light.mp4','.json','.m4a'):
        if os.path.exists(w+'v2/'+i+e): put(w+'v2/'+i+e,p+'v2/'+i+e)
for f in ls(w):
    if f.endswith(('.py','.md','.js')) or f in ('rig.json','index2.html','sides.json','review.json','list.csv'): put(w+f,p+'kit/'+f)
for s,d in (('ex/','kit/ex/'),('v/ex/','kit/v/ex/')):
    for f in ls(w+s):
        if f.endswith('.js'): put(w+s+f,p+d+f)
put(w+'copy-changes.json',p+'copy-changes.json');put(w+'copy-changes-2.json',p+'copy-changes-2.json')
loops={f[:-9] for f in ls(p+'v1') if f.endswith('-dark.mp4')};E={}
for i in sorted(loops|set(vids)):
    if i in vids:
        c=json.load(open(w+f'v2/{i}.json'));au=os.path.exists(w+f'v2/{i}.m4a')
        E[i]={"kind":"video","dark":f"v2/{i}-dark.mp4","light":f"v2/{i}-light.mp4","audio":f"v2/{i}.m4a" if au else None,"cues":f"v2/{i}.json","seconds":c['watch'][1],"review":rv2.get(i) or rv3.get(i) or rev.get(i)}
    else: E[i]={"kind":"loop","dark":f"v1/{i}-dark.mp4","light":f"v1/{i}-light.mp4","audio":None,"cues":None,"seconds":5.2,"review":rev.get(i)}
json.dump({"version":2,"width":720,"height":720,"fps":30,"background":{"dark":"#252522","light":"#F4F4F4"},"count":len(E),"exercises":E},open(p+'manifest.json','w'),indent=1)
open(p+'README.md','w').write(f"""# Exercise loops and videos

Never merge this branch into main. It shares no history with it. Copy the files to storage from here.

- `v2/`: demonstration videos ({len(vids)} so far) for every exercise. `<id>-dark.mp4` and `<id>-light.mp4` have no audio track. `<id>.m4a` is the narration, the same length as the video and shared by both themes. `<id>.json` gives the setup, execution and watch times in seconds.
- `v1/`: silent 5.2 second loops.
- `manifest.json` (version 2) lists only files that passed the checks. `review` is filled where a person should look.
- `copy-changes.json`: approved corrections to Setup text. The app text must be changed to match the narration.
- `copy-changes-2.json`: the second approved set, for exercises not in plans: `text` (field, old, new) and `tags` (primary, secondary, equipment).
- `kit/`: the source used to render everything.

## Voice
Narration is computer generated with Kokoro-82M v1.0, voice `bm_george` (British English), run locally through kokoro-onnx. The model weights are published under the Apache License 2.0, which allows commercial use: https://huggingface.co/hexgrad/Kokoro-82M

## Figure
The body model comes from MakeHuman's base mesh and targets, released as CC0.
""")
g=lambda *a:subprocess.run(['git','-C',p,*a],capture_output=True,text=True)
g('add','-A');g('commit','-m',f'{len(vids)} videos, {len(loops)} loops')
for k in range(3):
    r=g('push','-u','origin','exercise-loops')
    if r.returncode==0: print('pushed',len(vids),'videos',len(loops),'loops');break
    print(r.stderr[-300:]);time.sleep(6)
