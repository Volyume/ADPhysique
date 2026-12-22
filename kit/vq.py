import os,subprocess,time,glob,json
os.chdir('/home/claude/w');os.nice(-10);os.makedirs('vlock',exist_ok=True);idle=0
while idle<720 and not os.path.exists('vstop'):
    ids=[l.strip() for l in open('vapproved.txt') if l.strip()];got=None
    for i in ids:
        if os.path.exists(f'v2/.{i}.ok') or not os.path.exists(f'voice/{i}_w.wav'): continue
        try: os.close(os.open(f'vlock/{i}',os.O_CREAT|os.O_EXCL));got=i;break
        except FileExistsError: continue
    if not got: idle+=1;time.sleep(10);continue
    idle=0;t=time.time();r=subprocess.run(['python3','vrun.py','make',got],capture_output=True,text=True,env={**os.environ,'LP_NUM_THREADS':'1'});o=(r.stdout+r.stderr).strip()
    ok=os.path.exists(f'v2/.{got}.ok');open('vrender.log','a').write(f"{got} {time.time()-t:.0f}s "+' | '.join(l for l in o.splitlines() if got in l)[-500:]+'\n')
    if ok:
        for f in glob.glob(f'tmpv/{got}_*')+[f'tmpv/{got}.wav']:
            if os.path.exists(f): os.remove(f)
        os.remove(f'vlock/{got}')
    else: open('vfailed.txt','a').write(got+'\n')
