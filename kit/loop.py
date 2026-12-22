from shoot2 import *
import sys,shutil
# 5.2 s = 156 frames; motion ends at 0.1+1.5+0.4+2.7 = 4.7 s -> frame 141 onwards is the exact start pose
N,REST=156,141; slug=sys.argv[1]
os.makedirs('fr',exist_ok=True)
with sync_playwright() as p:
    g=page(p); print(g.evaluate('report()')['hero'])
    for i in range(N):
        j=0 if i>=REST else i
        if i>=REST:
            for n in('dark','light'): shutil.copy(f'fr/{n}_0000.png',f'fr/{n}_{i:04d}.png')
            continue
        for n,u in zip(('dark','light'),g.evaluate(f'shot({i/30},1)')): open(f'fr/{n}_{i:04d}.png','wb').write(D(u))
