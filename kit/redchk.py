import subprocess,numpy as np
from concurrent.futures import ThreadPoolExecutor as T
def f(i):
    r=subprocess.run(['ffmpeg','-loglevel','error','-i',f'v2/{i}-dark.mp4','-vf','fps=3,scale=240:240:flags=neighbor','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE).stdout
    a=np.frombuffer(r,'u1').reshape(-1,240,240,3).astype(int);m=(a[...,0]>190)&(a[...,1]<100)&(a[...,2]<90);c=m.sum((1,2));return i,int(c.max()),int((c>8).sum())/3
R=list(T(3).map(f,open(__import__('sys').argv[1] if len(__import__('sys').argv)>1 else 'allv.txt').read().split()));R.sort(key=lambda x:x[1])
for x in R[:25]: print(*x)
