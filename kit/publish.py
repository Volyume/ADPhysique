import os,shutil,json,csv,subprocess,time
w='/home/claude/w/';p=w+'pub/'
os.makedirs(p+'v1',exist_ok=True);os.makedirs(p+'kit/ex',exist_ok=True)
R={r['ID']:r for r in csv.DictReader(open(w+'list.csv',encoding='utf-8-sig'))}
rev=json.load(open(w+'review.json')) if os.path.exists(w+'review.json') else {}
for f in os.listdir(w+'loops'):
    if f.endswith('.mp4'): shutil.copy(w+'loops/'+f,p+'v1/'+f)
for f in ['kit_top.js','kit_pose.js','kit_shoes.js','kit_mats.js','kit_end.js','mkkit.py','run.py','zoom.py','shoot.py','KIT.md','rig.json','index2.html','publish.py','prep.py','shoe.py','list.csv']+[x for x in os.listdir(w) if x.endswith(('.pos','.idx','.bi','.bw'))]: shutil.copy(w+f,p+'kit/'+f)
for f in os.listdir(w+'ex'): 
    if f.endswith('.js'): shutil.copy(w+'ex/'+f,p+'kit/ex/'+f)
ids=sorted({f.rsplit('-',1)[0] for f in os.listdir(p+'v1') if f.endswith('-dark.mp4') and os.path.exists(p+'v1/'+f.replace('-dark','-light'))})
json.dump({"version":1,"width":720,"height":720,"seconds":5.2,"fps":30,"count":len(ids),"exercises":{i:{"dark":f"v1/{i}-dark.mp4","light":f"v1/{i}-light.mp4","review":rev.get(i)} for i in ids}},open(p+'manifest.json','w'),indent=1)
open(p+'README.md','w').write(f"# Exercise loops\n\nSilent 5.2 second loops for the exercise Guide card, 720 x 720, one dark and one light file per exercise. File names are the exercise ID plus the theme. `manifest.json` lists what is finished ({len(ids)} so far); `review` is filled where the movement still needs a human check. `kit/` holds the source used to render them.\n\nThis branch has no shared history with main. Do not merge it. Copy the files to storage from here.\n")
g=lambda *a:subprocess.run(['git','-C',p,*a],capture_output=True,text=True)
g('add','-A');c=g('commit','-m',f'Exercise loops: {len(ids)} exercises');print(c.stdout[-200:])
for i in range(3):
    r=g('push','-u','origin','exercise-loops')
    if r.returncode==0: print('pushed',len(ids));break
    print(r.stderr[-400:]);time.sleep(6)
