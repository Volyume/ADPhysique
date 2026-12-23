# red visible in the check stills of builds that are not rendered yet
import os,numpy as np
from PIL import Image
ids=[i for i in open('vapproved.txt').read().split() if not os.path.exists(f'v2/.{i}.ok')]
R=[]
for i in ids:
    f=f'chk/v_{i}.png'
    if not os.path.exists(f): R.append((-1,i));continue
    a=np.array(Image.open(f).convert('RGB')).astype(int);h,w=a.shape[:2];p=a[h//2:]
    m=(p[...,0]>190)&(p[...,1]<100)&(p[...,2]<90);q=[int(m[:,k*w//4:(k+1)*w//4].sum()) for k in range(4)];R.append((max(q),i))
R.sort();print(len(ids));[print(*r) for r in R[:40]]
