import os,subprocess,time,glob
# render worker. Each claim holds the worker's process id, so claims left by a stopped worker are simply taken over.
os.chdir('/home/claude/w');os.makedirs('vlock2',exist_ok=True);idle=0
def alive(i,p):
    try: return int(p)>0 and int(p)!=os.getpid() and subprocess.run(['pgrep','-f',f'vrun.py make {i}$'],capture_output=True).returncode==0
    except Exception: return False
import fcntl
def claim(i):
    with open('vclaim.lock','w') as L:
        fcntl.flock(L,fcntl.LOCK_EX);f=f'vlock2/{i}'
        if os.path.exists(f) and (alive(i,open(f).read() or 0) or time.time()-os.path.getmtime(f)<20): return False
        open(f,'w').write(str(os.getpid()));return True
tries={}
while idle<720 and not os.path.exists('vstop'):
    ids=[l.strip() for l in open('vapproved.txt') if l.strip()];got=None
    for i in ids:
        if os.path.exists(f'v2/.{i}.ok') or not os.path.exists(f'voice/{i}_w.wav') or tries.get(i,0)>1: continue
        if claim(i): got=i;break
    if not got: idle+=1;time.sleep(10);continue
    idle=0;t=time.time();r=subprocess.run(['python3','vrun.py','make',got],capture_output=True,text=True,env={**os.environ,'LP_NUM_THREADS':'1'});o=(r.stdout+r.stderr).strip()
    ok=os.path.exists(f'v2/.{got}.ok');open('vrender.log','a').write(f"{got} {time.time()-t:.0f}s "+' | '.join(l for l in o.splitlines() if got in l)[-500:]+'\n')
    if ok:
        for f in glob.glob(f'tmpv/{got}_*')+[f'tmpv/{got}.wav']:
            if os.path.exists(f): os.remove(f)
    else: tries[got]=tries.get(got,0)+1;open('vfailed.txt','a').write(got+'\n')
    open(f'vlock2/{got}','w').write('0')
