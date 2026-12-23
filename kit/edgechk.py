# videos where something gets too close to the frame edge: python3 edgechk.py [list]  -> id, side, seconds, first time
import subprocess,sys,numpy as np
from concurrent.futures import ThreadPoolExecutor as T
def f(i):
    r=subprocess.run(['ffmpeg','-loglevel','error','-i',f'v2/{i}-light.mp4','-vf','fps=10','-f','rawvideo','-pix_fmt','gray','-'],stdout=subprocess.PIPE).stdout
    a=np.frombuffer(r,'u1').reshape(-1,720,720).astype(np.int16);bg=int(a[0,0,0]);out=[]
    for n,s in (('top',a[:,22:31,:]),('bottom',a[:,689:698,:]),('left',a[:,:,22:31]),('right',a[:,:,689:698])):
        c=(abs(s-bg)>30).sum((1,2));k=np.flatnonzero(c>60)
        if len(k): out.append((n,len(k)/10,k[0]/10,int(c.max())))
    return i,out
if __name__=='__main__':
    ids=open(sys.argv[1]).read().split()
    for i,o in T(2).map(f,ids):
        if o: print(i,o,flush=True)
    print('checked',len(ids))
