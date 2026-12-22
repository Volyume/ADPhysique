"""render worker: takes ids from approved.txt that have no finished loops. python3 queue_worker"""
import os,subprocess,time,sys
os.chdir('/home/claude/w');os.makedirs('lock',exist_ok=True)
idle=0
while idle<int(sys.argv[1]) :
    ids=[l.strip() for l in open('approved.txt') if l.strip()];got=None
    for i in ids:
        if os.path.exists(f'loops/{i}.ok'): continue
        try: os.close(os.open(f'lock/{i}',os.O_CREAT|os.O_EXCL));got=i;break
        except FileExistsError: continue
    if not got: idle+=1;time.sleep(10);continue
    idle=0;t=time.time();r=subprocess.run(['nice','-n','5','python3','run.py','loop',got],capture_output=True,text=True)
    ok=r.stdout.count(' OK')==2
    open('render.log','a').write(f'{got} {"OK" if ok else "FAIL "+(r.stdout+r.stderr)[-400:]} {time.time()-t:.0f}s\n')
    if ok: open(f'loops/{got}.ok','w').close()
    os.remove(f'lock/{got}')
    if not ok: idle+=0; open('failed.txt','a').write(got+'\n'); ids=[x for x in ids if x!=got]; open('approved.txt','w').write('\n'.join(ids)+'\n')
