# keeps render processes ahead of build checks
import os,time
def rd(p,f):
    try: return open(f'/proc/{p}/{f}','rb').read().decode('utf8','replace')
    except Exception: return ''
while True:
    P={}
    for p in os.listdir('/proc'):
        if p.isdigit():
            s=rd(p,'stat')
            if s: P[int(p)]=(int(s.rsplit(')',1)[1].split()[1]),rd(p,'cmdline').replace('\0',' '))
    for p,(pp,c) in P.items():
        if not any(k in c for k in ('chrom','ffmpeg','node','python3')): continue
        q=p;want=2
        if 'claude' in c.split(' ')[0] or 'prio.py' in c: continue
        while q in P:
            d=P[q][1]
            if 'vrun.py make' in d or 'vq.py' in d: want=0;break
            if 'say.py' in d: want=4;break
            if q==1: break
            q=P[q][0]
        if 'mcp serve' in c: continue
        try:
            if os.getpriority(os.PRIO_PROCESS,p)!=want:
                for t in os.listdir(f'/proc/{p}/task'): os.setpriority(os.PRIO_PROCESS,int(t),want)
        except Exception: pass
    time.sleep(3)
