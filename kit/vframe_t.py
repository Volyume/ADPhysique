# framing report without drawing: python3 vframe.py ids -> fill, centre offset, biggest camera jump per shot
import sys,os
ids=sys.argv[1:];sys.argv=['vrun.py','x'];exec(open('/home/claude/w/vrun_t.py').read().split("if __name__=='__main__'")[0])
os.nice(3)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for s in ids:
        try:
            o=dur(s);g=openv(b,s);g.evaluate('o=>vinit(o)',o);r=[]
            for q in 'salm':
                B=np.array(g.evaluate(f"()=>{{const r=[];for(let i=0;i<{round(o[q]*30)};i+=3)r.push(vfr('{q}',i));return r}}"))
                F=np.maximum(B[:,2]-B[:,0],B[:,3]-B[:,1])/2*100;C=np.hypot(B[:,2]+B[:,0],B[:,3]+B[:,1])/4*100;J=abs(np.diff(B[:,1])).max()*50
                r.append(f"{q} fill {F.min():.0f}-{F.max():.0f} off {C.max():.0f} step {J:.1f} edge {abs(B).max():.2f}")
            print(s,g.evaluate('window.vguard||null'),'|',' | '.join(r));g.close()
        except Exception as e: print(s,'ERR',str(e)[:300])
